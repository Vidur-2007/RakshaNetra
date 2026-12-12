/**
 * Caller and SMS sender check (/case/caller): who a call or SMS claims to be against the kind of
 * number or header it came from. Runs on the device: the engine reads the message offline, the
 * rules are in @akshi/agents. Warning signs, not proof.
 */
import {
  callerFindings,
  factsFrom,
  readSender,
  type CallerFacts,
  type Channel,
  type SenderReading,
} from '@akshi/agents';
import type { Finding } from '@akshi/contracts';
import { ArrowLeft, FlaskConical, LoaderCircle, PhoneCall } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { loadEngine } from '@/lib/engineLoader';
import { buildRequest, MAX_INPUT } from '@/lib/scan';
import { useAppStore } from '@/lib/store';
import { Chip, FindingList, Note, PageTitle, SampleBadge } from '../case/ui';

const CHANNELS: Channel[] = ['sms', 'call', 'whatsapp'];

export const CALLER_SAMPLE = {
  sender: 'AX-SBIBNK-P',
  channel: 'sms' as Channel,
  text: 'Dear SBI customer, your KYC has expired and your account will be blocked today. Call 98765 43210 and share the OTP to update.',
};

export interface CallerResult {
  reading: SenderReading;
  findings: Finding[];
}

/** Runs the engine offline on the message (if any), then the caller and sender rules. */
export async function checkCaller(
  sender: string,
  channel: Channel,
  text: string,
  lang: ReturnType<typeof useAppStore.getState>['lang'],
): Promise<CallerResult> {
  const extra = { ...(sender.trim() ? { sender: sender.trim() } : {}), channel };
  let facts: CallerFacts;
  if (text.trim()) {
    const { analyze } = await loadEngine();
    const r = await analyze(
      buildRequest(text, 'message', { lang, cloudAI: false, online: false, blocklist: [] }),
    );
    facts = factsFrom(r, extra);
  } else {
    facts = { text: '', signals: [], category: null, brands: [], phones: [], ...extra };
  }
  return { reading: readSender(facts), findings: callerFindings(facts) };
}

type State =
  | { stage: 'idle' }
  | { stage: 'running' }
  | { stage: 'done'; result: CallerResult }
  | { stage: 'failed' };

export default function CallerPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('caller.title'));
  const lang = useAppStore((s) => s.lang);
  const [sender, setSender] = useState('');
  const [channel, setChannel] = useState<Channel>('sms');
  const [text, setText] = useState('');
  const [sample, setSample] = useState(false);
  const [state, setState] = useState<State>({ stage: 'idle' });
  const senderId = useId();
  const textId = useId();

  const start = async () => {
    if (!sender.trim() && !text.trim()) return;
    setState({ stage: 'running' });
    try {
      setState({ stage: 'done', result: await checkCaller(sender, channel, text, lang) });
    } catch {
      setState({ stage: 'failed' });
    }
  };

  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-8 sm:px-6 lg:pt-12">
      <Link
        to="/case"
        className={buttonVariants({ variant: 'ghost', size: 'sm', className: '-ml-2' })}
      >
        <ArrowLeft aria-hidden />
        {t('allCases')}
      </Link>
      <div className="mt-3">
        <PageTitle>{t('caller.title')}</PageTitle>
      </div>
      <p className="mt-2 max-w-2xl text-text-2">{t('caller.intro')}</p>

      <form
        className="surface mt-5 flex flex-col gap-4 p-4 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void start();
        }}
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="font-medium">{t('caller.channel')}</legend>
          <div className="flex flex-wrap gap-2">
            {CHANNELS.map((c) => (
              <label
                key={c}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-card border border-glass-border bg-surface-2 px-3 has-[:checked]:border-brand"
              >
                <input
                  type="radio"
                  name="channel"
                  value={c}
                  checked={channel === c}
                  onChange={() => setChannel(c)}
                  className="accent-brand"
                />
                {t(`caller.via.${c}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-2">
          <label htmlFor={senderId} className="font-medium">
            {t('caller.sender')}
          </label>
          <input
            id={senderId}
            value={sender}
            maxLength={40}
            autoComplete="off"
            spellCheck={false}
            placeholder="VM-SBIBNK-S · +91 98765 43210 · 1600-123-456"
            onChange={(e) => {
              setSender(e.target.value);
              setSample(false);
            }}
            className="min-h-11 w-full rounded-card border border-input bg-surface-2 px-3.5 font-mono text-base text-text outline-none focus-visible:outline-2 focus-visible:outline-brand"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={textId} className="font-medium">
            {t('caller.message')}
          </label>
          <textarea
            id={textId}
            value={text}
            maxLength={MAX_INPUT}
            onChange={(e) => {
              setText(e.target.value);
              setSample(false);
            }}
            className="min-h-24 w-full resize-y rounded-card border border-input bg-surface-2 p-3.5 text-base text-text outline-none focus-visible:outline-2 focus-visible:outline-brand"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            size="lg"
            disabled={(!sender.trim() && !text.trim()) || state.stage === 'running'}
          >
            <PhoneCall aria-hidden />
            {t('caller.run')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSender(CALLER_SAMPLE.sender);
              setChannel(CALLER_SAMPLE.channel);
              setText(CALLER_SAMPLE.text);
              setSample(true);
            }}
          >
            <FlaskConical aria-hidden />
            {t('caller.useSample')}
          </Button>
          {sample && <SampleBadge />}
        </div>
        <p className="text-sm text-text-2">{t('caller.privacy')}</p>
      </form>

      <div className="mt-5" aria-live="polite">
        {state.stage === 'running' && (
          <p role="status" className="flex items-center gap-2 text-text-2">
            <LoaderCircle className="size-4 animate-spin text-brand" aria-hidden />
            {t('caller.running')}
          </p>
        )}
        {state.stage === 'failed' && <p className="text-text-2">{t('caller.failed')}</p>}
        {state.stage === 'done' && <CallerResults result={state.result} />}
      </div>
    </section>
  );
}

function SenderChip({ reading }: { reading: SenderReading }) {
  const { t } = useTranslation('agents');
  if (reading.header) {
    const h = reading.header;
    return (
      <Chip>
        {t('caller.header', {
          header: h.header,
          kind: h.category ? t(`caller.headerKind.${h.category}`) : t('caller.headerKind.none'),
        })}
      </Chip>
    );
  }
  if (reading.number) return <Chip>{t(`caller.kind.${reading.number.kind}`)}</Chip>;
  return null;
}

export function CallerResults({ result }: { result: CallerResult }) {
  const { t } = useTranslation('agents');
  return (
    <div className="flex flex-col gap-4" data-testid="caller-results">
      <div className="surface flex flex-col gap-3 p-4 sm:p-6">
        <div className="flex flex-wrap gap-2">
          <SenderChip reading={result.reading} />
        </div>
        {result.findings.length ? (
          <FindingList findings={result.findings} />
        ) : (
          <p className="text-text">{t('caller.none')}</p>
        )}
      </div>
      <Note icon={PhoneCall}>{t('caller.note')}</Note>
    </div>
  );
}
