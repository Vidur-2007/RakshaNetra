/**
 * /case/checkup: eight protections against common scams, each answered yes, no or not sure, with
 * how to turn it on and where the advice comes from. The answers stay on this device.
 */
import {
  answerCheckup,
  CHECKUP_ITEMS,
  checkupResult,
  parseCheckup,
  type CheckupAnswer,
  type CheckupState,
} from '@akshi/agents';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/lib/store';
import { safeLocalStorage } from '@/lib/safeStorage';
import { Note, PageTitle } from '../case/ui';
import { formatTime } from '../case/view';

export const CHECKUP_KEY = 'agents.checkup';
const ANSWERS: CheckupAnswer[] = ['yes', 'no', 'unsure'];

export default function CheckupPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('checkup.title'));
  const lang = useAppStore((s) => s.lang);
  const [state, setState] = useState<CheckupState>(() =>
    parseCheckup(safeLocalStorage.getItem(CHECKUP_KEY)),
  );
  const result = checkupResult(state.answers);

  const save = (next: CheckupState) => {
    setState(next);
    safeLocalStorage.setItem(CHECKUP_KEY, JSON.stringify(next));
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
        <PageTitle>{t('checkup.title')}</PageTitle>
      </div>
      <p className="mt-2 max-w-2xl text-text-2">{t('checkup.intro')}</p>

      <ol className="mt-5 flex flex-col gap-3">
        {CHECKUP_ITEMS.map((item) => (
          <li key={item.id} className="surface p-4 sm:p-5">
            <fieldset>
              <legend className="font-medium text-text">{t(`checkup.q.${item.id}`)}</legend>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                {ANSWERS.map((a) => (
                  <label key={a} className="flex min-h-11 items-center gap-2 text-text">
                    <input
                      type="radio"
                      name={item.id}
                      checked={state.answers[item.id] === a}
                      onChange={() => save(answerCheckup(state, item.id, a, new Date()))}
                      className="size-5 accent-brand"
                    />
                    {t(`checkup.${a}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="mt-1 text-sm text-text-2">{t(`checkup.how.${item.id}`)}</p>
            <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
              {item.source && (
                <a
                  href={item.source}
                  target="_blank"
                  rel="noreferrer"
                  className="text-brand underline underline-offset-2"
                  aria-label={t('source.whyLabel')}
                >
                  {t('source.why')}
                </a>
              )}
              {item.tool && (
                <Link to={item.tool} className="text-brand underline underline-offset-2">
                  {t(`checkup.tool.${item.id}`)}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>

      <div
        className="surface mt-5 flex flex-col gap-3 p-4 sm:p-6"
        aria-live="polite"
        data-testid="checkup-result"
      >
        <p className="flex items-center gap-2 font-medium text-text">
          <ShieldCheck className="size-5 text-brand" aria-hidden />
          {t('checkup.result', { on: result.on, total: result.total, score: result.score })}
        </p>
        {result.todo.length > 0 ? (
          <>
            <p className="text-sm font-medium text-text">{t('checkup.todoTitle')}</p>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-text-2">
              {result.todo.map((item) => (
                <li key={item.id}>{t(`checkup.q.${item.id}`)}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-text-2">{t('checkup.allOn')}</p>
        )}
        <Note icon={ShieldCheck}>{t('checkup.note')}</Note>
        {state.updatedAt && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-text-2">
              {t('checkup.saved', { time: formatTime(state.updatedAt, lang) })}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setState(parseCheckup(null));
                safeLocalStorage.removeItem(CHECKUP_KEY);
              }}
            >
              {t('checkup.reset')}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
