import { Search } from 'lucide-react';
import { cookies } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Badge, Button, Surface } from '@/design-system/primitives';
import { ProductCard } from '@/design-system/storefront';
import { routing } from '@/i18n/routing';
import { runHybridSearch, type HybridSearchResult } from '@/modules/ai';
import type { CatalogProductCard } from '@/modules/catalog';
import { getLiveStoreConfig } from '@/modules/store-config';
import { CURRENCY_COOKIE_NAME, formatMoney, parseCurrencyCookie } from '@/shared';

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

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [tSearch, tCatalog, sp, cookieStore, storeConfig] = await Promise.all([
    getTranslations('search'),
    getTranslations('catalog'),
    searchParams,
    cookies(),
    getLiveStoreConfig(),
  ]);

  const activeLocale = locale as 'en' | 'bn';
  const activeCurrency = parseCurrencyCookie(
    cookieStore.get(CURRENCY_COOKIE_NAME)?.value,
    storeConfig.defaultCurrency,
  );
  const query = sp.q?.trim() ?? '';

  let result: HybridSearchResult | null = null;
  if (query && process.env.DATABASE_URL) {
    try {
      result = await runHybridSearch({
        query,
        locale: activeLocale,
        currency: activeCurrency,
      });
    } catch {
      result = null;
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
      <header className="space-y-4 border-b border-hairline pb-8">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {tSearch('title')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-secondary">
            {tSearch('subtitle')}
          </p>
        </div>

        <form method="GET" className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder={tSearch('placeholder')}
              className="h-11 w-full rounded-lg border border-hairline bg-elevated pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
            />
          </div>
          <Button type="submit" size="lg">
            {tSearch('button')}
          </Button>
        </form>

        {result ? (
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              {tSearch('filtersDetected')}:
            </span>
            <Badge variant="neutral">
              {tSearch('typeFilter')}: {result.extractedFilters.productType}
            </Badge>
            {result.extractedFilters.maxPriceMinor !== null ? (
              <Badge variant="accent">
                {tSearch('maxPrice')}:{' '}
                {formatMoney(
                  {
                    amountMinor: result.extractedFilters.maxPriceMinor,
                    currency:
                      result.extractedFilters.currencyHint ?? activeCurrency,
                  },
                  activeLocale,
                )}
              </Badge>
            ) : null}
            <span className="ml-auto font-mono text-xs text-ink-muted">
              {tSearch('resultsCount', { count: result.totalMatches })}
            </span>
          </div>
        ) : null}
      </header>

      {result && result.products.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {result.products.map((product) => {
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
      ) : query ? (
        <Surface tone="subtle" className="space-y-2 p-10 text-center">
          <h2 className="text-base font-semibold text-ink">
            {tSearch('emptyTitle')}
          </h2>
          <p className="text-sm text-ink-secondary">{tSearch('emptyDesc')}</p>
        </Surface>
      ) : null}
    </div>
  );
}
