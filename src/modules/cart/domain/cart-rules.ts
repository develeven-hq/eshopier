import type { CurrencyCode, Money } from '@/shared';

export interface HydratedCartLine {
  readonly id: string;
  readonly productId: string;
  readonly productSlug: string;
  readonly productType: 'PHYSICAL' | 'DIGITAL';
  readonly variantId: string;
  readonly sku: string;
  readonly title: string;
  readonly variantName: string;
  readonly imageUrl: string;
  readonly quantity: number;
  readonly weightGrams: number | null;
  readonly availableQuantity: number | null;
  readonly unitPrice: Money;
  readonly lineTotal: Money;
}

export interface HybridCartAnalysis {
  readonly hasPhysical: boolean;
  readonly hasDigital: boolean;
  readonly isDigitalOnly: boolean;
  readonly isMixed: boolean;
  readonly isCodEligible: boolean;
  readonly codNote: 'ELIGIBLE' | 'PHYSICAL_PORTION_ONLY' | 'NOT_ELIGIBLE_DIGITAL_ONLY';
  readonly totalWeightGrams: number;
  readonly itemCount: number;
}

export interface HydratedCart {
  readonly id: string;
  readonly userId: string | null;
  readonly couponCode: string | null;
  readonly currencyCode: CurrencyCode;
  readonly items: readonly HydratedCartLine[];
  readonly subtotal: Money;
  readonly analysis: HybridCartAnalysis;
}

export function analyzeHybridCart(
  items: readonly Pick<HydratedCartLine, 'productType' | 'quantity' | 'weightGrams'>[],
): HybridCartAnalysis {
  let hasPhysical = false;
  let hasDigital = false;
  let totalWeightGrams = 0;
  let itemCount = 0;

  for (const item of items) {
    itemCount += item.quantity;
    if (item.productType === 'PHYSICAL') {
      hasPhysical = true;
      totalWeightGrams += (item.weightGrams ?? 500) * item.quantity;
    } else {
      hasDigital = true;
    }
  }

  const isDigitalOnly = hasDigital && !hasPhysical;
  const isMixed = hasPhysical && hasDigital;
  const isCodEligible = hasPhysical;
  const codNote = isDigitalOnly
    ? 'NOT_ELIGIBLE_DIGITAL_ONLY'
    : isMixed
      ? 'PHYSICAL_PORTION_ONLY'
      : 'ELIGIBLE';

  return {
    hasPhysical,
    hasDigital,
    isDigitalOnly,
    isMixed,
    isCodEligible,
    codNote,
    totalWeightGrams,
    itemCount,
  };
}

export function mergeCartQuantities(
  guestItems: readonly { variantId: string; quantity: number }[],
  userItems: readonly { variantId: string; quantity: number }[],
  maxPerVariant = 20,
): Array<{ variantId: string; quantity: number }> {
  const map = new Map<string, number>();
  for (const item of userItems) {
    map.set(item.variantId, Math.min(maxPerVariant, (map.get(item.variantId) ?? 0) + item.quantity));
  }
  for (const item of guestItems) {
    map.set(item.variantId, Math.min(maxPerVariant, (map.get(item.variantId) ?? 0) + item.quantity));
  }
  return Array.from(map.entries()).map(([variantId, quantity]) => ({
    variantId,
    quantity,
  }));
}
