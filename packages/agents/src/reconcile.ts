/**
 * Risk per agent and for the case (docs/SPEC_A_AGENTS.md §3.4). Deterministic: the LLM never
 * changes these numbers.
 */
import type {
  AgentId,
  AgentStep,
  AnalysisResult,
  CaseFile,
  LinkIntel,
  MediaReport,
  PaymentScreenshotReport,
  Verdict,
  VoiceReport,
} from '@akshi/contracts';

export const SCAM_AT = 70;
export const SUSPICIOUS_AT = 40;
export const CORROBORATION_BONUS = 10;
/** a media signal alone never gives "Scam" */
export const MEDIA_ONLY_CAP = 69;
export const KNOWN_ENTITY_RISK = 20;

/** The agents that judge the inputs; the planner, reconciler and summary only organise. */
export const CHECKING_AGENTS = ['message', 'link', 'payment', 'media', 'voice', 'intel'] as const;

const isChecking = (agent: AgentId): boolean =>
  (CHECKING_AGENTS as readonly AgentId[]).includes(agent);

function highest(risks: (number | null)[]): number | null {
  const known = risks.filter((r): r is number => r !== null);
  return known.length ? Math.max(...known) : null;
}

// ───────────────────────────── per agent ─────────────────────────────

export const messageRisk = (results: readonly Pick<AnalysisResult, 'riskScore'>[]) =>
  highest(results.map((r) => r.riskScore));

export const linkRisk = (links: readonly Pick<LinkIntel, 'riskScore'>[]) =>
  highest(links.map((l) => l.riskScore));

const PAYMENT_RISK: Record<PaymentScreenshotReport['outcome'], number | null> = {
  issues_found: 75,
  no_issues_found: 10,
  unreadable: null,
};
export const paymentRisk = (reports: readonly Pick<PaymentScreenshotReport, 'outcome'>[]) =>
  highest(reports.map((r) => PAYMENT_RISK[r.outcome]));

const MEDIA_RISK: Record<MediaReport['level'], number | null> = {
  strong_concerns: 60,
  some_concerns: 45,
  no_concerns_found: 0,
  not_checked: null,
};
export const mediaRisk = (reports: readonly Pick<MediaReport, 'level'>[]) =>
  highest(reports.map((r) => MEDIA_RISK[r.level]));

export function voiceRisk(
  reports: readonly {
    analysis: Pick<AnalysisResult, 'riskScore'> | null;
    flags: VoiceReport['flags'];
  }[],
): number | null {
  return highest(
    reports.map(({ analysis, flags }) => {
      if (!analysis) return null;
      const demand =
        flags.includes('ASKS_MONEY') &&
        (flags.includes('CLAIMS_AUTHORITY') || flags.includes('CLAIMS_FAMILY'));
      return Math.min(100, analysis.riskScore + (demand ? 10 : 0));
    }),
  );
}

export const intelRisk = (known: { blocklisted: boolean; seenInScamCase: boolean }): number =>
  known.blocklisted || known.seenInScamCase ? KNOWN_ENTITY_RISK : 0;

// ───────────────────────────── the case ─────────────────────────────

/** Agents whose own risk reaches "suspicious". */
export function concernedAgents(steps: readonly AgentStep[]): AgentId[] {
  const found = steps.filter((s) => isChecking(s.agent) && (s.riskScore ?? 0) >= SUSPICIOUS_AT);
  return [...new Set(found.map((s) => s.agent))];
}

export function verdictFor(riskScore: number): Verdict {
  return riskScore >= SCAM_AT ? 'scam' : riskScore >= SUSPICIOUS_AT ? 'suspicious' : 'no_signs';
}

export function reconcile(
  c: Pick<CaseFile, 'steps'>,
): Pick<CaseFile, 'verdict' | 'riskScore' | 'confidence'> {
  const checks = c.steps.filter((s) => isChecking(s.agent));
  const concerned = concernedAgents(c.steps);
  const corroborated = concerned.length >= 2;

  let risk = highest(checks.map((s) => s.riskScore)) ?? 0;
  if (corroborated) risk += CORROBORATION_BONUS;
  if (concerned.length > 0 && concerned.every((a) => a === 'media')) {
    risk = Math.min(MEDIA_ONLY_CAP, risk);
  }
  risk = Math.min(100, Math.round(risk));

  const alarmed = new Set(
    checks
      .filter((s) => s.findings.some((f) => f.level === 'warning' || f.level === 'critical'))
      .map((s) => s.agent),
  ).size;
  const confidence = 0.5 + 0.1 * Math.min(3, alarmed) + (corroborated ? 0.1 : 0);
  return {
    verdict: verdictFor(risk),
    riskScore: risk,
    confidence: Math.round(Math.min(0.95, Math.max(0.5, confidence)) * 100) / 100,
  };
}
