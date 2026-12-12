/**
 * /case/profile: is this social media profile likely fake? The person ticks what they see;
 * nothing is fetched or sent. Includes how to search for a reused profile photo.
 */
import { PROFILE_SIGN_IDS, profileRisk, type ProfileSign } from '@akshi/agents';
import { ArrowLeft, ImageUp, UserSearch } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';
import { TONE_COLOR, riskTone } from '@/lib/risk';
import { Note, PageTitle } from '../case/ui';

export default function ProfilePage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('profile.title'));
  const [ticked, setTicked] = useState<Set<ProfileSign>>(new Set());
  const result = profileRisk(ticked);

  const toggle = (s: ProfileSign) =>
    setTicked((cur) => {
      const next = new Set(cur);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });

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
        <PageTitle>{t('profile.title')}</PageTitle>
      </div>
      <p className="mt-2 max-w-2xl text-text-2">{t('profile.intro')}</p>

      <fieldset className="surface mt-5 flex flex-col gap-1 p-4 sm:p-6">
        <legend className="sr-only">{t('profile.title')}</legend>
        {PROFILE_SIGN_IDS.map((s) => (
          <label key={s} className="flex min-h-11 items-start gap-3 py-1.5 text-text">
            <input
              type="checkbox"
              checked={ticked.has(s)}
              onChange={() => toggle(s)}
              className="mt-1 size-5 shrink-0 accent-brand"
            />
            <span>{t(`profile.q.${s}`)}</span>
          </label>
        ))}
      </fieldset>

      <div
        className="surface mt-5 flex flex-col gap-3 p-4 sm:p-6"
        aria-live="polite"
        data-testid="profile-result"
      >
        <p className="flex items-center gap-2 font-medium text-text">
          <span
            className="size-3 rounded-full"
            style={{ background: TONE_COLOR[riskTone(result.score)] }}
            aria-hidden
          />
          {t(`profile.band.${result.band}`, { count: result.signs.length })}
        </p>
        {result.signs.length > 0 && (
          <ul className="flex flex-col gap-2">
            {result.signs.map((s) => (
              <li key={s} className="text-sm text-text-2">
                {t(`profile.why.${s}`)}
              </li>
            ))}
          </ul>
        )}
        <Note icon={UserSearch}>{t('profile.note')}</Note>
      </div>

      <div className="surface mt-5 flex flex-col gap-2 p-4 sm:p-6">
        <p className="flex items-center gap-2 font-medium text-text">
          <ImageUp className="size-5 text-brand" aria-hidden />
          {t('profile.photoTitle')}
        </p>
        <p className="text-sm text-text-2">{t('profile.photoHow')}</p>
      </div>
    </section>
  );
}
