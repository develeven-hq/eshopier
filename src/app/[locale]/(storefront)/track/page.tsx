import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Surface } from '@/design-system/primitives';
import { TrackingLookupForm } from '@/design-system/storefront';
import { routing } from '@/i18n/routing';

export default async function TrackIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const t = await getTranslations('track');

  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-16 sm:px-6 sm:py-24">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          {t('title')}
        </h1>
        <p className="text-sm text-ink-secondary">{t('subtitle')}</p>
      </div>
      <Surface tone="elevated" className="p-6 sm:p-8">
        <TrackingLookupForm />
      </Surface>
    </div>
  );
}
