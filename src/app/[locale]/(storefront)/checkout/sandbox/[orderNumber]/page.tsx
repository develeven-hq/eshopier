import { Lock } from 'lucide-react';
import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { getButtonClassName, Surface } from '@/design-system/primitives';
import { SandboxPaymentPanel } from '@/design-system/storefront';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { canAccessAdmin, getSessionFromHeaders } from '@/modules/identity';
import { getOrderByNumber } from '@/modules/orders';
import { isSandboxEnvEnabled } from '@/modules/payments';
import { getLiveStoreConfig } from '@/modules/store-config';
import { verifyOrderAccessToken } from '@/shared';

export default async function SandboxCheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; orderNumber: string }>;
  searchParams: Promise<{ provider?: string; token?: string }>;
}) {
  const { locale, orderNumber } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  if (!process.env.DATABASE_URL) {
    notFound();
  }

  const [order, sp, reqHeaders, config, tOrders] = await Promise.all([
    getOrderByNumber(orderNumber),
    searchParams,
    headers(),
    getLiveStoreConfig(),
    getTranslations('orders'),
  ]);
  if (!order || !config.sandboxPaymentsEnabled || !isSandboxEnvEnabled()) {
    notFound();
  }

  const sessionUser = await getSessionFromHeaders(reqHeaders);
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
            {tOrders('accessDeniedTitle')}
          </h1>
          <p className="text-sm text-ink-secondary">
            {tOrders('accessDeniedDesc')}
          </p>
          <div className="pt-2">
            <Link
              href={`/sign-in?next=/orders/${order.orderNumber}`}
              className={getButtonClassName('primary', 'sm')}
            >
              {tOrders('signInToView')}
            </Link>
          </div>
        </Surface>
      </div>
    );
  }

  return (
    <div className="px-4 py-16 sm:px-6 sm:py-24">
      <SandboxPaymentPanel
        orderNumber={order.orderNumber}
        provider={sp.provider ?? order.paymentProvider}
        total={{ amountMinor: order.totalMinor, currency: order.currencyCode }}
        accessToken={sp.token ?? null}
      />
    </div>
  );
}
