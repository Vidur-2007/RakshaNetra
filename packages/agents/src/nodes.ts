/**
 * What each agent after the planner does (docs/SPEC_A_AGENTS.md §3.3). No framework code here:
 * graph.ts decides the order. OCR text, transcripts and file contents are untrusted data: they are
 * only ever passed to the tools, never interpreted.
 */
import type { AnalysisResult, CaseFile, Finding } from '@akshi/contracts';
import { maskPII } from '@akshi/engine';
import { campaignFinding, campaignMatches } from './campaign';
import { callerFindings, factsFrom, investmentHandleFindings, sebiFindings } from './india';
import { patternFindings, patternFloor } from './patterns';
import { urlKey } from './classify';
import {
  addSource,
  AGENT_NAMES,
  checkEach,
  checkSome,
  leftOut,
  list,
  plural,
  runAgent,
  skip,
  union,
  withEvidence,
  within,
  type RunContext,
} from './context';
import {
  bySeverity,
  linkFindings,
  mediaFindings,
  mergeFindings,
  messageFindings,
  paymentFindings,
  voiceFindings,
} from './findings';
import {
  concernedAgents,
  intelRisk,
  linkRisk,
  mediaRisk,
  messageRisk,
  paymentRisk,
  reconcile,
  voiceRisk,
} from './reconcile';
import { anythingChecked, templateSummary, withOurAdvice } from './summary';

export const MAX_LINKS = 5;
export const LINK_BUDGET_MS = 6000;
const SIMILAR_BUDGET_MS = 4000;
const EARLIER_BUDGET_MS = 2000;
const SUMMARY_BUDGET_MS = 12_000;
/** CaseSummaryRequest allows 40 findings */
const MAX_SUMMARY_FINDINGS = 40;

/** Entities as the case stores them, noting where each came from and whether it is blocked. */
function collectEntities(
  ctx: RunContext,
  results: readonly { evidenceId: string; result: AnalysisResult }[],
): (c: CaseFile) => Pick<CaseFile, 'entities'> {
  const phones: string[] = [];
  const upiIds: string[] = [];
  const domains: string[] = [];
  const emails: string[] = [];
  const { entitySources, blocklisted } = ctx.work;
  for (const { evidenceId, result } of results) {
    const add = (into: string[], value: string, indicatorSource?: string) => {
      into.push(value);
      addSource(entitySources, value, evidenceId);
      if (indicatorSource === 'blocklist') blocklisted.add(value);
    };
    const e = result.entities;
    for (const p of e.phones) add(phones, p.e164 ?? p.raw, p.indicator?.source);
    for (const u of e.upiIds) add(upiIds, u.raw.toLowerCase(), u.indicator?.source);
    for (const u of e.urls) {
      // official sites and shorteners turn up in every kind of message; they link no two scams
      if (!u.isOfficial && !u.isShortener) add(domains, u.registrableDomain || u.host);
    }
    emails.push(...e.emails.map((m) => m.toLowerCase()));
    // the engine reports a blocked website only as a signal
    if (result.signals.some((s) => s.id === 'BLOCKLISTED')) blocklisted.add(evidenceId);
  }
  return (c) => ({
    entities: {
      phones: union(c.entities.phones, phones),
      upiIds: union(c.entities.upiIds, upiIds),
      domains: union(c.entities.domains, domains),
      emails: union(c.entities.emails, emails),
    },
  });
}

// ───────────────────────────── message, then link ─────────────────────────────

/** Different spellings of one address count once. */
export function uniqueLinks(urls: readonly string[]): string[] {
  const seen = new Map<string, string>();
  for (const u of urls) if (!seen.has(urlKey(u))) seen.set(urlKey(u), u);
  return [...seen.values()];
}

/** Returns the links to look up, most doubtful first; the planner's links if the check fails. */
export async function message(ctx: RunContext): Promise<string[]> {
  const { tools, input, work } = ctx;
  const planned = [...work.linkSources.keys()];
  const doubtful: string[] = [];
  // looked up last, not skipped: redirects and hosted pages on big sites are abused too
  const official: string[] = [];

  await runAgent(ctx, 'message', async () => {
    const { ok, failed } = await checkSome('message', work.texts, (t) =>
      tools.analyzeText({
        text: t.text,
        kind: t.kind,
        lang: input.lang,
        ...(t.qrPayload === undefined ? {} : { qrPayload: t.qrPayload }),
      }),
    );
    const results = ok.map(({ item, result }) => ({ evidenceId: item.evidenceId, result }));
    for (const { evidenceId, result } of results) {
      for (const u of result.entities.urls) {
        const url = u.normalized || u.raw;
        (u.isOfficial ? official : doubtful).push(url);
        addSource(work.linkSources, url, evidenceId);
      }
    }
    const entities = collectEntities(ctx, results);
    const findings = mergeFindings(
      results.flatMap(({ evidenceId, result }) => [
        ...messageFindings(result, evidenceId),
        // India-specific warning signs about the sender; they explain, the score stays the engine's
        ...callerFindings(factsFrom(result), [evidenceId]),
        ...investmentHandleFindings(result, [evidenceId]),
        ...sebiFindings(result, [evidenceId]),
        // money mules, family on a new number, sextortion, loan threats: no engine signal exists
        ...patternFindings(result, [evidenceId]),
      ]),
    );
    const engineRisk = messageRisk(results.map((r) => r.result));
    const floor = patternFloor(findings);
    return {
      summary:
        (findings.length
          ? `${plural(findings.length, 'warning sign')} in the text.`
          : 'No warning signs found in the text.') + leftOut(failed, 'text'),
      findings,
      riskScore: floor === null || engineRisk === null ? engineRisk : Math.max(engineRisk, floor),
      change: (c) => ({
        ...entities(c),
        scanIds: union(
          c.scanIds,
          results.map((r) => r.result.id),
        ),
      }),
    };
  });

  const officialKeys = new Set(official.map(urlKey));
  const extra = planned.filter((u) => !officialKeys.has(urlKey(u)));
  return uniqueLinks([...doubtful, ...extra, ...official]);
}

export async function link(ctx: RunContext, urls: readonly string[]): Promise<void> {
  const { tools, work } = ctx;
  const sourcesOf = (url: string) => {
    const same = [...work.linkSources].filter(([u]) => urlKey(u) === urlKey(url));
    return [...new Set(same.flatMap(([, ids]) => [...ids]))];
  };
  await runAgent(ctx, 'link', async () => {
    const looked = await Promise.all(
      urls.slice(0, MAX_LINKS).map(async (url) => ({
        url,
        intel: await within(tools.linkIntel(url), LINK_BUDGET_MS, null),
      })),
    );
    const ok = looked.flatMap(({ url, intel }) => (intel ? [{ url, intel }] : []));
    if (!ok.length) {
      return {
        status: 'skipped',
        summary: `${plural(urls.length, 'link')} could not be looked up. This needs the internet.`,
      };
    }
    const links = ok.map((l) => l.intel);
    const worst = links.reduce((a, b) => (b.riskScore > a.riskScore ? b : a));
    return {
      summary:
        `${plural(ok.length, 'link')} looked up. ${worst.domain}: risk ${Math.round(worst.riskScore)} of 100.` +
        leftOut(urls.length - ok.length, 'link'),
      findings: mergeFindings(ok.flatMap((l) => linkFindings(l.intel, sourcesOf(l.url)))),
      riskScore: linkRisk(links),
      change: () => ({ links }),
    };
  });
}

export function noLink(ctx: RunContext): void {
  skip(ctx, 'link', 'No links found.');
}

// ───────────────────────────── payment, media, voice ─────────────────────────────

export async function payment(ctx: RunContext): Promise<void> {
  const { tools, input, work } = ctx;
  await runAgent(ctx, 'payment', async () => {
    const { ok, failed } = await checkSome('payment', work.payments, (p) =>
      tools.checkPayment(p.file, input.lang),
    );
    const payments = ok.map(({ item, result }) => withEvidence(ctx, item.evidenceId, result));
    const findings = mergeFindings(payments.flatMap(paymentFindings));
    const result = payments.every((p) => p.outcome === 'unreadable')
      ? 'The payment screenshot could not be read.'
      : findings.length
        ? `${plural(findings.length, 'problem')} in the payment screenshot.`
        : 'No problems found in the payment screenshot.';
    return {
      summary: `${result}${leftOut(failed, 'screenshot')} Confirm the money in your bank app.`,
      findings,
      riskScore: paymentRisk(payments),
      change: () => ({ payments }),
    };
  });
}

const MEDIA_SUMMARIES = [
  ['strong_concerns', 'Strong concerns. These are signals, not proof.'],
  ['some_concerns', 'Some concerns. These are signals, not proof.'],
  ['no_concerns_found', 'No concerns found. A clean result is not proof either.'],
] as const;

export async function media(ctx: RunContext): Promise<void> {
  const { tools, work, signal } = ctx;
  const opts = signal ? { signal } : {};
  await runAgent(ctx, 'media', async () => {
    const [photos, videos, screenshots] = await Promise.all([
      checkEach('media', work.photos, (p) => tools.analyzeImage(p.file, opts)),
      checkEach('media', tools.analyzeVideo ? work.videos : [], async (v) =>
        // checked above; the toolbox may leave video out
        tools.analyzeVideo!(v.file, opts),
      ),
      checkEach('media', work.screenshots, (s) => tools.quickImageSignals(s.file)),
    ]);
    const reports = [...photos.ok, ...videos.ok].map(({ item, result }) =>
      withEvidence(ctx, item.evidenceId, result),
    );
    const checked = reports.filter((r) => r.level !== 'not_checked');
    const missed = leftOut(work.photos.length + work.videos.length - checked.length, 'file');
    const findings = mergeFindings([
      ...checked.flatMap((r) => mediaFindings(r.signals, r.evidence.id)),
      ...screenshots.ok.flatMap((s) => mediaFindings(s.result, s.item.evidenceId)),
    ]);
    const change = () => ({ media: reports });

    const worst = MEDIA_SUMMARIES.find(([level]) => checked.some((r) => r.level === level));
    if (worst) {
      return { summary: worst[1] + missed, findings, riskScore: mediaRisk(checked), change };
    }
    if (screenshots.ok.length) {
      // how a screenshot was saved says little about the message in it: shown, never scored
      const looked = plural(screenshots.ok.length, 'screenshot');
      return { summary: `${looked} checked for signs of editing.${missed}`, findings, change };
    }
    return { status: 'skipped', summary: 'The photo or video could not be checked.', change };
  });
}

export async function voice(ctx: RunContext): Promise<void> {
  const { tools, work, input, signal } = ctx;
  await runAgent(ctx, 'voice', async () => {
    const { ok, failed } = await checkSome('voice', work.audio, (a) =>
      tools.analyzeVoice(a.file, { lang: input.lang, ...(signal ? { signal } : {}) }),
    );
    const reports = ok.map(({ item, result }) => withEvidence(ctx, item.evidenceId, result));
    const heard = reports.flatMap((r) =>
      r.available && r.analysis ? [{ ...r, analysis: r.analysis }] : [],
    );
    if (!heard.length) {
      return {
        status: 'skipped',
        summary: 'The recording could not be turned into text. You can type what was said.',
        change: () => ({ voice: reports }),
      };
    }
    work.corpus.push(...heard.map((r) => r.transcript));
    const entities = collectEntities(
      ctx,
      heard.map((r) => ({ evidenceId: r.evidence.id, result: r.analysis })),
    );
    const findings = mergeFindings(heard.flatMap(voiceFindings));
    const top = findings.slice(0, 2).map((f) => `${f.title}.`);
    return {
      summary:
        (top.join(' ') || 'No warning signs found in what was said.') +
        leftOut(failed + reports.length - heard.length, 'recording'),
      findings,
      riskScore: voiceRisk(heard),
      change: (c) => ({ voice: reports, ...entities(c) }),
    };
  });
}

// ───────────────────────────── intel, reconciler, summary ─────────────────────────────

export async function intel(ctx: RunContext): Promise<void> {
  const { tools, input, work } = ctx;
  ctx.signal?.throwIfAborted();
  const corpus = work.corpus.join('\n').trim();
  if (!corpus) return skip(ctx, 'intel');
  await runAgent(ctx, 'intel', async () => {
    const [similar, stored] = await Promise.all([
      within(tools.similar(corpus), SIMILAR_BUDGET_MS, []),
      tools.earlierCases ? within(tools.earlierCases(), EARLIER_BUDGET_MS, []) : [],
    ]);
    const selfId = ctx.store.current().id;
    const earlierCases = [...(input.earlierCases ?? []), ...stored].filter((c) => c.id !== selfId);
    const earlier = new Set(
      earlierCases
        .filter((c) => c.verdict === 'scam' && !c.sample)
        .flatMap((c) => [...c.entities.phones, ...c.entities.upiIds, ...c.entities.domains]),
    );
    const seen = [...work.entitySources.keys()].filter((value) => earlier.has(value));
    const blocked = [...work.blocklisted];
    const evidenceOf = (keys: string[]) => [
      ...new Set(keys.flatMap((k) => [...(work.entitySources.get(k) ?? [k])])),
    ];
    const findings: Finding[] = [];
    if (blocked.length) {
      findings.push({
        id: 'intel.blocklisted',
        level: 'warning',
        title: 'On your blocklist',
        evidenceIds: evidenceOf(blocked),
      });
    }
    if (seen.length) {
      findings.push({
        id: 'intel.seen_before',
        level: 'warning',
        title: 'Seen in an earlier scam case on this device',
        detail: seen.join(', '),
        evidenceIds: evidenceOf(seen),
      });
    }
    const campaign = campaignMatches(work.entitySources.keys(), earlierCases, selfId);
    if (campaign.length) {
      findings.push(
        campaignFinding(campaign, evidenceOf([...new Set(campaign.flatMap((m) => m.shared))])),
      );
    }
    const notes = findings.map((f) => `${f.title}.`);
    if (similar.length) notes.push(`Similar to ${plural(similar.length, 'sample scam')}.`);
    return {
      summary: notes.join(' ') || 'No match with your blocklist, earlier cases or sample scams.',
      findings,
      riskScore: intelRisk({ blocklisted: blocked.length > 0, seenInScamCase: seen.length > 0 }),
      change: () => ({ similar }),
    };
  });
}

export async function reconciler(ctx: RunContext): Promise<void> {
  await runAgent(ctx, 'reconciler', () => {
    const c = ctx.store.current();
    const concerned = concernedAgents(c.steps).map((a) => AGENT_NAMES[a]);
    return {
      summary: !anythingChecked(c)
        ? 'There was nothing to weigh up.'
        : concerned.length
          ? `${list(concerned)} found concerns.`
          : 'No agent found strong concerns.',
      change: reconcile,
    };
  });
}

export async function summary(ctx: RunContext): Promise<void> {
  const { tools, input } = ctx;
  await runAgent(ctx, 'summary', async () => {
    const c = ctx.store.current();
    const findings = bySeverity(c.steps.flatMap((s) => s.findings))
      .slice(0, MAX_SUMMARY_FINDINGS)
      .map(({ level, title }) => ({ level, title: maskPII(title).masked }));
    const reply = anythingChecked(c)
      ? await within(
          tools.summarize({
            lang: input.lang,
            verdict: c.verdict,
            riskScore: c.riskScore,
            findings,
          }),
          SUMMARY_BUDGET_MS,
          null,
        )
      : null;
    const ai = reply?.summary.trim();
    return {
      summary: ai ? 'Written by AI from the findings.' : 'Written on this device.',
      change: () => ({
        summary: ai ? withOurAdvice(ai, c, input.lang) : templateSummary(c, input.lang),
        aiSummaryUsed: !!ai,
      }),
    };
  });
}
