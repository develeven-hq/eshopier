import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ForgotPasswordForm } from '@/design-system/auth';
import { routing } from '@/i18n/routing';

export default async function ForgotPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const t = await getTranslations('auth');

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-16 sm:px-6 sm:py-24">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          {t('forgotTitle')}
        </h1>
        <p className="text-sm text-ink-secondary">{t('forgotSubtitle')}</p>
      </div>
      <ForgotPasswordForm />
    </div>
  );
}
