import { Search } from 'lucide-react';
import { cookies } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import {
  Button,
  getButtonClassName,
  Surface,
} from '@/design-system/primitives';
import { ProductCard } from '@/design-system/storefront';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import {
  catalogSortSchema,
  catalogTypeFilterSchema,
  listCatalogProductsPaginated,
  listCategories,
  type CatalogProductCard,
  type CategorySummary,
} from '@/modules/catalog';
import { getStoreConfig } from '@/modules/store-config';
import { cn, CURRENCY_COOKIE_NAME, parseCurrencyCookie } from '@/shared';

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

export default async function CatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    category?: string;
    type?: string;
    sort?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [tCatalog, sp, cookieStore] = await Promise.all([
    getTranslations('catalog'),
    searchParams,
    cookies(),
  ]);

  const storeConfig = getStoreConfig();
  const activeCurrency = parseCurrencyCookie(
    cookieStore.get(CURRENCY_COOKIE_NAME)?.value,
    storeConfig.defaultCurrency,
  );
  const activeLocale = locale as 'en' | 'bn';

  const parsedType = catalogTypeFilterSchema.safeParse(sp.type?.toUpperCase());
  const activeType = parsedType.success ? parsedType.data : 'ALL';

  const parsedSort = catalogSortSchema.safeParse(sp.sort);
  const activeSort = parsedSort.success ? parsedSort.data : 'featured';

  const activeCategory = sp.category?.trim() || undefined;
  const activeQuery = sp.q?.trim() || undefined;
  const parsedPage = Number.parseInt(sp.page ?? '1', 10);
  const requestedPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  let categories: CategorySummary[] = [];
  let products: readonly CatalogProductCard[] = [];
  let totalItems = 0;
  let currentPage = 1;
  let totalPages = 1;

  if (process.env.DATABASE_URL) {
    try {
      const [cats, paginated] = await Promise.all([
        listCategories(activeLocale),
        listCatalogProductsPaginated({
          locale: activeLocale,
          currency: activeCurrency,
          category: activeCategory,
          type: activeType,
          sort: activeSort,
          q: activeQuery,
          page: requestedPage,
          pageSize: 12,
        }),
      ]);
      categories = cats;
      products = paginated.items;
      totalItems = paginated.totalItems;
      currentPage = paginated.page;
      totalPages = paginated.totalPages;
    } catch {
      // Fallback cleanly when database isn't synced yet.
    }
  }

  function buildHref(overrides: {
    category?: string | undefined;
    type?: string | undefined;
    sort?: string | undefined;
    q?: string | undefined;
    page?: number | undefined;
  }): string {
    const qs = new URLSearchParams();
    const cat = overrides.category === undefined ? activeCategory : overrides.category;
    const type = overrides.type === undefined ? activeType : overrides.type;
    const sort = overrides.sort === undefined ? activeSort : overrides.sort;
    const q = overrides.q === undefined ? activeQuery : overrides.q;
    const page = overrides.page;
    if (cat) qs.set('category', cat);
    if (type && type !== 'ALL') qs.set('type', type);
    if (sort && sort !== 'featured') qs.set('sort', sort);
    if (q) qs.set('q', q);
    if (page && page > 1) qs.set('page', String(page));
    const query = qs.toString();
    return query ? `/catalog?${query}` : '/catalog';
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
      <header className="border-b border-hairline pb-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {tCatalog('title')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-secondary">
              {tCatalog('subtitle')}
            </p>
          </div>
          <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
            {tCatalog('resultsCount', { count: totalItems })}
          </p>
        </div>

        <form method="GET" className="mt-6 flex flex-wrap items-center gap-3">
          {activeCategory ? (
            <input type="hidden" name="category" value={activeCategory} />
          ) : null}
          {activeType !== 'ALL' ? (
            <input type="hidden" name="type" value={activeType} />
          ) : null}
          {activeSort !== 'featured' ? (
            <input type="hidden" name="sort" value={activeSort} />
          ) : null}

          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              name="q"
              defaultValue={activeQuery ?? ''}
              placeholder={tCatalog('searchPlaceholder')}
              className="h-10 w-full rounded-lg border border-hairline bg-elevated pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
            />
          </div>
          <Button type="submit" variant="primary" size="md">
            {tCatalog('searchButton')}
          </Button>
        </form>
      </header>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={buildHref({ type: 'ALL' })}
            className={cn(
              'rounded-full border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors',
              activeType === 'ALL'
                ? 'border-ink bg-ink text-canvas'
                : 'border-hairline bg-elevated text-ink-secondary hover:border-border-strong hover:text-ink',
            )}
          >
            {tCatalog('allTypes')}
          </Link>
          <Link
            href={buildHref({ type: 'PHYSICAL' })}
            className={cn(
              'rounded-full border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors',
              activeType === 'PHYSICAL'
                ? 'border-ink bg-ink text-canvas'
                : 'border-hairline bg-elevated text-ink-secondary hover:border-border-strong hover:text-ink',
            )}
          >
            {tCatalog('physical')}
          </Link>
          <Link
            href={buildHref({ type: 'DIGITAL' })}
            className={cn(
              'rounded-full border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors',
              activeType === 'DIGITAL'
                ? 'border-ink bg-ink text-canvas'
                : 'border-hairline bg-elevated text-ink-secondary hover:border-border-strong hover:text-ink',
            )}
          >
            {tCatalog('digital')}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            {tCatalog('sortLabel')}:
          </span>
          {(
            [
              ['featured', tCatalog('sortFeatured')],
              ['price_asc', tCatalog('sortPriceAsc')],
              ['price_desc', tCatalog('sortPriceDesc')],
              ['newest', tCatalog('sortNewest')],
            ] as const
          ).map(([sortKey, sortLabel]) => (
            <Link
              key={sortKey}
              href={buildHref({ sort: sortKey })}
              className={cn(
                'rounded-md border px-2.5 py-1 text-xs transition-colors',
                activeSort === sortKey
                  ? 'border-ink bg-subtle font-medium text-ink'
                  : 'border-transparent text-ink-secondary hover:text-ink',
              )}
            >
              {sortLabel}
            </Link>
          ))}
        </div>
      </div>

      {categories.length > 0 ? (
        <div className="flex flex-wrap gap-2 border-b border-hairline pb-6">
          <Link
            href={buildHref({ category: '' })}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-xs transition-colors',
              !activeCategory
                ? 'border-ink bg-subtle font-medium text-ink'
                : 'border-hairline bg-elevated text-ink-secondary hover:border-border-strong hover:text-ink',
            )}
          >
            {tCatalog('allCategories')}
          </Link>
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={buildHref({ category: cat.slug })}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-xs transition-colors',
                activeCategory === cat.slug
                  ? 'border-ink bg-subtle font-medium text-ink'
                  : 'border-hairline bg-elevated text-ink-secondary hover:border-border-strong hover:text-ink',
              )}
            >
              {cat.name}{' '}
              <span className="font-mono text-[10px] text-ink-muted">
                ({cat.productCount})
              </span>
            </Link>
          ))}
        </div>
      ) : null}

      {products.length > 0 ? (
        <div className="space-y-10">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => {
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

          {totalPages > 1 ? (
            <nav
              aria-label="Pagination"
              className="flex items-center justify-between border-t border-hairline pt-6"
            >
              {currentPage > 1 ? (
                <Link
                  href={buildHref({ page: currentPage - 1 })}
                  className={getButtonClassName('outline', 'sm')}
                >
                  {tCatalog('prevPage')}
                </Link>
              ) : (
                <span />
              )}
              <span className="font-mono text-xs text-ink-muted">
                {tCatalog('pageOf', { page: currentPage, totalPages })}
              </span>
              {currentPage < totalPages ? (
                <Link
                  href={buildHref({ page: currentPage + 1 })}
                  className={getButtonClassName('outline', 'sm')}
                >
                  {tCatalog('nextPage')}
                </Link>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </div>
      ) : (
        <Surface tone="subtle" className="space-y-4 p-12 text-center">
          <h2 className="text-base font-semibold text-ink">
            {tCatalog('emptyTitle')}
          </h2>
          <p className="text-sm text-ink-secondary">{tCatalog('emptyDesc')}</p>
          <div className="pt-2">
            <Link
              href="/catalog"
              className={getButtonClassName('outline', 'sm')}
            >
              {tCatalog('resetFilters')}
            </Link>
          </div>
        </Surface>
      )}
    </div>
  );
}
