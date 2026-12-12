import type { RehearsalSession } from '@akshi/contracts';
import { ArrowLeft, PhoneCall, PhoneOff, SendHorizontal, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/lib/store';
import { MAX_MESSAGE_CHARS, maskUserText, requestTurn } from '../rehearsal/client';
import { isScenarioId, scenarioById } from '../rehearsal/scenarios';
import {
  addUserTurn,
  applyResponse,
  hangUp,
  isOver,
  scriptedStep,
  startSession,
  stopForDistress,
  userSignal,
} from '../rehearsal/session';
import { getRehearsal, saveRehearsal } from '../rehearsal/store';
import { Debrief, PressureMeter, Transcript } from '../rehearsal/ui';

/** /rehearsal/:id: a scenario id starts a session; a saved session id shows its debrief. */
export default function RehearsalSessionPage() {
  const { id } = useParams();
  const location = useLocation();
  // a new navigation (also "Practise again" on the same scenario) starts fresh
  return <SessionView key={`${id}-${location.key}`} id={id ?? ''} />;
}

type Load = { state: 'loading' } | { state: 'missing' } | { state: 'ready'; session: RehearsalSession };

function SessionView({ id }: { id: string }) {
  const { t } = useTranslation('experience');
  const lang = useAppStore((s) => s.lang);
  const navigate = useNavigate();
  const [load, setLoad] = useState<Load>(() =>
    isScenarioId(id) ? { state: 'ready', session: startSession(id, lang) } : { state: 'loading' },
  );
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState(false);
  const [draft, setDraft] = useState('');
  const [saved, setSaved] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const session = load.state === 'ready' ? load.session : null;
  const scenario = session ? scenarioById(session.scenario) : null;
  usePageTitle(scenario ? `${scenario.title[session!.lang]} · ${t('rehearsal.title')}` : t('rehearsal.title'));

  // a saved session from db.rehearsals
  useEffect(() => {
    if (isScenarioId(id)) return;
    let live = true;
    void getRehearsal(id).then((s) => {
      if (!live) return;
      setLoad(s ? { state: 'ready', session: s } : { state: 'missing' });
      setSaved(!!s);
    });
    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => () => abort.current?.abort(), []);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [session?.turns.length, pending]);

  // a session that ends here (not one opened from history) brings its debrief into view
  const startedLive = useRef(isScenarioId(id));
  const debriefRef = useRef<HTMLDivElement>(null);
  const endedAt = session?.endedAt;
  useEffect(() => {
    if (endedAt && startedLive.current) debriefRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, [endedAt]);

  const setSession = useCallback((s: RehearsalSession) => {
    setLoad({ state: 'ready', session: s });
    if (isOver(s)) void saveRehearsal(s).then(setSaved);
  }, []);

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!session || isOver(session) || pending || !draft.trim()) return;
    const masked = await maskUserText(draft);
    setDraft('');
    const withUser = addUserTurn(session, masked);
    const signal = userSignal(withUser, masked);
    if (signal === 'distress') return setSession(stopForDistress(withUser));
    if (offline) return setSession(scriptedStep(withUser));

    setSession(withUser);
    setPending(true);
    abort.current = new AbortController();
    const res = await requestTurn(withUser, abort.current.signal);
    if (abort.current.signal.aborted) return;
    setPending(false);
    if (res) return setSession(applyResponse(withUser, res));
    setOffline(true);
    setSession(scriptedStep(withUser));
  };

  const end = () => {
    if (!session || isOver(session)) return;
    abort.current?.abort();
    setPending(false);
    setSession(hangUp(session));
  };

  if (load.state === 'loading') return <section className="mx-auto max-w-3xl px-4 pt-10" aria-busy />;
  if (load.state === 'missing' || !session || !scenario) {
    return (
      <section className="mx-auto w-full max-w-3xl px-4 pt-10 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight">{t('rehearsal.title')}</h1>
        <p className="mt-2 text-text-2">{t('rehearsal.notFound')}</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/rehearsal">{t('rehearsal.back')}</Link>
        </Button>
      </section>
    );
  }

  const over = isOver(session);
  const sLang = session.lang;

  return (
    <section aria-labelledby="page-title" className="mx-auto w-full max-w-3xl px-4 pt-6 pb-10 sm:px-6 lg:pt-10">
      <Link
        to="/rehearsal"
        className="inline-flex min-h-tap items-center gap-1.5 text-sm text-text-2 hover:text-text"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t('rehearsal.back')}
      </Link>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
        <h1 id="page-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {scenario.title[sLang]}
        </h1>
        {offline && (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-glass-border px-2.5 py-0.5 text-xs font-medium text-text-2"
            title={t('rehearsal.offlineHint')}
          >
            <WifiOff className="size-3.5" aria-hidden />
            {t('rehearsal.offline')}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-text-2">{scenario.setup[sLang]}</p>
      {offline && <p className="sr-only" role="status">{t('rehearsal.offlineHint')}</p>}

      <div className="mt-4 rounded-3xl border border-glass-border bg-surface-2 p-3 sm:p-4">
        <PressureMeter turns={session.turns} />
        <div className="mt-3 max-h-[min(60vh,560px)] min-h-56 overflow-y-auto pr-1">
          <Transcript turns={session.turns} typing={pending} />
          <div ref={endRef} />
        </div>

        {!over && (
          <>
            <form onSubmit={send} className="mt-3 flex items-end gap-2">
              <label className="sr-only" htmlFor="rehearsal-input">
                {t('rehearsal.inputLabel')}
              </label>
              <input
                id="rehearsal-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={MAX_MESSAGE_CHARS}
                autoComplete="off"
                placeholder={t('rehearsal.placeholder')}
                disabled={pending}
                className="min-h-tap min-w-0 flex-1 rounded-full border border-glass-border bg-surface px-4 text-base outline-none focus-visible:outline-2 focus-visible:outline-brand"
              />
              <Button type="submit" size="icon" aria-label={t('rehearsal.send')} disabled={pending || !draft.trim()}>
                <SendHorizontal aria-hidden />
              </Button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="danger" onClick={end}>
                <PhoneOff aria-hidden />
                {t('rehearsal.hangUp')}
              </Button>
              <Button variant="outline" onClick={end}>
                <PhoneCall aria-hidden />
                {t('rehearsal.callOfficial')}
              </Button>
            </div>
          </>
        )}
      </div>

      <div ref={debriefRef} className="scroll-mt-20" />
      {over && (
        <Debrief
          session={session}
          scenario={scenario}
          lang={sLang}
          saved={saved}
          onAgain={() => navigate(`/rehearsal/${session.scenario}`)}
          onAnother={() => navigate('/rehearsal')}
        />
      )}
    </section>
  );
}
