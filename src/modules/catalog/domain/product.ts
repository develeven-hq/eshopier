import { convertMinorCurrency, type CurrencyCode, type Money } from '@/shared';

export type ProductType = 'PHYSICAL' | 'DIGITAL';
export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
export type StockStatus =
  | 'IN_STOCK'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK'
  | 'INSTANT_DIGITAL';

export interface AdminProductRow {
  readonly id: string;
  readonly slug: string;
  readonly type: ProductType;
  readonly status: ProductStatus;
  readonly featured: boolean;
  readonly brand: string;
  readonly badgeLabel: string | null;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly titleEn: string;
  readonly titleBn: string;
  readonly defaultVariantId: string;
  readonly defaultSku: string;
  readonly priceUsdMinor: number;
  readonly onHand: number;
  readonly reserved: number;
  readonly createdAt: string;
}

export interface VariantPriceEntry {
  readonly currencyCode: CurrencyCode;
  readonly amountMinor: number;
  readonly compareAtMinor: number | null;
}

export interface ResolvedPrice {
  readonly price: Money;
  readonly compareAtPrice: Money | null;
  readonly source: 'explicit' | 'fx_converted';
}

export interface CategorySummary {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly productCount: number;
}

export interface CatalogProductCard {
  readonly id: string;
  readonly slug: string;
  readonly type: ProductType;
  readonly featured: boolean;
  readonly brand: string;
  readonly badgeLabel: string | null;
  readonly categorySlug: string;
  readonly categoryName: string;
  readonly title: string;
  readonly subtitle: string;
  readonly imageUrl: string;
  readonly imageAlt: string;
  readonly defaultVariantId: string;
  readonly defaultSku: string;
  readonly variantCount: number;
  readonly price: Money;
  readonly compareAtPrice: Money | null;
  readonly stockStatus: StockStatus;
  readonly averageRating: number | null;
  readonly reviewCount: number;
}

export interface ProductVariantDetail {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly isDefault: boolean;
  readonly weightGrams: number | null;
  readonly digitalFileSizeLabel: string | null;
  readonly digitalFormat: string | null;
  readonly availableQuantity: number | null;
  readonly stockStatus: StockStatus;
  readonly price: Money;
  readonly compareAtPrice: Money | null;
}

export interface ProductMediaItem {
  readonly id: string;
  readonly url: string;
  readonly alt: string;
}

export interface ProductReviewView {
  readonly id: string;
  readonly authorName: string;
  readonly rating: number;
  readonly title: string;
  readonly body: string;
  readonly verifiedPurchase: boolean;
  readonly createdAt: string;
}

export interface ProductDetail {
  readonly id: string;
  readonly slug: string;
  readonly type: ProductType;
  readonly featured: boolean;
  readonly brand: string;
  readonly badgeLabel: string | null;
  readonly categorySlug: string;
  readonly categoryName: string;
  readonly title: string;
  readonly subtitle: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly specs: Readonly<Record<string, string>>;
  readonly media: readonly ProductMediaItem[];
  readonly variants: readonly ProductVariantDetail[];
  readonly reviews: readonly ProductReviewView[];
  readonly averageRating: number | null;
}

export interface AdminCatalogStats {
  readonly totalProducts: number;
  readonly physicalProducts: number;
  readonly digitalProducts: number;
  readonly totalVariants: number;
  readonly lowStockVariants: number;
  readonly totalCategories: number;
}

export interface PaginatedCatalogResult {
  readonly items: readonly CatalogProductCard[];
  readonly totalItems: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
}

export function resolveVariantPrice(
  prices: readonly VariantPriceEntry[],
  fxRates: Readonly<Partial<Record<CurrencyCode, number>>>,
  targetCurrency: CurrencyCode,
): ResolvedPrice {
  const explicit = prices.find((p) => p.currencyCode === targetCurrency);
  if (explicit) {
    return {
      price: { amountMinor: explicit.amountMinor, currency: targetCurrency },
      compareAtPrice:
        explicit.compareAtMinor !== null
          ? { amountMinor: explicit.compareAtMinor, currency: targetCurrency }
          : null,
      source: 'explicit',
    };
  }

  const usdBase =
    prices.find((p) => p.currencyCode === 'USD') ?? prices[0];
  if (!usdBase) {
    return {
      price: { amountMinor: 0, currency: targetCurrency },
      compareAtPrice: null,
      source: 'fx_converted',
    };
  }

  const convertedAmount = convertMinorCurrency(
    usdBase.amountMinor,
    usdBase.currencyCode,
    targetCurrency,
    fxRates,
  );
  const convertedCompareAt =
    usdBase.compareAtMinor !== null
      ? convertMinorCurrency(
          usdBase.compareAtMinor,
          usdBase.currencyCode,
          targetCurrency,
          fxRates,
        )
      : null;

  return {
    price: { amountMinor: convertedAmount, currency: targetCurrency },
    compareAtPrice:
      convertedCompareAt !== null
        ? { amountMinor: convertedCompareAt, currency: targetCurrency }
        : null,
    source: 'fx_converted',
  };
}

export function computeStockStatus(
  productType: ProductType,
  onHand: number,
  reserved: number,
): StockStatus {
  if (productType === 'DIGITAL') {
    return 'INSTANT_DIGITAL';
  }
  const available = Math.max(0, onHand - reserved);
  if (available <= 0) {
    return 'OUT_OF_STOCK';
  }
  if (available <= 5) {
    return 'LOW_STOCK';
  }
  return 'IN_STOCK';
}
