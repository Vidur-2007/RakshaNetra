import { CaseFileSchema, type AgentId, type AgentStep, type FindingLevel } from '@akshi/contracts';
import arrest from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import kyc from '@akshi/contracts/fixtures/snow/case-kyc-link.json';
import { describe, expect, it } from 'vitest';
import {
  intelRisk,
  linkRisk,
  mediaRisk,
  messageRisk,
  paymentRisk,
  reconcile,
  verdictFor,
  voiceRisk,
} from '../src/reconcile';

type Row = [agent: AgentId, risk: number | null, level?: FindingLevel];

function steps(rows: Row[]): AgentStep[] {
  return rows.map(([agent, riskScore, level]) => ({
    id: agent,
    agent,
    status: 'done',
    startedAt: null,
    endedAt: null,
    summary: '',
    findings: level ? [{ id: 'x', level, title: 'x', evidenceIds: [] }] : [],
    riskScore,
  }));
}

describe('risk per agent (§3.4)', () => {
  it('message and link take the highest score', () => {
    expect(messageRisk([{ riskScore: 12 }, { riskScore: 81 }, { riskScore: 40 }])).toBe(81);
    expect(linkRisk([{ riskScore: 50 }, { riskScore: 95 }])).toBe(95);
    expect(messageRisk([])).toBeNull();
    expect(linkRisk([])).toBeNull();
  });

  it.each([
    ['issues_found', 75],
    ['no_issues_found', 10],
    ['unreadable', null],
  ] as const)('payment %s → %s', (outcome, risk) => {
    expect(paymentRisk([{ outcome }])).toBe(risk);
  });

  it.each([
    ['strong_concerns', 60],
    ['some_concerns', 45],
    ['no_concerns_found', 0],
    ['not_checked', null],
  ] as const)('media %s → %s', (level, risk) => {
    expect(mediaRisk([{ level }])).toBe(risk);
  });

  it('ignores unknown results beside known ones', () => {
    expect(mediaRisk([{ level: 'not_checked' }, { level: 'some_concerns' }])).toBe(45);
    expect(paymentRisk([{ outcome: 'unreadable' }, { outcome: 'no_issues_found' }])).toBe(10);
  });

  it.each([
    [['ASKS_MONEY', 'CLAIMS_AUTHORITY'], 50, 60],
    [['ASKS_MONEY', 'CLAIMS_FAMILY'], 50, 60],
    [['ASKS_MONEY'], 50, 50],
    [['CLAIMS_AUTHORITY', 'URGENT'], 50, 50],
    [['ASKS_MONEY', 'CLAIMS_FAMILY'], 95, 100],
  ] as const)('voice %j on %i → %i', (flags, riskScore, risk) => {
    expect(voiceRisk([{ flags: [...flags], analysis: { riskScore } }])).toBe(risk);
  });

  it('voice without a transcript has no risk', () => {
    expect(voiceRisk([{ flags: [], analysis: null }])).toBeNull();
  });

  it.each([
    [false, false, 0],
    [true, false, 20],
    [false, true, 20],
    [true, true, 20],
  ])('intel blocklisted %s, seen %s → %i', (blocklisted, seenInScamCase, risk) => {
    expect(intelRisk({ blocklisted, seenInScamCase })).toBe(risk);
  });
});

describe('reconcile (§3.4)', () => {
  const table: [name: string, rows: Row[], risk: number, verdict: string, confidence: number][] = [
    ['no agents', [], 0, 'no_signs', 0.5],
    [
      'only unknown risks',
      [
        ['message', null],
        ['media', null],
      ],
      0,
      'no_signs',
      0.5,
    ],
    ['one low agent', [['message', 12]], 12, 'no_signs', 0.5],
    ['39 is no signs', [['message', 39, 'notice']], 39, 'no_signs', 0.5],
    ['40 is suspicious', [['message', 40, 'warning']], 40, 'suspicious', 0.6],
    ['69 is suspicious', [['message', 69, 'warning']], 69, 'suspicious', 0.6],
    ['70 is scam', [['message', 70, 'critical']], 70, 'scam', 0.6],
    [
      'two agents at 40 corroborate',
      [
        ['message', 40, 'warning'],
        ['link', 40, 'warning'],
      ],
      50,
      'suspicious',
      0.8,
    ],
    [
      'corroboration can reach scam',
      [
        ['message', 62, 'warning'],
        ['voice', 45, 'warning'],
      ],
      72,
      'scam',
      0.8,
    ],
    [
      'an agent at 39 does not corroborate',
      [
        ['message', 62, 'warning'],
        ['voice', 39, 'warning'],
      ],
      62,
      'suspicious',
      0.7,
    ],
    [
      'the sum is capped at 100',
      [
        ['message', 96, 'critical'],
        ['link', 95, 'critical'],
      ],
      100,
      'scam',
      0.8,
    ],
    ['media alone', [['media', 60, 'warning']], 60, 'suspicious', 0.6],
    ['media alone never gives scam', [['media', 88, 'critical']], 69, 'suspicious', 0.6],
    [
      'media beside low agents is still alone',
      [
        ['media', 88, 'critical'],
        ['message', 20],
        ['intel', 20, 'warning'],
      ],
      69,
      'suspicious',
      0.7,
    ],
    [
      'media with a second concerned agent is not capped',
      [
        ['media', 60, 'warning'],
        ['message', 65, 'warning'],
      ],
      75,
      'scam',
      0.8,
    ],
    [
      'three alarmed agents, corroborated',
      [
        ['message', 80, 'critical'],
        ['link', 70, 'warning'],
        ['voice', 60, 'warning'],
      ],
      90,
      'scam',
      0.9,
    ],
    [
      'a fourth alarmed agent adds no confidence',
      [
        ['message', 80, 'critical'],
        ['link', 70, 'warning'],
        ['voice', 60, 'warning'],
        ['payment', 75, 'warning'],
      ],
      90,
      'scam',
      0.9,
    ],
    [
      'organising steps do not count',
      [
        ['message', 45, 'warning'],
        ['planner', 99, 'critical'],
        ['reconciler', 99, 'critical'],
        ['summary', 99, 'critical'],
      ],
      45,
      'suspicious',
      0.6,
    ],
  ];

  it.each(table)('%s', (_name, rows, riskScore, verdict, confidence) => {
    expect(reconcile({ steps: steps(rows) })).toEqual({ riskScore, verdict, confidence });
  });

  it.each([
    ['digital arrest', arrest],
    ['KYC link', kyc],
  ])('gives the numbers of the %s fixture', (_name, raw) => {
    const c = CaseFileSchema.parse(raw);
    const { verdict, riskScore, confidence } = c;
    expect(reconcile(c)).toEqual({ verdict, riskScore, confidence });
  });

  it('uses the kit thresholds', () => {
    expect([0, 39, 40, 69, 70, 100].map(verdictFor)).toEqual([
      'no_signs',
      'no_signs',
      'suspicious',
      'suspicious',
      'scam',
      'scam',
    ]);
  });
});
