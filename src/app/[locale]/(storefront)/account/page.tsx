import { Download } from 'lucide-react';
import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SignOutButton } from '@/design-system/auth';
import {
  Badge,
  formatBadgeLabel,
  getButtonClassName,
  Surface,
} from '@/design-system/primitives';
import { Link, redirect } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import {
  claimGuestEntitlementsForUser,
  listUserDigitalEntitlements,
} from '@/modules/digital-delivery';
import { canAccessAdmin, getSessionFromHeaders } from '@/modules/identity';
import { claimGuestOrdersForUser, listUserOrders } from '@/modules/orders';
import { formatMoney } from '@/shared';

export default async function AccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const reqHeaders = await headers();
  const sessionUser = process.env.DATABASE_URL
    ? await getSessionFromHeaders(reqHeaders)
    : null;

  if (!sessionUser) {
    redirect({ href: '/sign-in', locale });
    return null;
  }

  const activeLocale = locale as 'en' | 'bn';
  await Promise.all([
    claimGuestOrdersForUser(sessionUser.id, sessionUser.email),
    claimGuestEntitlementsForUser(sessionUser.id, sessionUser.email),
  ]);
  const [t, userOrders, entitlements] = await Promise.all([
    getTranslations('account'),
    listUserOrders(sessionUser.id),
    listUserDigitalEntitlements(sessionUser.id),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-14 sm:px-6 sm:py-20">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">
            {t('title')}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          {canAccessAdmin(sessionUser.role) ? (
            <Link href="/admin" className={getButtonClassName('primary', 'sm')}>
              {t('openAdmin')}
            </Link>
          ) : null}
          <SignOutButton />
        </div>
      </header>

      <Surface tone="elevated" className="divide-y divide-hairline">
        <div className="flex items-center justify-between px-5 py-4">
          <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
            {t('profileCard')}
          </span>
          <div className="text-right">
            <p className="text-sm font-semibold text-ink">{sessionUser.name}</p>
            <p className="font-mono text-xs text-ink-secondary">
              {sessionUser.email}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between px-5 py-4">
          <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
            {t('roleLabel')}
          </span>
          <Badge variant={canAccessAdmin(sessionUser.role) ? 'accent' : 'neutral'}>
            {formatBadgeLabel(sessionUser.role)}
          </Badge>
        </div>
        <div className="flex items-center justify-between px-5 py-4">
          <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
            {t('localeLabel')}
          </span>
          <span className="font-mono text-xs uppercase text-ink">
            {sessionUser.preferredLocale}
          </span>
        </div>
        <div className="flex items-center justify-between px-5 py-4">
          <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
            {t('currencyLabel')}
          </span>
          <span className="font-mono text-xs text-ink">
            {sessionUser.preferredCurrency}
          </span>
        </div>
      </Surface>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-ink">
          {t('ordersTitle')}
        </h2>
        {userOrders.length === 0 ? (
          <Surface tone="subtle" className="p-6 text-xs text-ink-secondary">
            {t('noOrders')}
          </Surface>
        ) : (
          <Surface tone="elevated" className="divide-y divide-hairline">
            {userOrders.map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-xs"
              >
                <div className="space-y-1">
                  <p className="font-mono font-semibold text-ink">
                    {order.orderNumber}
                  </p>
                  <p className="font-mono text-[10px] text-ink-muted">
                    {new Date(order.createdAt).toLocaleDateString(
                      activeLocale === 'bn' ? 'bn-BD' : 'en-US',
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant="neutral">{formatBadgeLabel(order.status)}</Badge>
                  <span className="font-mono font-semibold tabular-nums text-ink">
                    {formatMoney(
                      { amountMinor: order.totalMinor, currency: order.currencyCode },
                      activeLocale,
                    )}
                  </span>
                  <Link
                    href={`/orders/${order.orderNumber}`}
                    className={getButtonClassName('outline', 'sm')}
                  >
                    {t('viewOrder')}
                  </Link>
                </div>
              </div>
            ))}
          </Surface>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-ink">
          {t('digitalTitle')}
        </h2>
        {entitlements.length === 0 ? (
          <Surface tone="subtle" className="p-6 text-xs text-ink-secondary">
            {t('noDigital')}
          </Surface>
        ) : (
          <Surface tone="elevated" className="divide-y divide-hairline">
            {entitlements.map((ent) => (
              <div
                key={ent.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-xs"
              >
                <div className="space-y-1">
                  <p className="font-semibold text-ink">{ent.fileName}</p>
                  <p className="font-mono text-[11px] text-ink-secondary">
                    {ent.licenseKey} · {ent.downloadCount}/{ent.maxDownloads}
                  </p>
                </div>
                <a
                  href={`/api/v1/digital/download/${ent.id}`}
                  className={getButtonClassName('outline', 'sm')}
                >
                  <Download className="h-3.5 w-3.5" />
                  {t('downloadBtn')}
                </a>
              </div>
            ))}
          </Surface>
        )}
      </section>
    </div>
  );
}
