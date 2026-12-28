import type { CurrencyCode } from '@/shared';
import type {
  AdminCatalogStats,
  CatalogProductCard,
  CategorySummary,
  ProductDetail,
} from '../domain/product';
import {
  queryAdminCatalogStats,
  queryCatalogProducts,
  queryCategories,
  queryProductBySlug,
} from '../infrastructure/catalog-repository';
import { catalogFilterSchema, type CatalogFilterInput } from '../schemas';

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
