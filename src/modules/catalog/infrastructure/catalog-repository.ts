import { asc, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  categories,
  categoryTranslations,
  fxRates,
  inventoryItems,
  productMedia,
  products,
  productTranslations,
  productVariants,
  reviews,
  variantPrices,
} from '@/db/schema';
import type { CurrencyCode } from '@/shared';
import {
  computeStockStatus,
  resolveVariantPrice,
  type AdminCatalogStats,
  type CatalogProductCard,
  type CategorySummary,
  type ProductDetail,
  type VariantPriceEntry,
} from '../domain/product';
import type { CatalogSort, CatalogTypeFilter } from '../schemas';

interface TranslationPick<T extends { locale: 'en' | 'bn' }> {
  pick(rows: readonly T[], preferred: 'en' | 'bn'): T | undefined;
}

const pickTranslation = <T extends { locale: 'en' | 'bn' }>(
  rows: readonly T[],
  preferred: 'en' | 'bn',
): T | undefined => {
  return rows.find((r) => r.locale === preferred) ?? rows.find((r) => r.locale === 'en') ?? rows[0];
};

// Keep helper typed clearly.
const _check: TranslationPick<{ locale: 'en' | 'bn' }> = { pick: pickTranslation };
void _check;

async function loadFxRateMap(): Promise<Partial<Record<CurrencyCode, number>>> {
  const db = getDb();
  const rows = await db.select().from(fxRates);
  const map: Partial<Record<CurrencyCode, number>> = {};
  for (const row of rows) {
    map[row.currencyCode] = row.rateMicros;
  }
  return map;
}

export async function queryCategories(
  locale: 'en' | 'bn',
): Promise<CategorySummary[]> {
  const db = getDb();
  const [catRows, transRows, countRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db.select().from(categoryTranslations),
    db
      .select({
        categoryId: products.categoryId,
        total: count(),
      })
      .from(products)
      .where(eq(products.status, 'ACTIVE'))
      .groupBy(products.categoryId),
  ]);

  const countMap = new Map<string, number>();
  for (const row of countRows) {
    countMap.set(row.categoryId, row.total);
  }

  return catRows.map((cat) => {
    const trans = pickTranslation(
      transRows.filter((t) => t.categoryId === cat.id),
      locale,
    );
    return {
      id: cat.id,
      slug: cat.slug,
      name: trans?.name ?? cat.slug,
      description: trans?.description ?? '',
      productCount: countMap.get(cat.id) ?? 0,
    };
  });
}

export interface QueryCatalogParams {
  readonly locale: 'en' | 'bn';
  readonly currency: CurrencyCode;
  readonly category?: string | undefined;
  readonly type: CatalogTypeFilter;
  readonly sort: CatalogSort;
  readonly q?: string | undefined;
  readonly featuredOnly?: boolean;
}

export async function queryCatalogProducts(
  params: QueryCatalogParams,
): Promise<CatalogProductCard[]> {
  const db = getDb();
  const [
    allProducts,
    allCategories,
    catTrans,
    prodTrans,
    allVariants,
    allPrices,
    allMedia,
    allInventory,
    allReviews,
    fxMap,
  ] = await Promise.all([
    db
      .select()
      .from(products)
      .where(eq(products.status, 'ACTIVE'))
      .orderBy(desc(products.featured), desc(products.createdAt)),
    db.select().from(categories),
    db.select().from(categoryTranslations),
    db.select().from(productTranslations),
    db.select().from(productVariants).orderBy(desc(productVariants.isDefault), asc(productVariants.createdAt)),
    db.select().from(variantPrices),
    db.select().from(productMedia).orderBy(asc(productMedia.sortOrder)),
    db.select().from(inventoryItems),
    db
      .select({
        productId: reviews.productId,
        rating: reviews.rating,
      })
      .from(reviews),
    loadFxRateMap(),
  ]);

  const categoryById = new Map(allCategories.map((c) => [c.id, c]));
  const invByVariant = new Map(allInventory.map((i) => [i.variantId, i]));

  const pricesByVariant = new Map<string, VariantPriceEntry[]>();
  for (const p of allPrices) {
    const list = pricesByVariant.get(p.variantId) ?? [];
    list.push({
      currencyCode: p.currencyCode,
      amountMinor: p.amountMinor,
      compareAtMinor: p.compareAtMinor,
    });
    pricesByVariant.set(p.variantId, list);
  }

  const reviewStats = new Map<string, { sum: number; count: number }>();
  for (const r of allReviews) {
    const entry = reviewStats.get(r.productId) ?? { sum: 0, count: 0 };
    entry.sum += r.rating;
    entry.count += 1;
    reviewStats.set(r.productId, entry);
  }

  const searchLower = params.q?.trim().toLowerCase();

  const cards: CatalogProductCard[] = [];
  for (const prod of allProducts) {
    if (params.featuredOnly && !prod.featured) continue;
    if (params.type !== 'ALL' && prod.type !== params.type) continue;

    const category = categoryById.get(prod.categoryId);
    if (!category) continue;
    if (params.category && category.slug !== params.category) continue;

    const trans = pickTranslation(
      prodTrans.filter((t) => t.productId === prod.id),
      params.locale,
    );
    const catTranslation = pickTranslation(
      catTrans.filter((t) => t.categoryId === category.id),
      params.locale,
    );

    const title = trans?.title ?? prod.slug;
    const subtitle = trans?.subtitle ?? '';

    if (searchLower) {
      const enTrans = prodTrans.find(
        (t) => t.productId === prod.id && t.locale === 'en',
      );
      const haystack = [
        title,
        subtitle,
        prod.brand,
        prod.slug,
        enTrans?.title ?? '',
        enTrans?.subtitle ?? '',
        ...(trans?.tags ?? []),
        ...(enTrans?.tags ?? []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchLower)) continue;
    }

    const variants = allVariants.filter((v) => v.productId === prod.id);
    const defaultVariant = variants.find((v) => v.isDefault) ?? variants[0];
    if (!defaultVariant) continue;

    const resolved = resolveVariantPrice(
      pricesByVariant.get(defaultVariant.id) ?? [],
      fxMap,
      params.currency,
    );
    const inv = invByVariant.get(defaultVariant.id);
    const media = allMedia.find((m) => m.productId === prod.id);
    const rev = reviewStats.get(prod.id);

    cards.push({
      id: prod.id,
      slug: prod.slug,
      type: prod.type,
      featured: prod.featured,
      brand: prod.brand,
      badgeLabel: prod.badgeLabel,
      categorySlug: category.slug,
      categoryName: catTranslation?.name ?? category.slug,
      title,
      subtitle,
      imageUrl: media?.url ?? '/products/k-75-keyboard.svg',
      imageAlt:
        params.locale === 'bn'
          ? (media?.altBn ?? title)
          : (media?.altEn ?? title),
      defaultVariantId: defaultVariant.id,
      defaultSku: defaultVariant.sku,
      variantCount: variants.length,
      price: resolved.price,
      compareAtPrice: resolved.compareAtPrice,
      stockStatus: computeStockStatus(
        prod.type,
        inv?.onHand ?? 0,
        inv?.reserved ?? 0,
      ),
      averageRating:
        rev && rev.count > 0 ? Math.round((rev.sum / rev.count) * 10) / 10 : null,
      reviewCount: rev?.count ?? 0,
    });
  }

  switch (params.sort) {
    case 'price_asc':
      cards.sort((a, b) => a.price.amountMinor - b.price.amountMinor);
      break;
    case 'price_desc':
      cards.sort((a, b) => b.price.amountMinor - a.price.amountMinor);
      break;
    case 'newest':
      // Already ordered by createdAt desc fallback after featured.
      break;
    case 'featured':
    default:
      cards.sort((a, b) => Number(b.featured) - Number(a.featured));
      break;
  }

  return cards;
}

export async function queryProductBySlug(
  slug: string,
  locale: 'en' | 'bn',
  currency: CurrencyCode,
): Promise<ProductDetail | null> {
  const db = getDb();
  const [prod] = await db
    .select()
    .from(products)
    .where(eq(products.slug, slug))
    .limit(1);

  if (!prod || prod.status !== 'ACTIVE') {
    return null;
  }

  const [categoryRows, catTransRows, prodTransRows, variantRows, mediaRows, reviewRows, fxMap] =
    await Promise.all([
      db.select().from(categories).where(eq(categories.id, prod.categoryId)).limit(1),
      db
        .select()
        .from(categoryTranslations)
        .where(eq(categoryTranslations.categoryId, prod.categoryId)),
      db
        .select()
        .from(productTranslations)
        .where(eq(productTranslations.productId, prod.id)),
      db
        .select()
        .from(productVariants)
        .where(eq(productVariants.productId, prod.id))
        .orderBy(desc(productVariants.isDefault), asc(productVariants.createdAt)),
      db
        .select()
        .from(productMedia)
        .where(eq(productMedia.productId, prod.id))
        .orderBy(asc(productMedia.sortOrder)),
      db
        .select()
        .from(reviews)
        .where(eq(reviews.productId, prod.id))
        .orderBy(desc(reviews.createdAt)),
      loadFxRateMap(),
    ]);

  const variantIds = variantRows.map((v) => v.id);
  const [priceRows, invRows] =
    variantIds.length > 0
      ? await Promise.all([
          db
            .select()
            .from(variantPrices)
            .where(inArray(variantPrices.variantId, variantIds)),
          db
            .select()
            .from(inventoryItems)
            .where(inArray(inventoryItems.variantId, variantIds)),
        ])
      : [[], []];

  const category = categoryRows[0];
  const catTrans = pickTranslation(catTransRows, locale);
  const trans = pickTranslation(prodTransRows, locale);
  const invByVariant = new Map(invRows.map((i) => [i.variantId, i]));

  const ratingSum = reviewRows.reduce((acc, r) => acc + r.rating, 0);

  return {
    id: prod.id,
    slug: prod.slug,
    type: prod.type,
    featured: prod.featured,
    brand: prod.brand,
    badgeLabel: prod.badgeLabel,
    categorySlug: category?.slug ?? 'uncategorized',
    categoryName: catTrans?.name ?? category?.slug ?? 'Uncategorized',
    title: trans?.title ?? prod.slug,
    subtitle: trans?.subtitle ?? '',
    description: trans?.description ?? '',
    tags: trans?.tags ?? [],
    specs: prod.specs,
    media: mediaRows.map((m) => ({
      id: m.id,
      url: m.url,
      alt: locale === 'bn' ? m.altBn : m.altEn,
    })),
    variants: variantRows.map((v) => {
      const prices: VariantPriceEntry[] = priceRows
        .filter((p) => p.variantId === v.id)
        .map((p) => ({
          currencyCode: p.currencyCode,
          amountMinor: p.amountMinor,
          compareAtMinor: p.compareAtMinor,
        }));
      const resolved = resolveVariantPrice(prices, fxMap, currency);
      const inv = invByVariant.get(v.id);
      const availableQuantity =
        prod.type === 'DIGITAL'
          ? null
          : Math.max(0, (inv?.onHand ?? 0) - (inv?.reserved ?? 0));

      return {
        id: v.id,
        sku: v.sku,
        name: v.name,
        attributes: v.attributes,
        isDefault: v.isDefault,
        weightGrams: v.weightGrams,
        digitalFileSizeLabel: v.digitalFileSizeLabel,
        digitalFormat: v.digitalFormat,
        availableQuantity,
        stockStatus: computeStockStatus(
          prod.type,
          inv?.onHand ?? 0,
          inv?.reserved ?? 0,
        ),
        price: resolved.price,
        compareAtPrice: resolved.compareAtPrice,
      };
    }),
    reviews: reviewRows.map((r) => ({
      id: r.id,
      authorName: r.authorName,
      rating: r.rating,
      title: r.title,
      body: r.body,
      verifiedPurchase: r.verifiedPurchase,
      createdAt: r.createdAt.toISOString(),
    })),
    averageRating:
      reviewRows.length > 0
        ? Math.round((ratingSum / reviewRows.length) * 10) / 10
        : null,
  };
}

export async function queryAdminCatalogStats(): Promise<AdminCatalogStats> {
  const db = getDb();
  const [prodTypeCounts, variantCountRow, lowStockRow, catCountRow] =
    await Promise.all([
      db
        .select({
          type: products.type,
          total: count(),
        })
        .from(products)
        .where(eq(products.status, 'ACTIVE'))
        .groupBy(products.type),
      db.select({ total: count() }).from(productVariants),
      db
        .select({
          total: count(),
        })
        .from(inventoryItems)
        .where(sql`(${inventoryItems.onHand} - ${inventoryItems.reserved}) <= 5`),
      db.select({ total: count() }).from(categories),
    ]);

  let physicalProducts = 0;
  let digitalProducts = 0;
  for (const row of prodTypeCounts) {
    if (row.type === 'PHYSICAL') physicalProducts = row.total;
    if (row.type === 'DIGITAL') digitalProducts = row.total;
  }

  return {
    totalProducts: physicalProducts + digitalProducts,
    physicalProducts,
    digitalProducts,
    totalVariants: variantCountRow[0]?.total ?? 0,
    lowStockVariants: lowStockRow[0]?.total ?? 0,
    totalCategories: catCountRow[0]?.total ?? 0,
  };
}
