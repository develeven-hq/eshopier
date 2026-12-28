import { ValidationError } from '@/shared';

export function validateCheckoutRules(input: {
  readonly itemCount: number;
  readonly hasPhysical: boolean;
  readonly isDigitalOnly: boolean;
  readonly paymentProvider: string;
  readonly hasShippingAddress: boolean;
  readonly shippingZoneCode?: string | undefined;
}): void {
  if (input.itemCount <= 0) {
    throw new ValidationError('Cart is empty.');
  }
  if (input.isDigitalOnly && input.paymentProvider === 'COD') {
    throw new ValidationError(
      'Cash on Delivery is not available for digital-only orders.',
    );
  }
  if (input.hasPhysical && !input.hasShippingAddress) {
    throw new ValidationError(
      'Shipping address is required for orders containing physical hardware.',
    );
  }
  if (input.hasPhysical && !input.shippingZoneCode) {
    throw new ValidationError(
      'Shipping zone is required for orders containing physical hardware.',
    );
  }
}
