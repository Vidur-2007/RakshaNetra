/**
 * "Ask the case": a small chat box on /case/:id. With the AI second opinion on and online, the
 * question and the masked finding titles go to /api/case/ask, and the answer shows the findings it
 * used. Otherwise, or when the AI answer is refused, the answer comes from the app's own FAQ on
 * this device. The question is the person's own; answers are only displayed.
 */
import { loadFaqSearch, type FaqHit } from '@akshi/agents';
import type { CaseFile, Finding, Lang } from '@akshi/contracts';
import { BookOpen, Send, Sparkles } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { loadEngine } from '@/lib/engineLoader';
import { useSession } from '@/lib/session';
import { useAppStore } from '@/lib/store';
import { request } from '../net';
import { Chip, FindingItem } from './ui';

const ASK_TIMEOUT_MS = 14_000;
const MAX_QUESTION = 300;
const MAX_FINDINGS = 40;

/** What /api/case/ask answers (api/_lib/a/case-ask.ts). */
export const AskAnswerSchema = z.object({
  answer: z.string().min(1).max(2_000),
  citedFindingIds: z.array(z.string()).max(MAX_FINDINGS),
});

export type Answer =
  | { source: 'ai'; text: string; cited: Finding[] }
  | { source: 'faq'; text: string; question: string }
  | { source: 'none' };

/** The case's findings with short ids for the request; info notes say nothing about risk. */
export function askableFindings(c: CaseFile): { id: string; finding: Finding }[] {
  const seen = new Set<string>();
  const out: { id: string; finding: Finding }[] = [];
  for (const f of c.steps.flatMap((s) => s.findings)) {
    const key = `${f.id}\n${f.title}`;
    if (f.level === 'info' || seen.has(key)) continue;
    seen.add(key);
    out.push({ id: `f${out.length + 1}`, finding: f });
  }
  return out.slice(0, MAX_FINDINGS);
}

type FaqSearch = (question: string) => FaqHit | null;
let faq: { lang: Lang; search: Promise<FaqSearch> } | null = null;

function faqFor(lang: Lang): Promise<FaqSearch> {
  if (faq?.lang !== lang) {
    const search = Promise.all([loadFaqSearch(), import('@akshi/content')]).then(
      ([{ createFaqSearch }, { FAQ }]) => createFaqSearch(FAQ, lang),
    );
    search.catch(() => (faq = null));
    faq = { lang, search };
  }
  return faq.search;
}

async function fromFaq(question: string, lang: Lang): Promise<Answer> {
  try {
    const hit = (await faqFor(lang))(question);
    return hit ? { source: 'faq', text: hit.answer, question: hit.question } : { source: 'none' };
  } catch {
    return { source: 'none' };
  }
}

export async function askCase(c: CaseFile, question: string, lang: Lang): Promise<Answer> {
  const findings = askableFindings(c);
  const { aiOptIn, online } = useAppStore.getState();
  if (!aiOptIn || !online || !findings.length) return fromFaq(question, lang);
  const { maskPII } = await loadEngine();
  const raw = await request(
    '/api/case/ask',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        lang,
        question: maskPII(question.slice(0, MAX_QUESTION)).masked,
        verdict: c.verdict,
        findings: findings.map(({ id, finding }) => ({
          id,
          level: finding.level,
          title: maskPII(finding.title).masked.slice(0, 200),
        })),
      }),
    },
    ASK_TIMEOUT_MS,
  );
  const parsed = AskAnswerSchema.safeParse(raw);
  if (!parsed.success) return fromFaq(question, lang);
  useSession.getState().countAiCall();
  const byId = new Map(findings.map((f) => [f.id, f.finding]));
  // the server checks the ids too; a stray one is simply not shown
  const cited = parsed.data.citedFindingIds.flatMap((id) => byId.get(id) ?? []);
  return { source: 'ai', text: parsed.data.answer, cited };
}

interface Turn {
  question: string;
  answer: Answer | null;
}

export function AskCase({ c }: { c: CaseFile }) {
  const { t } = useTranslation('agents');
  const lang = useAppStore((s) => s.lang);
  const aiOptIn = useAppStore((s) => s.aiOptIn);
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const busy = turns.some((x) => x.answer === null);
  const inputId = useId();

  const ask = async () => {
    const q = question.trim();
    if (q.length < 2 || busy) return;
    setQuestion('');
    setTurns((all) => [...all, { question: q, answer: null }]);
    const answer = await askCase(c, q, lang).catch((): Answer => ({ source: 'none' }));
    setTurns((all) =>
      all.map((x) => (x.answer === null && x.question === q ? { ...x, answer } : x)),
    );
  };

  return (
    <div data-testid="ask-case">
      {turns.length > 0 && (
        <ol className="mb-4 flex flex-col gap-4" aria-live="polite">
          {turns.map((turn, i) => (
            <li key={i} className="flex flex-col gap-2">
              <p className="self-end rounded-card bg-surface-2 px-3 py-2 text-text">
                {turn.question}
              </p>
              {turn.answer === null ? (
                <p className="text-text-2">{t('ask.thinking')}</p>
              ) : turn.answer.source === 'none' ? (
                <p className="text-text-2">{t('ask.noAnswer')}</p>
              ) : turn.answer.source === 'faq' ? (
                <div className="rounded-card border border-glass-border p-3">
                  <p className="mb-1 flex flex-wrap items-center gap-2 text-sm text-text-2">
                    <Chip>
                      <BookOpen className="size-3.5" aria-hidden />
                      {t('ask.fromGuide')}
                    </Chip>
                    {turn.answer.question}
                  </p>
                  <p className="text-text">{turn.answer.text}</p>
                </div>
              ) : (
                <div className="rounded-card border border-glass-border p-3" data-source="ai">
                  <p className="mb-1 text-sm text-text-2">
                    <Chip color="var(--ai)">
                      <Sparkles className="size-3.5 text-ai" aria-hidden />
                      {t('ask.fromAi')}
                    </Chip>
                  </p>
                  <p className="text-text">{turn.answer.text}</p>
                  {turn.answer.cited.length > 0 && (
                    <div className="mt-3">
                      <p className="text-sm font-medium text-text-2">{t('ask.basedOn')}</p>
                      <ul
                        className="mt-2 flex flex-col divide-y divide-glass-border rounded-card border-l-2 pl-3"
                        style={{ borderColor: 'var(--ai)' }}
                        data-testid="cited"
                      >
                        {turn.answer.cited.map((f) => (
                          <FindingItem key={`${f.id}:${f.title}`} finding={f} />
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void ask();
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          {t('ask.label')}
        </label>
        <input
          id={inputId}
          value={question}
          maxLength={MAX_QUESTION}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t('ask.placeholder')}
          className="min-w-0 flex-1 rounded-card border border-input bg-surface-2 px-3 py-2 text-base text-text outline-none placeholder:text-text-2 focus-visible:outline-2 focus-visible:outline-brand"
        />
        <Button type="submit" disabled={busy || question.trim().length < 2}>
          <Send aria-hidden />
          {t('ask.send')}
        </Button>
      </form>
      <p className="mt-2 text-sm text-text-2">
        {aiOptIn ? t('ask.privacyAi') : t('ask.privacyOff')}
      </p>
    </div>
  );
}
