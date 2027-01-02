import crypto from 'node:crypto';
import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  categories,
  categoryTranslations,
  fxRates,
  inventoryItems,
  orderItems,
  orders,
  productMedia,
  products,
  productTranslations,
  productVariants,
  reviews,
  variantPrices,
} from '@/db/schema';
import { ConflictError, NotFoundError, type CurrencyCode } from '@/shared';
import {
  computeStockStatus,
  resolveVariantPrice,
  type AdminCatalogStats,
  type AdminProductRow,
  type CatalogProductCard,
  type CategorySummary,
  type PaginatedCatalogResult,
  type ProductDetail,
  type ProductReviewView,
  type VariantPriceEntry,
} from '../domain/product';
import type {
  AdminCreateProductInput,
  AdminUpdateProductInput,
  CatalogSort,
  CatalogTypeFilter,
} from '../schemas';

const pickTranslation = <T extends { locale: 'en' | 'bn' }>(
  rows: readonly T[],
  preferred: 'en' | 'bn',
): T | undefined => {
  return rows.find((r) => r.locale === preferred) ?? rows.find((r) => r.locale === 'en') ?? rows[0];
};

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

  const conditions = [eq(products.status, 'ACTIVE')];
  if (params.featuredOnly) {
    conditions.push(eq(products.featured, true));
  }
  if (params.type !== 'ALL') {
    conditions.push(eq(products.type, params.type));
  }

  let matchedCategoryRow: typeof categories.$inferSelect | undefined;
  if (params.category) {
    const [foundCat] = await db
      .select()
      .from(categories)
      .where(eq(categories.slug, params.category))
      .limit(1);
    if (!foundCat) {
      return [];
    }
    matchedCategoryRow = foundCat;
    conditions.push(eq(products.categoryId, foundCat.id));
  }

  const matchedProducts = await db
    .select()
    .from(products)
    .where(and(...conditions))
    .orderBy(desc(products.featured), desc(products.createdAt));

  if (matchedProducts.length === 0) {
    return [];
  }

  const matchedProductIds = matchedProducts.map((p) => p.id);
  const matchedCategoryIds = Array.from(
    new Set(matchedProducts.map((p) => p.categoryId)),
  );

  const [
    catRows,
    catTrans,
    prodTrans,
    matchedVariants,
    matchedMedia,
    matchedReviews,
    fxMap,
  ] = await Promise.all([
    matchedCategoryRow
      ? Promise.resolve([matchedCategoryRow])
      : db.select().from(categories).where(inArray(categories.id, matchedCategoryIds)),
    db
      .select()
      .from(categoryTranslations)
      .where(inArray(categoryTranslations.categoryId, matchedCategoryIds)),
    db
      .select()
      .from(productTranslations)
      .where(inArray(productTranslations.productId, matchedProductIds)),
    db
      .select()
      .from(productVariants)
      .where(inArray(productVariants.productId, matchedProductIds))
      .orderBy(desc(productVariants.isDefault), asc(productVariants.createdAt)),
    db
      .select()
      .from(productMedia)
      .where(inArray(productMedia.productId, matchedProductIds))
      .orderBy(asc(productMedia.sortOrder)),
    db
      .select({
        productId: reviews.productId,
        rating: reviews.rating,
      })
      .from(reviews)
      .where(inArray(reviews.productId, matchedProductIds)),
    loadFxRateMap(),
  ]);

  const matchedVariantIds = matchedVariants.map((v) => v.id);
  const [matchedPrices, matchedInventory] =
    matchedVariantIds.length > 0
      ? await Promise.all([
          db
            .select()
            .from(variantPrices)
            .where(inArray(variantPrices.variantId, matchedVariantIds)),
          db
            .select()
            .from(inventoryItems)
            .where(inArray(inventoryItems.variantId, matchedVariantIds)),
        ])
      : [[], []];

  const categoryById = new Map(catRows.map((c) => [c.id, c]));
  const invByVariant = new Map(matchedInventory.map((i) => [i.variantId, i]));

  const pricesByVariant = new Map<string, VariantPriceEntry[]>();
  for (const p of matchedPrices) {
    const list = pricesByVariant.get(p.variantId) ?? [];
    list.push({
      currencyCode: p.currencyCode,
      amountMinor: p.amountMinor,
      compareAtMinor: p.compareAtMinor,
    });
    pricesByVariant.set(p.variantId, list);
  }

  const reviewStats = new Map<string, { sum: number; count: number }>();
  for (const r of matchedReviews) {
    const entry = reviewStats.get(r.productId) ?? { sum: 0, count: 0 };
    entry.sum += r.rating;
    entry.count += 1;
    reviewStats.set(r.productId, entry);
  }

  const searchLower = params.q?.trim().toLowerCase();

  const cards: CatalogProductCard[] = [];
  for (const prod of matchedProducts) {
    const category = categoryById.get(prod.categoryId);
    if (!category) continue;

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

    const variants = matchedVariants.filter((v) => v.productId === prod.id);
    const defaultVariant = variants.find((v) => v.isDefault) ?? variants[0];
    if (!defaultVariant) continue;

    const resolved = resolveVariantPrice(
      pricesByVariant.get(defaultVariant.id) ?? [],
      fxMap,
      params.currency,
    );
    const inv = invByVariant.get(defaultVariant.id);
    const media = matchedMedia.find((m) => m.productId === prod.id);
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
      imageUrl: media?.url ?? '/products/k-75-keyboard.jpg',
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

export async function queryCatalogProductsPaginated(
  params: QueryCatalogParams & { readonly page: number; readonly pageSize: number },
): Promise<PaginatedCatalogResult> {
  const all = await queryCatalogProducts(params);
  const totalItems = all.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / params.pageSize));
  const page = Math.min(Math.max(1, params.page), totalPages);
  const start = (page - 1) * params.pageSize;

  return {
    items: all.slice(start, start + params.pageSize),
    totalItems,
    page,
    pageSize: params.pageSize,
    totalPages,
  };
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

export async function queryAdminProducts(): Promise<AdminProductRow[]> {
  const db = getDb();
  const [prodRows, catRows, catTransRows, prodTransRows, variantRows, priceRows, invRows] =
    await Promise.all([
      db.select().from(products).orderBy(desc(products.createdAt)),
      db.select().from(categories),
      db.select().from(categoryTranslations),
      db.select().from(productTranslations),
      db
        .select()
        .from(productVariants)
        .orderBy(desc(productVariants.isDefault), asc(productVariants.createdAt)),
      db.select().from(variantPrices).where(eq(variantPrices.currencyCode, 'USD')),
      db.select().from(inventoryItems),
    ]);

  const catById = new Map(catRows.map((c) => [c.id, c]));
  const invByVariant = new Map(invRows.map((i) => [i.variantId, i]));
  const usdPriceByVariant = new Map(priceRows.map((p) => [p.variantId, p.amountMinor]));

  const rows: AdminProductRow[] = [];
  for (const prod of prodRows) {
    const defaultVariant =
      variantRows.find((v) => v.productId === prod.id && v.isDefault) ??
      variantRows.find((v) => v.productId === prod.id);
    if (!defaultVariant) continue;

    const category = catById.get(prod.categoryId);
    const catName =
      catTransRows.find((t) => t.categoryId === prod.categoryId && t.locale === 'en')?.name ??
      category?.slug ??
      prod.categoryId;
    const enTrans = prodTransRows.find(
      (t) => t.productId === prod.id && t.locale === 'en',
    );
    const bnTrans = prodTransRows.find(
      (t) => t.productId === prod.id && t.locale === 'bn',
    );
    const inv = invByVariant.get(defaultVariant.id);

    rows.push({
      id: prod.id,
      slug: prod.slug,
      type: prod.type,
      status: prod.status,
      featured: prod.featured,
      brand: prod.brand,
      badgeLabel: prod.badgeLabel,
      categoryId: prod.categoryId,
      categoryName: catName,
      titleEn: enTrans?.title ?? prod.slug,
      titleBn: bnTrans?.title ?? enTrans?.title ?? prod.slug,
      defaultVariantId: defaultVariant.id,
      defaultSku: defaultVariant.sku,
      priceUsdMinor: usdPriceByVariant.get(defaultVariant.id) ?? 0,
      onHand: inv?.onHand ?? 0,
      reserved: inv?.reserved ?? 0,
      createdAt: prod.createdAt.toISOString(),
    });
  }
  return rows;
}

export async function insertAdminProduct(
  input: AdminCreateProductInput,
): Promise<AdminProductRow> {
  const db = getDb();

  const [existingSlug, existingSku, categoryRows] = await Promise.all([
    db.select({ id: products.id }).from(products).where(eq(products.slug, input.slug)).limit(1),
    db
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(eq(productVariants.sku, input.variant.sku))
      .limit(1),
    db.select({ id: categories.id }).from(categories).where(eq(categories.id, input.categoryId)).limit(1),
  ]);

  if (existingSlug.length > 0) {
    throw new ConflictError(`Product slug "${input.slug}" already exists.`);
  }
  if (existingSku.length > 0) {
    throw new ConflictError(`Variant SKU "${input.variant.sku}" already exists.`);
  }
  if (categoryRows.length === 0) {
    throw new NotFoundError(`Category "${input.categoryId}" not found.`);
  }

  const productId = `prod_${crypto.randomUUID()}`;
  const variantId = `var_${crypto.randomUUID()}`;

  await db.transaction(async (tx) => {
    await tx.insert(products).values({
      id: productId,
      slug: input.slug,
      categoryId: input.categoryId,
      type: input.type,
      status: input.status,
      featured: input.featured,
      brand: input.brand,
      badgeLabel: input.badgeLabel ?? null,
      specs: input.specs,
    });

    await tx.insert(productTranslations).values([
      {
        productId,
        locale: 'en',
        title: input.en.title,
        subtitle: input.en.subtitle,
        description: input.en.description,
        seoTitle: input.en.seoTitle ?? `${input.en.title} — eShopier`,
        seoDescription: input.en.seoDescription ?? input.en.subtitle,
        tags: input.en.tags ?? [],
      },
      {
        productId,
        locale: 'bn',
        title: input.bn.title,
        subtitle: input.bn.subtitle,
        description: input.bn.description,
        seoTitle: input.bn.seoTitle ?? `${input.bn.title} — eShopier`,
        seoDescription: input.bn.seoDescription ?? input.bn.subtitle,
        tags: input.bn.tags ?? [],
      },
    ]);

    await tx.insert(productVariants).values({
      id: variantId,
      productId,
      sku: input.variant.sku,
      name: input.variant.name,
      attributes: {},
      isDefault: true,
      weightGrams: input.type === 'PHYSICAL' ? (input.variant.weightGrams ?? 500) : null,
      digitalFormat: input.type === 'DIGITAL' ? (input.variant.digitalFormat ?? null) : null,
      digitalFileSizeLabel:
        input.type === 'DIGITAL' ? (input.variant.digitalFileSizeLabel ?? null) : null,
    });

    await tx.insert(variantPrices).values({
      id: `vp_${crypto.randomUUID()}`,
      variantId,
      currencyCode: 'USD',
      amountMinor: input.variant.priceUsdMinor,
      compareAtMinor: input.variant.compareAtUsdMinor ?? null,
    });

    await tx.insert(productMedia).values({
      id: `pm_${crypto.randomUUID()}`,
      productId,
      url: input.imageUrl,
      altEn: input.en.title,
      altBn: input.bn.title,
      sortOrder: 0,
    });

    if (input.type === 'PHYSICAL') {
      await tx.insert(inventoryItems).values({
        variantId,
        onHand: input.variant.initialStock,
        reserved: 0,
      });
    }
  });

  const all = await queryAdminProducts();
  const created = all.find((r) => r.id === productId);
  if (!created) {
    throw new Error('Failed to load newly created product');
  }
  return created;
}

export async function patchAdminProduct(
  productId: string,
  patch: AdminUpdateProductInput,
): Promise<AdminProductRow> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);
  if (!existing) {
    throw new NotFoundError(`Product "${productId}" not found.`);
  }

  await db.transaction(async (tx) => {
    const productUpdates: {
      status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
      featured?: boolean;
      badgeLabel?: string | null;
      updatedAt: Date;
    } = { updatedAt: new Date() };

    if (patch.status !== undefined) productUpdates.status = patch.status;
    if (patch.featured !== undefined) productUpdates.featured = patch.featured;
    if (patch.badgeLabel !== undefined) productUpdates.badgeLabel = patch.badgeLabel;

    await tx.update(products).set(productUpdates).where(eq(products.id, productId));

    const targetVariantId = patch.variantId;
    if (targetVariantId) {
      if (patch.priceUsdMinor !== undefined) {
        const existingPrice = await tx
          .select({ id: variantPrices.id })
          .from(variantPrices)
          .where(
            and(
              eq(variantPrices.variantId, targetVariantId),
              eq(variantPrices.currencyCode, 'USD'),
            ),
          )
          .limit(1);

        if (existingPrice[0]) {
          await tx
            .update(variantPrices)
            .set({ amountMinor: patch.priceUsdMinor })
            .where(eq(variantPrices.id, existingPrice[0].id));
        } else {
          await tx.insert(variantPrices).values({
            id: `vp_${crypto.randomUUID()}`,
            variantId: targetVariantId,
            currencyCode: 'USD',
            amountMinor: patch.priceUsdMinor,
            compareAtMinor: null,
          });
        }
      }

      if (patch.onHand !== undefined && existing.type === 'PHYSICAL') {
        await tx
          .insert(inventoryItems)
          .values({
            variantId: targetVariantId,
            onHand: patch.onHand,
            reserved: 0,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: inventoryItems.variantId,
            set: { onHand: patch.onHand, updatedAt: new Date() },
          });
      }
    }
  });

  const all = await queryAdminProducts();
  const updated = all.find((r) => r.id === productId);
  if (!updated) {
    throw new NotFoundError(`Product "${productId}" not found.`);
  }
  return updated;
}

export async function archiveAdminProduct(productId: string): Promise<void> {
  const db = getDb();
  const [updated] = await db
    .update(products)
    .set({ status: 'ARCHIVED', updatedAt: new Date() })
    .where(eq(products.id, productId))
    .returning({ id: products.id });
  if (!updated) {
    throw new NotFoundError(`Product "${productId}" not found.`);
  }
}

export async function insertProductReview(input: {
  readonly productSlug: string;
  readonly userId: string;
  readonly authorName: string;
  readonly rating: number;
  readonly title: string;
  readonly body: string;
}): Promise<ProductReviewView> {
  const db = getDb();
  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.slug, input.productSlug), eq(products.status, 'ACTIVE')))
    .limit(1);

  if (!product) {
    throw new NotFoundError(`Product "${input.productSlug}" not found.`);
  }

  const existing = await db
    .select({ id: reviews.id })
    .from(reviews)
    .where(and(eq(reviews.productId, product.id), eq(reviews.userId, input.userId)))
    .limit(1);
  if (existing.length > 0) {
    throw new ConflictError('You have already submitted a review for this product.');
  }

  const purchaseRows = await db
    .select({ id: orders.id })
    .from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(
      and(
        eq(orders.userId, input.userId),
        eq(orderItems.productId, product.id),
        inArray(orders.status, ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED']),
      ),
    )
    .limit(1);

  const [created] = await db
    .insert(reviews)
    .values({
      id: `rev_${crypto.randomUUID()}`,
      productId: product.id,
      userId: input.userId,
      authorName: input.authorName,
      rating: input.rating,
      title: input.title,
      body: input.body,
      verifiedPurchase: purchaseRows.length > 0,
    })
    .returning();

  if (!created) {
    throw new Error('Failed to create review');
  }

  return {
    id: created.id,
    authorName: created.authorName,
    rating: created.rating,
    title: created.title,
    body: created.body,
    verifiedPurchase: created.verifiedPurchase,
    createdAt: created.createdAt.toISOString(),
  };
}
