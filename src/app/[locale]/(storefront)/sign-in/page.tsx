import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SignInForm } from '@/design-system/auth';
import { routing } from '@/i18n/routing';

export default async function SignInPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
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
          {t('signInTitle')}
        </h1>
        <p className="text-sm text-ink-secondary">{t('signInSubtitle')}</p>
      </div>
      <SignInForm nextPath={sp.next} />
    </div>
  );
}
