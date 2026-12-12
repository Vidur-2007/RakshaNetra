/**
 * /case/alerts: the latest RBI and SEBI press releases about fraud and cautions (GET /api/alerts),
 * and the official channels where warnings are published. Titles are shown as the regulators
 * wrote them, as plain text, each linked to the regulator's own page.
 */
import { OFFICIAL_CHANNELS, parseAlertFeed, type AlertFeedAnswer } from '@akshi/agents';
import { ArrowLeft, ExternalLink, LoaderCircle, Megaphone, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/lib/store';
import { Note, PageTitle } from '../case/ui';
import { formatTime } from '../case/view';
import { request } from '../net';

type State =
  | { stage: 'loading' }
  | { stage: 'offline' }
  | { stage: 'failed' }
  | { stage: 'done'; feed: AlertFeedAnswer };

export default function AlertsPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('alerts.title'));
  const lang = useAppStore((s) => s.lang);
  const online = useAppStore((s) => s.online);
  const [state, setState] = useState<State>(() =>
    online ? { stage: 'loading' } : { stage: 'offline' },
  );

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!online) return setState({ stage: 'offline' });
      setState({ stage: 'loading' });
      const feed = parseAlertFeed(await request('/api/alerts', { method: 'GET' }, 10_000, signal));
      if (signal?.aborted) return;
      setState(feed ? { stage: 'done', feed } : { stage: 'failed' });
    },
    [online],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    void load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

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
        <PageTitle>{t('alerts.title')}</PageTitle>
      </div>
      <p className="mt-2 max-w-2xl text-text-2">{t('alerts.intro')}</p>

      <div
        className="surface mt-5 flex flex-col gap-3 p-4 sm:p-6"
        aria-live="polite"
        data-testid="alerts-feed"
      >
        {state.stage === 'loading' && (
          <p role="status" className="flex items-center gap-2 text-text-2">
            <LoaderCircle className="size-4 animate-spin text-brand" aria-hidden />
            {t('alerts.loading')}
          </p>
        )}
        {state.stage === 'offline' && <p className="text-text">{t('alerts.offline')}</p>}
        {state.stage === 'failed' && <p className="text-text">{t('alerts.failed')}</p>}
        {state.stage === 'done' && (
          <>
            {state.feed.items.length ? (
              <ul className="flex flex-col divide-y divide-glass-border">
                {state.feed.items.map((a) => (
                  <li key={a.url} className="py-2.5 first:pt-0 last:pb-0">
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-text underline-offset-2 hover:underline"
                    >
                      {a.title}
                    </a>
                    <p className="mt-0.5 text-sm text-text-2">
                      {t(`alerts.source.${a.source}`)}
                      {a.date && ` · ${formatTime(a.date, lang)}`}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-text">{t('alerts.none')}</p>
            )}
            {state.feed.failed.length > 0 && (
              <p className="text-sm text-text-2">
                {t('alerts.partly', {
                  sources: state.feed.failed.map((s) => t(`alerts.source.${s}`)).join(', '),
                })}
              </p>
            )}
          </>
        )}
        {state.stage !== 'loading' && state.stage !== 'offline' && (
          <div>
            <Button type="button" variant="ghost" size="sm" onClick={() => void load()}>
              <RefreshCw aria-hidden />
              {t('alerts.refresh')}
            </Button>
          </div>
        )}
        <Note icon={Megaphone}>{t('alerts.note')}</Note>
      </div>

      <div className="surface mt-5 flex flex-col gap-2 p-4 sm:p-6">
        <h2 className="font-medium text-text">{t('alerts.channelsTitle')}</h2>
        <ul className="flex flex-col gap-2.5">
          {OFFICIAL_CHANNELS.map((c) => (
            <li key={c.id}>
              <a
                href={c.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-brand underline underline-offset-2"
              >
                {t(`alerts.channel.${c.id}.name`)}
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
              <p className="text-sm text-text-2">{t(`alerts.channel.${c.id}.desc`)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
