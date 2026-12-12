/**
 * Same campaign: an earlier case on this device that shares a phone number, UPI ID or website with
 * this one. The finding names the earlier cases by id in its detail, one per line, so the case page
 * can link to them; campaignCaseIds() reads them back.
 */
import type { CaseFile, Finding } from '@akshi/contracts';
import type { EarlierCase } from './types';

export const SAME_CAMPAIGN = 'intel.same_campaign';

export interface CampaignMatch {
  id: string;
  verdict: CaseFile['verdict'];
  shared: string[];
}

const entityValues = (e: CaseFile['entities']) => [...e.phones, ...e.upiIds, ...e.domains];

/**
 * Earlier cases with a result of Scam or Suspicious that share an entity with `values`. Sample
 * cases and the case itself never count. Strongest first, then most shared.
 */
export function campaignMatches(
  values: Iterable<string>,
  earlier: readonly EarlierCase[],
  selfId: string,
): CampaignMatch[] {
  const mine = new Set(values);
  const seen = new Set<string>();
  const out: CampaignMatch[] = [];
  for (const c of earlier) {
    if (c.id === selfId || c.sample || c.verdict === 'no_signs' || seen.has(c.id)) continue;
    seen.add(c.id);
    const shared = [...new Set(entityValues(c.entities).filter((v) => mine.has(v)))];
    if (shared.length) out.push({ id: c.id, verdict: c.verdict, shared });
  }
  return out.sort(
    (a, b) =>
      Number(b.verdict === 'scam') - Number(a.verdict === 'scam') ||
      b.shared.length - a.shared.length,
  );
}

const LINE = /^Case ([\w-]{1,80}) shares /;

export function campaignFinding(matches: readonly CampaignMatch[], evidenceIds: string[]): Finding {
  return {
    id: SAME_CAMPAIGN,
    level: matches.some((m) => m.verdict === 'scam') ? 'warning' : 'notice',
    title: 'Same campaign as an earlier case on this device',
    detail: matches.map((m) => `Case ${m.id} shares ${m.shared.join(', ')}`).join('\n'),
    evidenceIds,
  };
}

/** The earlier case ids a same-campaign finding links to, in its order. */
export function campaignCaseIds(c: Pick<CaseFile, 'steps'>): string[] {
  const ids = c.steps
    .flatMap((s) => s.findings)
    .filter((f) => f.id === SAME_CAMPAIGN)
    .flatMap((f) => (f.detail ?? '').split('\n'))
    .flatMap((line) => LINE.exec(line)?.[1] ?? []);
  return [...new Set(ids)];
}
