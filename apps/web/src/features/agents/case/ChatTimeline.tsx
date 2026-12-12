/**
 * The per-message timeline of a WhatsApp export in a case. The stored export is read again on
 * this device and every message a person wrote is checked on its own by the offline engine, so the
 * page can show where the chat turned. Nothing is sent anywhere; the chat text is only displayed.
 */
import { loadChat } from '@akshi/agents';
import type { CaseFile, Evidence, Lang } from '@akshi/contracts';
import { LoaderCircle, MessagesSquare } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { loadEngine } from '@/lib/engineLoader';
import { TONE_COLOR, riskTone } from '@/lib/risk';
import { buildRequest } from '@/lib/scan';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { readBlob } from './runs';
import { Section } from './ui';

/** a phone checks about this many messages in a few seconds */
export const MAX_CHAT_MESSAGES = 400;
const BATCH = 12;

export interface ChatRow {
  stamp: string;
  sender: string;
  text: string;
  risk: number;
}

type Load =
  | { state: 'loading'; done: number; total: number }
  | { state: 'missing' }
  | { state: 'unreadable' }
  | { state: 'ready'; rows: ChatRow[]; turning: number | null; total: number };

// one check per export and language while the app is open
const done = new Map<string, Extract<Load, { state: 'ready' }>>();

/** The WhatsApp exports in a case, as the planner marked them. */
export function chatEvidence(c: CaseFile): Evidence[] {
  const ids = new Set(
    c.steps.flatMap((s) =>
      s.findings.filter((f) => f.id === 'plan.chat_export').flatMap((f) => f.evidenceIds),
    ),
  );
  return c.inputs.filter((e) => ids.has(e.id));
}

async function checkChat(
  evidence: Evidence,
  lang: Lang,
  onProgress: (done: number, total: number) => void,
  alive: () => boolean,
): Promise<Load> {
  const blob = await readBlob(evidence.id);
  if (!blob) return { state: 'missing' };
  const { readChatExport, parseChat, readable, turningPoint } = await loadChat();
  const text = readChatExport(new Uint8Array(await blob.arrayBuffer()));
  const messages = text ? readable(parseChat(text)) : [];
  if (!messages.length) return { state: 'unreadable' };
  const shown = messages.slice(0, MAX_CHAT_MESSAGES);
  const { analyze } = await loadEngine();
  const rows: ChatRow[] = [];
  for (let i = 0; i < shown.length && alive(); i += BATCH) {
    const batch = shown.slice(i, i + BATCH);
    const results = await Promise.all(
      batch.map((m) => {
        // offline on purpose: no link lookups, no AI, one message at a time
        const req = buildRequest(m.text, 'message', {
          lang,
          cloudAI: false,
          online: false,
          blocklist: [],
        });
        return analyze(req).then(
          (r) => r.riskScore,
          () => 0,
        );
      }),
    );
    batch.forEach((m, j) =>
      rows.push({ stamp: m.stamp, sender: m.sender ?? '', text: m.text, risk: results[j] ?? 0 }),
    );
    onProgress(rows.length, shown.length);
    // let the page breathe between batches
    await new Promise((r) => setTimeout(r, 0));
  }
  return {
    state: 'ready',
    rows,
    turning: turningPoint(rows.map((r) => r.risk)),
    total: messages.length,
  };
}

function useChatCheck(evidence: Evidence): Load {
  const lang = useAppStore((s) => s.lang);
  const key = `${evidence.sha256}:${lang}`;
  const [load, setLoad] = useState<Load>(
    () => done.get(key) ?? { state: 'loading', done: 0, total: 0 },
  );
  useEffect(() => {
    const cached = done.get(key);
    if (cached) return setLoad(cached);
    let alive = true;
    setLoad({ state: 'loading', done: 0, total: 0 });
    void checkChat(
      evidence,
      lang,
      (n, total) => alive && setLoad({ state: 'loading', done: n, total }),
      () => alive,
    )
      .catch((): Load => ({ state: 'unreadable' }))
      .then((result) => {
        if (result.state === 'ready') done.set(key, result);
        if (alive) setLoad(result);
      });
    return () => {
      alive = false;
    };
  }, [evidence, key, lang]);
  return load;
}

function ChatTimeline({ evidence }: { evidence: Evidence }) {
  const { t } = useTranslation('agents');
  const load = useChatCheck(evidence);
  const list = useRef<HTMLOListElement>(null);

  if (load.state === 'loading')
    return (
      <p role="status" className="flex items-center gap-2 text-text-2">
        <LoaderCircle className="size-4 animate-spin text-brand" aria-hidden />
        {load.total
          ? t('chat.progress', { done: load.done, total: load.total })
          : t('chat.loading')}
      </p>
    );
  if (load.state !== 'ready') return <p className="text-text-2">{t(`chat.${load.state}`)}</p>;

  const { rows, turning } = load;
  const point = turning === null ? null : rows[turning];
  const goTo = () =>
    list.current
      ?.querySelector<HTMLElement>('[data-turning]')
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' });

  return (
    <div data-testid="chat-timeline">
      <p className="flex items-center gap-2 font-medium text-text">
        <MessagesSquare className="size-4 shrink-0 text-text-2" aria-hidden />
        <span className="min-w-0 break-words">{evidence.label}</span>
      </p>
      <div className="mt-3 rounded-card border border-glass-border bg-surface-2 p-3 text-sm">
        {point && turning !== null ? (
          <>
            <p className="text-text">
              {t('chat.turning', {
                n: turning + 1,
                total: rows.length,
                when: point.stamp,
                score: Math.round(point.risk),
              })}
            </p>
            <Button variant="outline" size="sm" className="mt-2" onClick={goTo}>
              {t('chat.jump')}
            </Button>
          </>
        ) : (
          <p className="text-text">{t('chat.noTurning')}</p>
        )}
      </div>
      {/* the shape of the chat: one bar per message */}
      <div className="mt-3 flex h-12 items-end gap-px" aria-hidden>
        {rows.map((r, i) => (
          <span
            key={i}
            className={cn(
              'min-w-px flex-1 rounded-t-sm',
              i === turning && 'outline-2 outline-text',
            )}
            style={{
              height: `${Math.max(6, r.risk)}%`,
              background: TONE_COLOR[riskTone(r.risk)],
            }}
          />
        ))}
      </div>
      <ol
        ref={list}
        className="mt-3 flex max-h-[28rem] flex-col gap-1.5 overflow-y-auto pr-1"
        aria-label={t('chat.title')}
      >
        {rows.map((r, i) => (
          <li
            key={i}
            data-turning={i === turning ? '' : undefined}
            className={cn(
              'rounded-card border p-2.5',
              i === turning ? 'border-risk-warn' : 'border-glass-border',
            )}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-text-2">
              <span className="min-w-0 truncate">
                <span className="font-medium text-text">{r.sender}</span> · {r.stamp}
              </span>
              <span
                className="font-mono tabular-nums"
                style={{ color: TONE_COLOR[riskTone(r.risk)] }}
              >
                {t('chat.risk', { score: Math.round(r.risk) })}
              </span>
            </div>
            {i === turning && (
              <p className="mt-1 text-xs font-semibold tracking-wide text-risk-warn uppercase">
                {t('chat.turningLabel')}
              </p>
            )}
            <p className="mt-1 line-clamp-4 text-sm break-words whitespace-pre-wrap text-text">
              {r.text}
            </p>
          </li>
        ))}
      </ol>
      {load.total > rows.length && (
        <p className="mt-2 text-sm text-text-2">{t('chat.limited', { max: rows.length })}</p>
      )}
    </div>
  );
}

export function ChatTimelines({ c, className }: { c: CaseFile; className?: string }) {
  const { t } = useTranslation('agents');
  const chats = chatEvidence(c);
  if (!chats.length) return null;
  return (
    <Section title={t('chat.title')} hint={t('chat.hint')} className={className}>
      <div className="flex flex-col gap-6">
        {chats.map((e) => (
          <ChatTimeline key={e.id} evidence={e} />
        ))}
      </div>
    </Section>
  );
}
