import { cookies, headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { getButtonClassName, Surface } from '@/design-system/primitives';
import {
  CheckoutClient,
  type CheckoutCartSummary,
  type CheckoutZoneOption,
} from '@/design-system/storefront';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { getHydratedCart } from '@/modules/cart';
import { getSessionFromHeaders } from '@/modules/identity';
import { computeQuoteForLines, listActiveShippingZones } from '@/modules/pricing';
import { getLiveStoreConfig } from '@/modules/store-config';
import {
  CART_COOKIE_NAME,
  CURRENCY_COOKIE_NAME,
  parseCurrencyCookie,
} from '@/shared';

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [tCheckout, cookieStore, reqHeaders, storeConfig] = await Promise.all([
    getTranslations('checkout'),
    cookies(),
    headers(),
    getLiveStoreConfig(),
  ]);

  const activeLocale = locale as 'en' | 'bn';
  const activeCurrency = parseCurrencyCookie(
    cookieStore.get(CURRENCY_COOKIE_NAME)?.value,
    storeConfig.defaultCurrency,
  );
  const cartId = cookieStore.get(CART_COOKIE_NAME)?.value ?? null;

  let cartSummary: CheckoutCartSummary | null = null;
  let zones: CheckoutZoneOption[] = [];
  let defaultEmail = '';
  let isAuthenticated = false;

  if (process.env.DATABASE_URL) {
    try {
      const sessionUser = await getSessionFromHeaders(reqHeaders);
      isAuthenticated = sessionUser !== null;
      defaultEmail = sessionUser?.email ?? '';
      const [cart, activeZones] = await Promise.all([
        getHydratedCart({
          cartId,
          userId: sessionUser?.id ?? null,
          locale: activeLocale,
          currencyCode: activeCurrency,
        }),
        listActiveShippingZones(),
      ]);

      zones = activeZones.map((z) => ({
        code: z.code,
        nameEn: z.nameEn,
        nameBn: z.nameBn,
        estimatedDaysMin: z.estimatedDaysMin,
        estimatedDaysMax: z.estimatedDaysMax,
      }));

      if (cart.items.length > 0) {
        const defaultZoneCode = cart.analysis.hasPhysical
          ? (zones[0]?.code ?? null)
          : null;
        const initialQuoteResult = await computeQuoteForLines({
          items: cart.items.map((item) => ({
            unitPriceMinor: item.unitPrice.amountMinor,
            quantity: item.quantity,
            weightGrams: item.weightGrams,
            productType: item.productType,
          })),
          couponCode: cart.couponCode,
          shippingZoneCode: defaultZoneCode,
          currencyCode: cart.currencyCode,
        });

        cartSummary = {
          items: cart.items.map((item) => ({
            id: item.id,
            title: item.title,
            variantName: item.variantName,
            productType: item.productType,
            quantity: item.quantity,
            lineTotal: item.lineTotal,
          })),
          subtotal: cart.subtotal,
          couponCode: cart.couponCode,
          initialQuote: initialQuoteResult.totals,
          hasPhysical: cart.analysis.hasPhysical,
          isDigitalOnly: cart.analysis.isDigitalOnly,
          isMixed: cart.analysis.isMixed,
          currencyCode: cart.currencyCode,
        };
      }
    } catch {
      cartSummary = null;
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
      <header className="border-b border-hairline pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          {tCheckout('title')}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">{tCheckout('subtitle')}</p>
      </header>

      {cartSummary ? (
        <div className="space-y-6">
          {!isAuthenticated ? (
            <Surface
              tone="subtle"
              className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-ink">
                  {tCheckout('signInPromptTitle')}
                </h2>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  {tCheckout('signInPromptDesc')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/sign-in?next=/checkout"
                  className={getButtonClassName('primary', 'sm')}
                >
                  {tCheckout('signInCta')}
                </Link>
                <Link
                  href="/sign-up?next=/checkout"
                  className={getButtonClassName('outline', 'sm')}
                >
                  {tCheckout('createAccountCta')}
                </Link>
              </div>
            </Surface>
          ) : null}

          <CheckoutClient
            cart={cartSummary}
            zones={zones}
            defaultEmail={defaultEmail}
          />
        </div>
      ) : (
        <Surface tone="subtle" className="space-y-4 p-12 text-center">
          <h2 className="text-base font-semibold text-ink">
            {tCheckout('emptyTitle')}
          </h2>
          <p className="text-sm text-ink-secondary">{tCheckout('emptyDesc')}</p>
          <div className="pt-2">
            <Link
              href="/catalog"
              className={getButtonClassName('outline', 'sm')}
            >
              {tCheckout('browseCatalog')}
            </Link>
          </div>
        </Surface>
      )}
    </div>
  );
}
