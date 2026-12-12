import { BRAND, type CaseFile } from '@akshi/contracts';
import { FileArchive, FileDown, FileJson, LoaderCircle, Network, Siren, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { downloadEvidencePack } from './pack';
import { downloadJson, exportCase, whatsappHref, type CaseStage } from './view';

const full = 'w-full justify-start text-left';
const outline = cn(buttonVariants({ variant: 'outline', size: 'lg', className: full }));

export function CaseActions({ c, stage }: { c: CaseFile; stage: CaseStage }) {
  const { t } = useTranslation('agents');
  const contact = useAppStore((s) => s.trustedContact);
  const lang = useAppStore((s) => s.lang);
  const finished = stage !== 'checking';
  const [pack, setPack] = useState<'idle' | 'making' | 'failed'>('idle');
  const makePack = async () => {
    setPack('making');
    try {
      await downloadEvidencePack(c, lang);
      setPack('idle');
    } catch {
      setPack('failed');
    }
  };

  // our result and summary only: the case title quotes the sender, so it stays out
  const message = [t('share.intro')];
  if (stage === 'decided')
    message.push(
      t('share.result', {
        verdict: t(`verdict.${c.verdict}`, { ns: 'translation' }),
        score: Math.round(c.riskScore),
      }),
    );
  if (c.summary) message.push(c.summary);
  if (c.sample) message.push(t('share.sample'));
  message.push(t('share.ask'));

  return (
    <div className="flex flex-col gap-2.5">
      <Link
        to="/sos"
        className={cn(buttonVariants({ variant: 'danger', size: 'lg', className: full }))}
      >
        <Siren aria-hidden />
        {t('actions.sos')}
      </Link>
      {finished && (
        <div>
          <a
            href={whatsappHref(contact?.phone ?? null, message.join('\n'))}
            target="_blank"
            rel="noopener noreferrer"
            className={outline}
          >
            <Users aria-hidden />
            {contact?.name
              ? t('actions.askPerson', { name: contact.name })
              : t('actions.askFamily')}
          </a>
          {!contact && (
            <p className="mt-1.5 px-2 text-sm text-text-2">
              {t('actions.noContact')}{' '}
              <Link to="/settings" className="text-brand underline underline-offset-4">
                {t('actions.setContact')}
              </Link>
            </p>
          )}
        </div>
      )}
      <Link to={`/graph?case=${encodeURIComponent(c.id)}`} className={outline}>
        <Network aria-hidden />
        {t('actions.network')}
      </Link>
      {finished && (
        <>
          <Link to="?print=1" state={{ printNow: true }} className={outline}>
            <FileDown aria-hidden />
            {t('actions.report')}
          </Link>
          <Button
            variant="outline"
            size="lg"
            className={full}
            onClick={() =>
              downloadJson(
                exportCase(c, new Date()),
                `${BRAND.shortName.toLowerCase()}-case-${c.id.slice(0, 8)}.json`,
              )
            }
          >
            <FileJson aria-hidden />
            {t('actions.export')}
          </Button>
          <div>
            <Button
              variant="outline"
              size="lg"
              className={full}
              disabled={pack === 'making'}
              onClick={() => void makePack()}
            >
              {pack === 'making' ? (
                <LoaderCircle className="animate-spin" aria-hidden />
              ) : (
                <FileArchive aria-hidden />
              )}
              {t('pack.download')}
            </Button>
            <p className="mt-1.5 px-2 text-sm text-text-2" aria-live="polite">
              {pack === 'failed' ? t('pack.failed') : t('pack.hint')}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
