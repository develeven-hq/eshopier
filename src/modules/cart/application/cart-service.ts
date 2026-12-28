import type { CurrencyCode } from '@/shared';
import type { HydratedCart } from '../domain/cart-rules';
import {
  deleteAllCartItems,
  findOrCreateCart,
  hydrateCart,
  mergeCarts,
  setCartCoupon,
  setCartLineQuantity,
  upsertCartLine,
} from '../infrastructure/cart-repository';
import {
  addCartItemSchema,
  applyCouponSchema,
  updateCartItemSchema,
} from '../schemas';

export async function getHydratedCart(options: {
  readonly cartId?: string | null | undefined;
  readonly userId?: string | null | undefined;
  readonly locale: 'en' | 'bn';
  readonly currencyCode: CurrencyCode;
}): Promise<HydratedCart> {
  const cart = await findOrCreateCart({
    cartId: options.cartId,
    userId: options.userId,
    currencyCode: options.currencyCode,
  });
  return hydrateCart(cart.id, options.locale, options.currencyCode);
}

export async function addItemToCart(options: {
  readonly cartId?: string | null | undefined;
  readonly userId?: string | null | undefined;
  readonly variantId: string;
  readonly quantity: number;
  readonly locale: 'en' | 'bn';
  readonly currencyCode: CurrencyCode;
}): Promise<HydratedCart> {
  const parsed = addCartItemSchema.parse({
    variantId: options.variantId,
    quantity: options.quantity,
  });
  const cart = await findOrCreateCart({
    cartId: options.cartId,
    userId: options.userId,
    currencyCode: options.currencyCode,
  });
  await upsertCartLine(cart.id, parsed.variantId, parsed.quantity);
  return hydrateCart(cart.id, options.locale, options.currencyCode);
}

export async function updateCartItemQty(options: {
  readonly cartId: string;
  readonly variantId: string;
  readonly quantity: number;
  readonly locale: 'en' | 'bn';
  readonly currencyCode: CurrencyCode;
}): Promise<HydratedCart> {
  const parsed = updateCartItemSchema.parse({ quantity: options.quantity });
  await setCartLineQuantity(options.cartId, options.variantId, parsed.quantity);
  return hydrateCart(options.cartId, options.locale, options.currencyCode);
}

export async function removeCartItem(options: {
  readonly cartId: string;
  readonly variantId: string;
  readonly locale: 'en' | 'bn';
  readonly currencyCode: CurrencyCode;
}): Promise<HydratedCart> {
  await setCartLineQuantity(options.cartId, options.variantId, 0);
  return hydrateCart(options.cartId, options.locale, options.currencyCode);
}

export async function applyCouponToCart(options: {
  readonly cartId: string;
  readonly code: string | null;
  readonly locale: 'en' | 'bn';
  readonly currencyCode: CurrencyCode;
}): Promise<HydratedCart> {
  const parsed = applyCouponSchema.parse({
    code: options.code && options.code.trim().length > 0 ? options.code : null,
  });
  await setCartCoupon(options.cartId, parsed.code);
  return hydrateCart(options.cartId, options.locale, options.currencyCode);
}

export async function clearCartById(cartId: string): Promise<void> {
  return deleteAllCartItems(cartId);
}

export async function mergeGuestCartToUser(
  guestCartId: string,
  userId: string,
  currencyCode: CurrencyCode,
): Promise<string> {
  return mergeCarts(guestCartId, userId, currencyCode);
}
