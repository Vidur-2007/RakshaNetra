import {
  AGENT_IDS,
  CaseFileSchema,
  type AgentId,
  type AgentStep,
  type FindingLevel,
} from '@akshi/contracts';
import arrest from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import kyc from '@akshi/contracts/fixtures/snow/case-kyc-link.json';
import { describe, expect, it } from 'vitest';
import { explainReconcile } from '../src/explain';
import { reconcile } from '../src/reconcile';

type Row = [agent: AgentId, risk: number | null, level?: FindingLevel];

function steps(rows: Row[]): AgentStep[] {
  return rows.map(([agent, riskScore, level], i) => ({
    id: `${agent}-${i}`,
    agent,
    status: 'done',
    startedAt: null,
    endedAt: null,
    summary: '',
    findings: level ? [{ id: 'x', level, title: 'x', evidenceIds: [] }] : [],
    riskScore,
  }));
}

/** A small deterministic generator, so a failure can be replayed. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const LEVELS: (FindingLevel | undefined)[] = [undefined, 'info', 'notice', 'warning', 'critical'];

function randomCase(next: () => number): AgentStep[] {
  const rows: Row[] = [];
  const n = Math.floor(next() * 8);
  for (let i = 0; i < n; i++) {
    const agent = AGENT_IDS[Math.floor(next() * AGENT_IDS.length)] as AgentId;
    const r = next();
    // nulls, round numbers, fractions and the edges around 40, 69, 70 and 100
    const risk =
      r < 0.15
        ? null
        : r < 0.35
          ? [0, 39, 40, 59, 60, 69, 70, 90, 95, 100][Math.floor(next() * 10)]!
          : Math.round(next() * 1000) / 10;
    rows.push([agent, risk, LEVELS[Math.floor(next() * LEVELS.length)]]);
  }
  return steps(rows);
}

const same = (c: { steps: AgentStep[] }) => {
  const e = explainReconcile(c);
  expect({ verdict: e.verdict, riskScore: e.riskScore, confidence: e.confidence }).toEqual(
    reconcile(c),
  );
  expect(e.steps.at(-1)?.total).toBe(e.riskScore);
  return e;
};

describe('explainReconcile', () => {
  it.each([
    ['digital arrest', arrest],
    ['KYC link', kyc],
  ])('equals reconcile() on the %s fixture', (_name, fixture) => {
    const c = CaseFileSchema.parse(fixture);
    const e = same(c);
    expect(e.riskScore).toBe(c.riskScore);
    expect(e.verdict).toBe(c.verdict);
  });

  it('equals reconcile() on 2,000 generated cases', () => {
    const next = random(20261212);
    for (let i = 0; i < 2000; i++) same({ steps: randomCase(next) });
  });

  it('walks base, corroboration, media cap, 100 cap and the final score', () => {
    const e = same({
      steps: steps([
        ['message', 64, 'critical'],
        ['link', 55, 'warning'],
        ['media', 20],
        ['planner', 99],
      ]),
    });
    expect(e.agents.map((a) => [a.agent, a.risk, a.concerned])).toEqual([
      ['message', 64, true],
      ['link', 55, true],
      ['media', 20, false],
    ]);
    expect(e.topAgent).toBe('message');
    expect(e.steps.map((s) => [s.id, s.applied, s.delta, s.total])).toEqual([
      ['base', true, 64, 64],
      ['corroboration', true, 10, 74],
      ['media_cap', false, 0, 74],
      ['max_100', false, 0, 74],
      ['final', true, 0, 74],
    ]);
    expect(e.verdict).toBe('scam');
    expect(e.thresholds).toEqual({ suspicious: 40, scam: 70 });
  });

  it('shows the media-only cap taking points away', () => {
    const e = same({
      steps: steps([
        ['media', 60],
        ['media', 45],
        ['message', 10],
      ]),
    });
    // two media steps are one agent, so no corroboration
    expect(e.steps.find((s) => s.id === 'corroboration')?.applied).toBe(false);
    const cap = e.steps.find((s) => s.id === 'media_cap');
    expect(cap).toMatchObject({ applied: false, total: 60 });

    const strong = same({ steps: steps([['media', 95]]) });
    expect(strong.steps.find((s) => s.id === 'media_cap')).toMatchObject({
      applied: true,
      delta: -26,
      total: 69,
    });
    expect(strong.verdict).toBe('suspicious');
  });

  it('caps at 100 and rounds at the end', () => {
    const e = same({
      steps: steps([
        ['message', 97.6],
        ['voice', 92.2],
      ]),
    });
    expect(e.steps.map((s) => [s.id, s.total])).toEqual([
      ['base', 97.6],
      ['corroboration', 107.6],
      ['media_cap', 107.6],
      ['max_100', 100],
      ['final', 100],
    ]);
  });

  it('scores 0 with no checking agent', () => {
    const e = same({
      steps: steps([
        ['planner', null],
        ['summary', null],
        ['message', null],
      ]),
    });
    expect(e.topAgent).toBeNull();
    expect(e.riskScore).toBe(0);
    expect(e.verdict).toBe('no_signs');
  });
});
