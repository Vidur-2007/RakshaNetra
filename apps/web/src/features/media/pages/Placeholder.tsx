import { useTranslation } from 'react-i18next';
import { usePageTitle } from '@/hooks/usePageTitle';

/** Stands in for Laptop C's pages until they are built. */
export default function Placeholder({ navKey }: { navKey: string }) {
  const { t } = useTranslation();
  const title = t(`nav.${navKey}`);
  usePageTitle(title);
  return (
    <section className="mx-auto w-full max-w-5xl px-4 pt-8 sm:px-6 lg:pt-12">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
      <p className="mt-2 text-base text-text-2">Built on Laptop C; arrives at the final merge.</p>
    </section>
  );
}
