import {
  ArrowRight,
  CreditCard,
  Globe,
  Layers,
  Truck,
} from 'lucide-react';
import { cookies } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import {
  Badge,
  getButtonClassName,
  Surface,
} from '@/design-system/primitives';
import { ProductCard } from '@/design-system/storefront';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import {
  getFeaturedProducts,
  listCategories,
  type CatalogProductCard,
  type CategorySummary,
} from '@/modules/catalog';
import { getStoreConfig } from '@/modules/store-config';
import { CURRENCY_COOKIE_NAME, parseCurrencyCookie } from '@/shared';

function getStockPresentation(
  status: CatalogProductCard['stockStatus'],
  tCatalog: Awaited<ReturnType<typeof getTranslations<'catalog'>>>,
): { label: string; tone: 'neutral' | 'accent' | 'signal' | 'success' } {
  switch (status) {
    case 'INSTANT_DIGITAL':
      return { label: tCatalog('stockInstantDigital'), tone: 'accent' };
    case 'LOW_STOCK':
      return { label: tCatalog('stockLowStock'), tone: 'signal' };
    case 'OUT_OF_STOCK':
      return { label: tCatalog('stockOutOfStock'), tone: 'neutral' };
    case 'IN_STOCK':
    default:
      return { label: tCatalog('stockInStock'), tone: 'success' };
  }
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [tHome, tCatalog, cookieStore] = await Promise.all([
    getTranslations('home'),
    getTranslations('catalog'),
    cookies(),
  ]);

  const storeConfig = getStoreConfig();
  const activeCurrency = parseCurrencyCookie(
    cookieStore.get(CURRENCY_COOKIE_NAME)?.value,
    storeConfig.defaultCurrency,
  );
  const activeLocale = locale as 'en' | 'bn';

  let featuredProducts: CatalogProductCard[] = [];
  let categories: CategorySummary[] = [];

  if (process.env.DATABASE_URL) {
    try {
      [featuredProducts, categories] = await Promise.all([
        getFeaturedProducts(activeLocale, activeCurrency),
        listCategories(activeLocale),
      ]);
    } catch {
      // Render clean empty DB prompt when schema is not yet pushed/seeded.
    }
  }

  const pillars = [
    {
      key: 'currency',
      icon: Globe,
      title: tHome('cards.currencyTitle'),
      description: tHome('cards.currencyDesc'),
      meta: storeConfig.supportedCurrencies.join(' · '),
    },
    {
      key: 'fulfillment',
      icon: Layers,
      title: tHome('cards.fulfillmentTitle'),
      description: tHome('cards.fulfillmentDesc'),
      meta: 'PHYSICAL + DIGITAL',
    },
    {
      key: 'payments',
      icon: CreditCard,
      title: tHome('cards.paymentsTitle'),
      description: tHome('cards.paymentsDesc'),
      meta: `${storeConfig.enabledPaymentGateways.length} ADAPTERS`,
    },
    {
      key: 'couriers',
      icon: Truck,
      title: tHome('cards.couriersTitle'),
      description: tHome('cards.couriersDesc'),
      meta: `${storeConfig.enabledCouriers.length} CARRIERS`,
    },
  ] as const;

  return (
    <div className="mx-auto max-w-6xl space-y-16 px-4 py-14 sm:px-6 sm:py-20">
      <section className="border-b border-hairline pb-14">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Badge variant="neutral">{tHome('eyebrow')}</Badge>
          <Badge variant="accent">{activeCurrency}</Badge>
        </div>

        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          {tHome('title')}
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
          {tHome('subtitle')}
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/catalog" className={getButtonClassName('primary', 'lg')}>
            {tHome('primaryCta')}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/catalog?type=DIGITAL"
            className={getButtonClassName('outline', 'lg')}
          >
            {tHome('secondaryCta')}
          </Link>
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-ink">
              {tHome('featuredTitle')}
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {tHome('featuredSubtitle')}
            </p>
          </div>
          <Link
            href="/catalog"
            className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-ink transition-colors hover:text-accent"
          >
            {tHome('viewAll')}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {featuredProducts.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((product) => {
              const stock = getStockPresentation(product.stockStatus, tCatalog);
              return (
                <ProductCard
                  key={product.id}
                  slug={product.slug}
                  type={product.type}
                  brand={product.brand}
                  badgeLabel={product.badgeLabel}
                  categoryName={product.categoryName}
                  title={product.title}
                  subtitle={product.subtitle}
                  imageUrl={product.imageUrl}
                  imageAlt={product.imageAlt}
                  defaultSku={product.defaultSku}
                  variantCount={product.variantCount}
                  price={product.price}
                  compareAtPrice={product.compareAtPrice}
                  stockLabel={stock.label}
                  stockTone={stock.tone}
                  variantsLabel={tCatalog('variantsCount', {
                    count: product.variantCount,
                  })}
                  locale={activeLocale}
                />
              );
            })}
          </div>
        ) : (
          <Surface tone="subtle" className="p-8">
            <h3 className="text-sm font-semibold text-ink">
              {tHome('emptyDbTitle')}
            </h3>
            <p className="mt-2 max-w-2xl font-mono text-xs leading-relaxed text-ink-secondary">
              {tHome('emptyDbDesc')}
            </p>
          </Surface>
        )}
      </section>

      {categories.length > 0 ? (
        <section className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-ink">
              {tHome('categoriesTitle')}
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {tHome('categoriesSubtitle')}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/catalog?category=${cat.slug}`}
                className="group block"
              >
                <Surface
                  tone="elevated"
                  className="flex h-full flex-col justify-between p-5 transition-colors group-hover:border-ink"
                >
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
                      {tHome('productsCount', { count: cat.productCount })}
                    </p>
                    <h3 className="mt-2 text-sm font-semibold text-ink">
                      {cat.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                      {cat.description}
                    </p>
                  </div>
                </Surface>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-6 border-t border-hairline pt-12">
        <h2 className="text-xl font-semibold tracking-tight text-ink">
          {tHome('architectureTitle')}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map(({ key, icon: Icon, title, description, meta }) => (
            <Surface key={key} tone="elevated" className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center border border-hairline bg-subtle text-ink">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  {meta}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-ink">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                {description}
              </p>
            </Surface>
          ))}
        </div>
      </section>
    </div>
  );
}
