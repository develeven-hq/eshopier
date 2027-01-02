import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ResetPasswordForm } from '@/design-system/auth';
import { routing } from '@/i18n/routing';

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [t, sp] = await Promise.all([
    getTranslations('auth'),
    searchParams,
  ]);

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-16 sm:px-6 sm:py-24">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          {t('resetTitle')}
        </h1>
        <p className="text-sm text-ink-secondary">{t('resetSubtitle')}</p>
      </div>
      <ResetPasswordForm token={sp.token ?? null} />
    </div>
  );
}
