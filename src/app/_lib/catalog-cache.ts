import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache';
import { getFeaturedProducts, listCategories } from '@/modules/catalog';
import type { CurrencyCode } from '@/shared';

export const CATALOG_CACHE_TAG = 'catalog';

export const getCachedFeaturedProducts = unstable_cache(
  async (locale: 'en' | 'bn', currency: CurrencyCode) => {
    return getFeaturedProducts(locale, currency);
  },
  ['catalog-featured-products'],
  { tags: [CATALOG_CACHE_TAG], revalidate: 60 },
);

export const getCachedCategories = unstable_cache(
  async (locale: 'en' | 'bn') => {
    return listCategories(locale);
  },
  ['catalog-categories'],
  { tags: [CATALOG_CACHE_TAG], revalidate: 60 },
);

export function invalidateCatalogCache(): void {
  revalidateTag(CATALOG_CACHE_TAG, 'max');
  revalidatePath('/', 'layout');
}
