import type { CurrencyCode } from '@/shared';
import type {
  AdminCatalogStats,
  AdminProductRow,
  CatalogProductCard,
  CategorySummary,
  PaginatedCatalogResult,
  ProductDetail,
  ProductReviewView,
} from '../domain/product';
import {
  archiveAdminProduct as archiveAdminProductRepo,
  insertAdminProduct,
  insertProductReview,
  patchAdminProduct,
  queryAdminCatalogStats,
  queryAdminProducts,
  queryCatalogProducts,
  queryCatalogProductsPaginated,
  queryCategories,
  queryProductBySlug,
} from '../infrastructure/catalog-repository';
import {
  adminCreateProductSchema,
  adminUpdateProductSchema,
  catalogFilterSchema,
  catalogPaginatedFilterSchema,
  createReviewSchema,
  type AdminCreateProductInput,
  type AdminUpdateProductInput,
  type CatalogFilterInput,
  type CatalogPaginatedFilterInput,
  type CreateReviewInput,
} from '../schemas';

export async function listCategories(
  locale: 'en' | 'bn' = 'en',
): Promise<CategorySummary[]> {
  return queryCategories(locale);
}

export async function listCatalogProducts(
  input: CatalogFilterInput,
): Promise<CatalogProductCard[]> {
  const parsed = catalogFilterSchema.parse(input);
  return queryCatalogProducts({
    locale: parsed.locale,
    currency: parsed.currency,
    category: parsed.category,
    type: parsed.type,
    sort: parsed.sort,
    q: parsed.q,
  });
}

export async function listCatalogProductsPaginated(
  input: CatalogPaginatedFilterInput,
): Promise<PaginatedCatalogResult> {
  const parsed = catalogPaginatedFilterSchema.parse(input);
  return queryCatalogProductsPaginated({
    locale: parsed.locale,
    currency: parsed.currency,
    category: parsed.category,
    type: parsed.type,
    sort: parsed.sort,
    q: parsed.q,
    page: parsed.page,
    pageSize: parsed.pageSize,
  });
}

export async function getFeaturedProducts(
  locale: 'en' | 'bn',
  currency: CurrencyCode,
): Promise<CatalogProductCard[]> {
  return queryCatalogProducts({
    locale,
    currency,
    type: 'ALL',
    sort: 'featured',
    featuredOnly: true,
  });
}

export async function getProductBySlug(
  slug: string,
  locale: 'en' | 'bn',
  currency: CurrencyCode,
): Promise<ProductDetail | null> {
  return queryProductBySlug(slug, locale, currency);
}

export async function getAdminOverviewStats(): Promise<AdminCatalogStats> {
  return queryAdminCatalogStats();
}

export async function listAdminProducts(): Promise<AdminProductRow[]> {
  return queryAdminProducts();
}

export async function createAdminProduct(
  input: AdminCreateProductInput,
): Promise<AdminProductRow> {
  const parsed = adminCreateProductSchema.parse(input);
  return insertAdminProduct(parsed);
}

export async function updateAdminProduct(
  productId: string,
  input: AdminUpdateProductInput,
): Promise<AdminProductRow> {
  const parsed = adminUpdateProductSchema.parse(input);
  return patchAdminProduct(productId, parsed);
}

export async function archiveAdminProduct(productId: string): Promise<void> {
  return archiveAdminProductRepo(productId);
}

export async function submitProductReview(input: {
  readonly productSlug: string;
  readonly userId: string;
  readonly authorName: string;
  readonly review: CreateReviewInput;
}): Promise<ProductReviewView> {
  const parsed = createReviewSchema.parse(input.review);
  return insertProductReview({
    productSlug: input.productSlug,
    userId: input.userId,
    authorName: input.authorName,
    rating: parsed.rating,
    title: parsed.title,
    body: parsed.body,
  });
}
