/**
 * Look-alike domain hunter (/case/lookalikes): names a scammer could register to imitate a site,
 * which of them exist now and how old they are. The API asks DNS and RDAP; no site is visited.
 * "Check this link" starts a case with the address, so the Link agent looks it up.
 */
import {
  lookalikeDomains,
  LookalikesResponseSchema,
  sortLookalikes,
  splitDomain,
  type LookalikeResult,
  type LookalikesResponse,
} from '@akshi/agents';
import { ArrowLeft, Globe, LoaderCircle, Radar, WifiOff } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { createHandoff } from '@/features/handoff';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/lib/store';
import { request } from '../net';
import { Chip, Note, PageTitle } from '../case/ui';

/** the API has a 7-second budget; allow for the round trip */
const TIMEOUT_MS = 10_000;

export async function huntLookalikes(domain: string): Promise<LookalikesResponse | null> {
  const raw = await request(
    `/api/intel/lookalikes?domain=${encodeURIComponent(domain.trim())}`,
    { method: 'GET' },
    TIMEOUT_MS,
  );
  const parsed = LookalikesResponseSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

type State =
  | { stage: 'idle' }
  | { stage: 'running' }
  | { stage: 'done'; result: LookalikesResponse }
  /** offline or the API did not answer: the names only, nothing checked */
  | { stage: 'names'; domain: string; names: ReturnType<typeof lookalikeDomains> }
  | { stage: 'bad' };

export default function LookalikesPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('lookalikes.title'));
  const [domain, setDomain] = useState('');
  const [state, setState] = useState<State>({ stage: 'idle' });
  const inputId = useId();

  const start = async () => {
    const d = domain.trim();
    if (!d) return;
    setState({ stage: 'running' });
    const result = await huntLookalikes(d);
    if (result) return setState({ stage: 'done', result });
    const host = d.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').split(/[/?#]/)[0] ?? '';
    const split = splitDomain(host);
    const names = lookalikeDomains(host);
    setState(
      split && names.length ? { stage: 'names', domain: split.join('.'), names } : { stage: 'bad' },
    );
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
        <PageTitle>{t('lookalikes.title')}</PageTitle>
      </div>
      <p className="mt-2 max-w-2xl text-text-2">{t('lookalikes.intro')}</p>

      <form
        className="surface mt-5 flex flex-col gap-3 p-4 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void start();
        }}
      >
        <label htmlFor={inputId} className="font-medium">
          {t('lookalikes.label')}
        </label>
        <input
          id={inputId}
          value={domain}
          maxLength={300}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="sbi.co.in"
          onChange={(e) => setDomain(e.target.value)}
          className="min-h-11 w-full rounded-card border border-input bg-surface-2 px-3.5 font-mono text-base text-text outline-none focus-visible:outline-2 focus-visible:outline-brand"
        />
        <div>
          <Button type="submit" size="lg" disabled={!domain.trim() || state.stage === 'running'}>
            <Radar aria-hidden />
            {t('lookalikes.run')}
          </Button>
        </div>
        <p className="text-sm text-text-2">{t('lookalikes.privacy')}</p>
      </form>

      <div className="mt-5" aria-live="polite">
        {state.stage === 'running' && (
          <p role="status" className="flex items-center gap-2 text-text-2">
            <LoaderCircle className="size-4 animate-spin text-brand" aria-hidden />
            {t('lookalikes.running')}
          </p>
        )}
        {state.stage === 'bad' && <p className="text-text">{t('lookalikes.bad')}</p>}
        {state.stage === 'names' && <NamesOnly domain={state.domain} names={state.names} />}
        {state.stage === 'done' && <Results result={state.result} />}
      </div>
    </section>
  );
}

function CheckLinkButton({ domain }: { domain: string }) {
  const { t } = useTranslation('agents');
  const navigate = useNavigate();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        const id = createHandoff({ text: `https://${domain}/`, source: 'intake' });
        void navigate(`/case/new?h=${encodeURIComponent(id)}`);
      }}
    >
      <Globe aria-hidden />
      {t('lookalikes.check')}
    </Button>
  );
}

function Row({ r }: { r: LookalikeResult }) {
  const { t } = useTranslation('agents');
  const age =
    r.ageDays === undefined
      ? r.resolves
        ? t('lookalikes.ageUnknown')
        : null
      : t('lookalikes.age', { count: r.ageDays });
  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-mono break-all text-text">{r.display}</p>
        {r.display !== r.domain && (
          <p className="font-mono text-xs break-all text-text-2">{r.domain}</p>
        )}
        <div className="mt-1 flex flex-wrap gap-1.5">
          <Chip>{t(`lookalikes.kind.${r.kind}`)}</Chip>
          {age && (
            <Chip
              {...(r.ageDays !== undefined && r.ageDays < 90 ? { color: 'var(--risk-scam)' } : {})}
            >
              {age}
            </Chip>
          )}
        </div>
      </div>
      {r.resolves && <CheckLinkButton domain={r.domain} />}
    </li>
  );
}

function Results({ result }: { result: LookalikesResponse }) {
  const { t } = useTranslation('agents');
  const sorted = sortLookalikes(result.lookalikes);
  const live = sorted.filter((r) => r.resolves === true);
  const unknown = sorted.filter((r) => r.resolves === null).length;
  return (
    <div className="flex flex-col gap-4" data-testid="lookalike-results">
      <div className="surface p-4 sm:p-6">
        <p className="text-lg font-semibold text-text">
          {t('lookalikes.live', { count: live.length, total: result.total, domain: result.domain })}
        </p>
        {(result.partial || unknown > 0) && (
          <p className="mt-1 text-sm text-text-2">{t('lookalikes.partial', { count: unknown })}</p>
        )}
        {live.length > 0 && (
          <ul className="mt-4 flex flex-col divide-y divide-glass-border">
            {live.map((r) => (
              <Row key={r.domain} r={r} />
            ))}
          </ul>
        )}
      </div>
      <details className="surface p-4 sm:p-6">
        <summary className="cursor-pointer font-medium">{t('lookalikes.allTitle')}</summary>
        <ul className="mt-3 flex flex-col divide-y divide-glass-border">
          {sorted
            .filter((r) => r.resolves !== true)
            .map((r) => (
              <Row key={r.domain} r={r} />
            ))}
        </ul>
      </details>
      <Note icon={Radar}>{t('lookalikes.note')}</Note>
    </div>
  );
}

function NamesOnly({
  domain,
  names,
}: {
  domain: string;
  names: ReturnType<typeof lookalikeDomains>;
}) {
  const { t } = useTranslation('agents');
  const online = useAppStore((s) => s.online);
  return (
    <div className="flex flex-col gap-4" data-testid="lookalike-names">
      <Note icon={WifiOff}>{online ? t('lookalikes.noAnswer') : t('lookalikes.offline')}</Note>
      <div className="surface p-4 sm:p-6">
        <p className="font-medium text-text">{t('lookalikes.namesTitle', { domain })}</p>
        <ul className="mt-3 flex flex-col divide-y divide-glass-border">
          {names.map((n) => (
            <li key={n.domain} className="py-2 first:pt-0 last:pb-0">
              <span className="font-mono break-all text-text">{n.display}</span>{' '}
              <Chip>{t(`lookalikes.kind.${n.kind}`)}</Chip>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
