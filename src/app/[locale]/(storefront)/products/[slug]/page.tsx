import { ArrowLeft, CheckCircle2, Star } from 'lucide-react';
import Image from 'next/image';
import { cookies, headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Badge, formatBadgeLabel, Surface } from '@/design-system/primitives';
import {
  ProductAiQa,
  ProductCard,
  ProductReviewForm,
  ProductVariantPanel,
} from '@/design-system/storefront';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { getProductRecommendations } from '@/modules/ai';
import { getProductBySlug, type CatalogProductCard } from '@/modules/catalog';
import { getSessionFromHeaders } from '@/modules/identity';
import { getLiveStoreConfig } from '@/modules/store-config';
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

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [tProduct, tCatalog, cookieStore, storeConfig] = await Promise.all([
    getTranslations('product'),
    getTranslations('catalog'),
    cookies(),
    getLiveStoreConfig(),
  ]);

  const activeCurrency = parseCurrencyCookie(
    cookieStore.get(CURRENCY_COOKIE_NAME)?.value,
    storeConfig.defaultCurrency,
  );
  const activeLocale = locale as 'en' | 'bn';

  if (!process.env.DATABASE_URL) {
    notFound();
  }

  const [product, recommended, sessionUser] = await Promise.all([
    getProductBySlug(slug, activeLocale, activeCurrency),
    getProductRecommendations({
      productSlug: slug,
      locale: activeLocale,
      currency: activeCurrency,
    }),
    getSessionFromHeaders(await headers()),
  ]);
  if (!product) {
    notFound();
  }

  const primaryMedia = product.media[0];
  const primaryMediaUrl = primaryMedia?.url ?? '/products/k-75-keyboard.jpg';
  const specEntries = Object.entries(product.specs);

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/catalog"
        className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-ink-secondary transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {tProduct('backToCatalog')}
      </Link>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Surface tone="subtle" className="overflow-hidden">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src={primaryMediaUrl}
                alt={primaryMedia?.alt ?? product.title}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 58vw"
                unoptimized={primaryMediaUrl.endsWith('.svg')}
                className="object-cover"
              />
            </div>
          </Surface>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={product.type === 'DIGITAL' ? 'accent' : 'neutral'}>
                {product.type === 'DIGITAL'
                  ? tProduct('typeDigital')
                  : tProduct('typePhysical')}
              </Badge>
              <Badge variant="neutral">{product.categoryName}</Badge>
              {product.badgeLabel ? (
                <Badge variant="neutral">
                  {formatBadgeLabel(product.badgeLabel)}
                </Badge>
              ) : null}
            </div>

            <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
              {product.brand}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-ink">
              {product.title}
            </h1>
            <p className="text-sm leading-relaxed text-ink-secondary">
              {product.description}
            </p>
          </div>

          <ProductVariantPanel
            productType={product.type}
            locale={activeLocale}
            variants={product.variants}
          />
        </div>
      </div>

      <section className="grid grid-cols-1 gap-10 border-t border-hairline pt-12 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-4">
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              {tProduct('specsTitle')}
            </h2>
            <Surface tone="elevated" className="divide-y divide-hairline">
              {specEntries.map(([key, value]) => (
                <div
                  key={key}
                  className="grid grid-cols-2 gap-4 px-4 py-3 text-xs"
                >
                  <span className="font-mono uppercase tracking-wider text-ink-muted">
                    {key}
                  </span>
                  <span className="font-mono text-ink">{value}</span>
                </div>
              ))}
            </Surface>
          </div>

          <ProductAiQa productSlug={product.slug} />
        </div>

        <div className="space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              {tProduct('reviewsTitle')}
            </h2>
            {product.averageRating !== null ? (
              <span className="inline-flex items-center gap-1 font-mono text-xs text-ink">
                <Star className="h-3.5 w-3.5 fill-signal text-signal" />
                {product.averageRating.toFixed(1)}
              </span>
            ) : null}
          </div>

          {product.reviews.length > 0 ? (
            <div className="space-y-3">
              {product.reviews.map((review) => (
                <Surface key={review.id} tone="elevated" className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {review.title}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-ink">
                      <Star className="h-3 w-3 fill-signal text-signal" />
                      {review.rating}/5
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    {review.body}
                  </p>
                  <div className="flex items-center gap-2 pt-1 font-mono text-[10px] text-ink-muted">
                    <span>{review.authorName}</span>
                    {review.verifiedPurchase ? (
                      <span className="inline-flex items-center gap-1 text-success">
                        <CheckCircle2 className="h-3 w-3" />
                        {tProduct('verifiedPurchase')}
                      </span>
                    ) : null}
                  </div>
                </Surface>
              ))}
            </div>
          ) : (
            <Surface tone="subtle" className="p-6 text-xs text-ink-secondary">
              {tProduct('noReviews')}
            </Surface>
          )}

          {sessionUser ? (
            <ProductReviewForm productSlug={product.slug} />
          ) : (
            <Surface tone="subtle" className="flex items-center justify-between gap-4 p-4 text-xs">
              <span className="text-ink-secondary">{tProduct('signInToReview')}</span>
              <Link
                href={`/sign-in?next=/products/${product.slug}`}
                className="font-medium text-ink underline underline-offset-4"
              >
                {tProduct('signInReviewCta')}
              </Link>
            </Surface>
          )}
        </div>
      </section>

      {recommended.length > 0 ? (
        <section className="space-y-6 border-t border-hairline pt-12">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-ink">
              {tProduct('recommendedTitle')}
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {tProduct('recommendedSubtitle')}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recommended.map((item) => {
              const stock = getStockPresentation(item.stockStatus, tCatalog);
              return (
                <ProductCard
                  key={item.id}
                  slug={item.slug}
                  type={item.type}
                  brand={item.brand}
                  badgeLabel={item.badgeLabel}
                  categoryName={item.categoryName}
                  title={item.title}
                  subtitle={item.subtitle}
                  imageUrl={item.imageUrl}
                  imageAlt={item.imageAlt}
                  defaultSku={item.defaultSku}
                  variantCount={item.variantCount}
                  price={item.price}
                  compareAtPrice={item.compareAtPrice}
                  stockLabel={stock.label}
                  stockTone={stock.tone}
                  variantsLabel={tCatalog('variantsCount', {
                    count: item.variantCount,
                  })}
                  locale={activeLocale}
                />
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
