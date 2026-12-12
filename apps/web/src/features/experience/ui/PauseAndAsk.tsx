import { HandHeart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { whatsappHref } from '../guardian/guardian';

/** The message to the guardian. It never contains the safe word. */
export function usePauseMessage(): string {
  const { t } = useTranslation('experience');
  const contact = useAppStore((s) => s.trustedContact);
  return contact?.name ? t('guardian.pauseMessage', { name: contact.name }) : t('guardian.pauseMessageNoName');
}

/**
 * "Pause and ask" (SPEC_B_EXPERIENCE.md §7): opens WhatsApp with a short message to the guardian
 * contact. Without a contact it leads to /guardian to set one. Any page can drop it in.
 */
export function PauseAndAsk({ className, variant = 'outline' }: { className?: string; variant?: 'outline' | 'default' | 'cyan' }) {
  const { t } = useTranslation('experience');
  const contact = useAppStore((s) => s.trustedContact);
  const message = usePauseMessage();
  if (!contact?.phone) {
    return (
      <Link to="/guardian" className={cn(buttonVariants({ variant }), className)}>
        <HandHeart aria-hidden />
        {t('guardian.pauseSetUp')}
      </Link>
    );
  }
  return (
    <a
      href={whatsappHref(contact.phone, message)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonVariants({ variant }), className)}
    >
      <HandHeart aria-hidden />
      {t('guardian.pauseAsk', { name: contact.name || contact.phone })}
    </a>
  );
}
