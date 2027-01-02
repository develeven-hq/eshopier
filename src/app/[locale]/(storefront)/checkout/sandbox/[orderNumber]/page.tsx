import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SandboxPaymentPanel } from '@/design-system/storefront';
import { routing } from '@/i18n/routing';
import { getOrderByNumber } from '@/modules/orders';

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

  const [order, sp] = await Promise.all([
    getOrderByNumber(orderNumber),
    searchParams,
  ]);
  if (!order) {
    notFound();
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
