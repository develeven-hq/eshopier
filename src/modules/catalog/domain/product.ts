import type { CurrencyCode, Money } from '@/shared';

export type ProductType = 'PHYSICAL' | 'DIGITAL';
export type StockStatus =
  | 'IN_STOCK'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK'
  | 'INSTANT_DIGITAL';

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

const DEFAULT_RATE_MICROS: Readonly<Record<CurrencyCode, number>> = {
  USD: 1_000_000,
  BDT: 120_000_000,
  EUR: 920_000,
  GBP: 790_000,
};

function convertMinorFromUsd(
  usdMinor: number,
  targetCurrency: CurrencyCode,
  fxRates: Readonly<Partial<Record<CurrencyCode, number>>>,
): number {
  const rateMicros = fxRates[targetCurrency] ?? DEFAULT_RATE_MICROS[targetCurrency];
  // Scale with BigInt to avoid floating-point drift on large amounts.
  const converted =
    (BigInt(usdMinor) * BigInt(rateMicros) + BigInt(500_000)) / BigInt(1_000_000);
  const raw = Number(converted);

  // Clean psychological rounding for BDT minor units (round to nearest 1000 paisa = 10 BDT).
  if (targetCurrency === 'BDT' && raw >= 100_000) {
    return Math.round(raw / 1000) * 1000;
  }
  return raw;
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

  const baseRateMicros =
    fxRates[usdBase.currencyCode] ?? DEFAULT_RATE_MICROS[usdBase.currencyCode];
  const normalizedUsdMinor =
    usdBase.currencyCode === 'USD'
      ? usdBase.amountMinor
      : Number(
          (BigInt(usdBase.amountMinor) * BigInt(1_000_000)) / BigInt(baseRateMicros),
        );

  const convertedAmount = convertMinorFromUsd(
    normalizedUsdMinor,
    targetCurrency,
    fxRates,
  );
  const convertedCompareAt =
    usdBase.compareAtMinor !== null
      ? convertMinorFromUsd(
          usdBase.currencyCode === 'USD'
            ? usdBase.compareAtMinor
            : Number(
                (BigInt(usdBase.compareAtMinor) * BigInt(1_000_000)) /
                  BigInt(baseRateMicros),
              ),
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
