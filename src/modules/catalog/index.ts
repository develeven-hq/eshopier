export {
  getAdminOverviewStats,
  getFeaturedProducts,
  getProductBySlug,
  listCatalogProducts,
  listCategories,
} from './application/catalog-queries';
export {
  computeStockStatus,
  resolveVariantPrice,
  type AdminCatalogStats,
  type CatalogProductCard,
  type CategorySummary,
  type ProductDetail,
  type ProductMediaItem,
  type ProductReviewView,
  type ProductType,
  type ProductVariantDetail,
  type ResolvedPrice,
  type StockStatus,
  type VariantPriceEntry,
} from './domain/product';
export {
  catalogFilterSchema,
  catalogSortSchema,
  catalogTypeFilterSchema,
  type CatalogFilterInput,
  type CatalogSort,
  type CatalogTypeFilter,
} from './schemas';
