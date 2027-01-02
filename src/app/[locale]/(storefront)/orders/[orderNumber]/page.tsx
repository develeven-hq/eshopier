import { Download, Lock, Truck } from 'lucide-react';
import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import {
  Badge,
  formatBadgeLabel,
  getButtonClassName,
  Surface,
} from '@/design-system/primitives';
import { OrderActions } from '@/design-system/storefront';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { listOrderDigitalEntitlements } from '@/modules/digital-delivery';
import { canAccessAdmin, getSessionFromHeaders } from '@/modules/identity';
import { getOrderByNumber } from '@/modules/orders';
import { formatMoney, verifyOrderAccessToken } from '@/shared';

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; orderNumber: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale, orderNumber } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [t, sp, reqHeaders] = await Promise.all([
    getTranslations('orders'),
    searchParams,
    headers(),
  ]);
  const activeLocale = locale as 'en' | 'bn';

  if (!process.env.DATABASE_URL) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <Surface tone="subtle" className="space-y-2 p-10">
          <h1 className="text-lg font-semibold text-ink">{t('notFoundTitle')}</h1>
          <p className="text-sm text-ink-secondary">{t('notFoundDesc')}</p>
        </Surface>
      </div>
    );
  }

  const [order, sessionUser] = await Promise.all([
    getOrderByNumber(orderNumber),
    getSessionFromHeaders(reqHeaders),
  ]);
  if (!order) {
    notFound();
  }

  const isOwnerOrAdmin = Boolean(
    sessionUser && (canAccessAdmin(sessionUser.role) || order.userId === sessionUser.id),
  );
  const hasValidToken = verifyOrderAccessToken(
    order.orderNumber,
    order.customerEmail,
    sp.token,
  );

  if (!isOwnerOrAdmin && !hasValidToken) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <Surface tone="elevated" className="space-y-4 p-8 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-hairline bg-subtle text-ink-secondary">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold text-ink">
            {t('accessDeniedTitle')}
          </h1>
          <p className="text-sm text-ink-secondary">{t('accessDeniedDesc')}</p>
          <div className="pt-2">
            <Link
              href={`/sign-in?next=/orders/${order.orderNumber}`}
              className={getButtonClassName('primary', 'sm')}
            >
              {t('signInToView')}
            </Link>
          </div>
        </Surface>
      </div>
    );
  }

  const entitlements = await listOrderDigitalEntitlements(order.id);
  const hasPhysical = order.fulfillmentGroups.some((g) => g.type === 'PHYSICAL');
  const tokenSuffix = sp.token ? `?token=${encodeURIComponent(sp.token)}` : '';

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            {t('title')}
          </p>
          <h1 className="mt-1 font-mono text-2xl font-semibold text-ink sm:text-3xl">
            {order.orderNumber}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={order.status === 'CANCELLED' ? 'signal' : 'success'}>
            {formatBadgeLabel(order.status)}
          </Badge>
          {hasPhysical ? (
            <Link
              href={`/track/${order.orderNumber}`}
              className={getButtonClassName('outline', 'sm', 'print:hidden')}
            >
              <Truck className="h-3.5 w-3.5" />
              {t('trackBtn')}
            </Link>
          ) : null}
          <OrderActions
            orderNumber={order.orderNumber}
            accessToken={sp.token ?? null}
            canCancel={
              order.status === 'PENDING_PAYMENT' ||
              order.status === 'COD_CONFIRMED'
            }
          />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
        <Surface tone="elevated" className="divide-y divide-hairline md:col-span-7">
          <div className="px-5 py-3">
            <h2 className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {t('itemsTitle')}
            </h2>
          </div>
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 px-5 py-4 text-xs">
              <div>
                <p className="font-semibold text-ink">
                  {item.titleSnapshot} × {item.quantity}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-ink-muted">
                  {item.skuSnapshot} · {item.variantNameSnapshot} · {item.productType}
                </p>
              </div>
              <span className="font-mono tabular-nums text-ink">
                {formatMoney(
                  { amountMinor: item.lineTotalMinor, currency: order.currencyCode },
                  activeLocale,
                )}
              </span>
            </div>
          ))}
        </Surface>

        <Surface tone="elevated" className="space-y-3 p-5 md:col-span-5">
          <h2 className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            {t('totalsTitle')}
          </h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('subtotal')}</span>
              <span className="font-mono tabular-nums text-ink">
                {formatMoney({ amountMinor: order.subtotalMinor, currency: order.currencyCode }, activeLocale)}
              </span>
            </div>
            {order.discountMinor > 0 ? (
              <div className="flex justify-between">
                <span className="text-ink-secondary">{t('discount')}</span>
                <span className="font-mono tabular-nums text-success">
                  -{formatMoney({ amountMinor: order.discountMinor, currency: order.currencyCode }, activeLocale)}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('shipping')}</span>
              <span className="font-mono tabular-nums text-ink">
                {formatMoney({ amountMinor: order.shippingMinor, currency: order.currencyCode }, activeLocale)}
              </span>
            </div>
            <div className="flex justify-between border-t border-hairline pt-2 font-semibold">
              <span className="text-ink">{t('total')}</span>
              <span className="font-mono text-base tabular-nums text-ink">
                {formatMoney({ amountMinor: order.totalMinor, currency: order.currencyCode }, activeLocale)}
              </span>
            </div>
          </div>

          <div className="space-y-2 border-t border-hairline pt-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              {t('fulfillmentTitle')}
            </p>
            <div className="flex flex-wrap gap-2">
              {order.fulfillmentGroups.map((group) => (
                <Badge key={group.id} variant={group.type === 'DIGITAL' ? 'accent' : 'neutral'}>
                  {formatBadgeLabel(group.type)}: {formatBadgeLabel(group.status)}
                </Badge>
              ))}
            </div>
          </div>
        </Surface>
      </div>

      {entitlements.length > 0 ? (
        <Surface tone="elevated" className="divide-y divide-hairline">
          <div className="px-5 py-3">
            <h2 className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {t('digitalTitle')}
            </h2>
          </div>
          {entitlements.map((ent) => (
            <div
              key={ent.id}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-xs"
            >
              <div className="space-y-1">
                <p className="font-semibold text-ink">{ent.fileName}</p>
                <p className="font-mono text-[11px] text-ink-secondary">
                  {t('licenseLabel')}: {ent.licenseKey} ·{' '}
                  {t('downloadsUsed', { used: ent.downloadCount, max: ent.maxDownloads })}
                </p>
              </div>
              <a
                href={`/api/v1/digital/download/${ent.id}${tokenSuffix}`}
                className={getButtonClassName('outline', 'sm')}
              >
                <Download className="h-3.5 w-3.5" />
                {t('downloadBtn')}
              </a>
            </div>
          ))}
        </Surface>
      ) : null}
    </div>
  );
}
