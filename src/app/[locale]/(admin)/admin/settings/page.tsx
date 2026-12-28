import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { StoreSettingsForm } from '@/design-system/admin';
import { routing } from '@/i18n/routing';
import { getSessionFromHeaders } from '@/modules/identity';
import { getLiveStoreConfig } from '@/modules/store-config';

export default async function AdminSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [tAdmin, storeConfig, sessionUser] = await Promise.all([
    getTranslations('admin'),
    getLiveStoreConfig(),
    getSessionFromHeaders(await headers()),
  ]);

  return (
    <div className="max-w-3xl space-y-8">
      <header className="border-b border-hairline pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          {tAdmin('settingsTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {tAdmin('settingsSubtitle')}
        </p>
      </header>

      <StoreSettingsForm
        isAdmin={sessionUser?.role === 'ADMIN'}
        initial={{
          brandName: storeConfig.brandName,
          organization: storeConfig.organization,
          supportEmail: storeConfig.supportEmail,
          taglineEn: storeConfig.tagline.en,
          taglineBn: storeConfig.tagline.bn,
          sandboxPaymentsEnabled: storeConfig.sandboxPaymentsEnabled,
        }}
      />
    </div>
  );
}
