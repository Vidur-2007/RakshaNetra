/**
 * "Why this score": the reconciliation rules (docs/SPEC_A_AGENTS.md §3.4) replayed one step at a
 * time, so the case page can draw them as a waterfall. Written separately from reconcile() and
 * tested against it, so the explanation can never drift from the number it explains.
 */
import type { AgentId, AgentStep, CaseFile, Verdict } from '@akshi/contracts';
import {
  CHECKING_AGENTS,
  CORROBORATION_BONUS,
  MEDIA_ONLY_CAP,
  SCAM_AT,
  SUSPICIOUS_AT,
  verdictFor,
} from './reconcile';

export type CheckingAgent = (typeof CHECKING_AGENTS)[number];

export interface AgentRisk {
  agent: CheckingAgent;
  /** null when the agent had nothing it could score */
  risk: number | null;
  /** its risk reached "suspicious" (40) */
  concerned: boolean;
  /** it reported a warning or a serious finding */
  alarmed: boolean;
}

export type ScoreStepId = 'base' | 'corroboration' | 'media_cap' | 'max_100' | 'final';

export interface ScoreStep {
  id: ScoreStepId;
  /** false when the rule did not change anything for this case */
  applied: boolean;
  /** what the rule added (positive) or took away (negative) */
  delta: number;
  /** the running score after this step */
  total: number;
}

export interface ScoreExplanation {
  agents: AgentRisk[];
  /** the agent (or the first of several) that set the base score; null if none scored */
  topAgent: CheckingAgent | null;
  /** agents with risk at or above 40, each once */
  concerned: CheckingAgent[];
  steps: ScoreStep[];
  riskScore: number;
  verdict: Verdict;
  confidence: number;
  thresholds: { suspicious: number; scam: number };
}

const isChecking = (agent: AgentId): agent is CheckingAgent =>
  (CHECKING_AGENTS as readonly AgentId[]).includes(agent);

/** Same result as reconcile(), with every step that led to it. */
export function explainReconcile(c: Pick<CaseFile, 'steps'>): ScoreExplanation {
  const byAgent = new Map<CheckingAgent, AgentStep[]>();
  for (const s of c.steps) {
    if (isChecking(s.agent)) byAgent.set(s.agent, [...(byAgent.get(s.agent) ?? []), s]);
  }

  const agents: AgentRisk[] = [...byAgent].map(([agent, steps]) => {
    const known = steps.map((s) => s.riskScore).filter((r): r is number => r !== null);
    const risk = known.length ? Math.max(...known) : null;
    return {
      agent,
      risk,
      concerned: steps.some((s) => (s.riskScore ?? 0) >= SUSPICIOUS_AT),
      alarmed: steps.some((s) =>
        s.findings.some((f) => f.level === 'warning' || f.level === 'critical'),
      ),
    };
  });
  agents.sort((a, b) => CHECKING_AGENTS.indexOf(a.agent) - CHECKING_AGENTS.indexOf(b.agent));

  const scored = agents.filter((a) => a.risk !== null);
  const base = scored.length ? Math.max(...scored.map((a) => a.risk as number)) : 0;
  const topAgent = scored.find((a) => a.risk === base)?.agent ?? null;
  const concerned = agents.filter((a) => a.concerned).map((a) => a.agent);
  const corroborated = concerned.length >= 2;

  const steps: ScoreStep[] = [{ id: 'base', applied: true, delta: base, total: base }];
  let total = base;
  const push = (id: ScoreStepId, next: number) => {
    steps.push({ id, applied: next !== total, delta: next - total, total: next });
    total = next;
  };

  push('corroboration', corroborated ? total + CORROBORATION_BONUS : total);
  const mediaOnly = concerned.length > 0 && concerned.every((a) => a === 'media');
  push('media_cap', mediaOnly ? Math.min(MEDIA_ONLY_CAP, total) : total);
  push('max_100', Math.min(100, total));
  const riskScore = Math.round(total);
  steps.push({ id: 'final', applied: true, delta: riskScore - total, total: riskScore });

  const alarmed = agents.filter((a) => a.alarmed).length;
  const confidence = 0.5 + 0.1 * Math.min(3, alarmed) + (corroborated ? 0.1 : 0);
  return {
    agents,
    topAgent,
    concerned,
    steps,
    riskScore,
    verdict: verdictFor(riskScore),
    confidence: Math.round(Math.min(0.95, Math.max(0.5, confidence)) * 100) / 100,
    thresholds: { suspicious: SUSPICIOUS_AT, scam: SCAM_AT },
  };
}
