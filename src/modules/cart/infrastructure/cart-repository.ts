import crypto from 'node:crypto';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  cartItems,
  carts,
  fxRates,
  inventoryItems,
  productMedia,
  products,
  productTranslations,
  productVariants,
  variantPrices,
} from '@/db/schema';
import { NotFoundError, type CurrencyCode } from '@/shared';
import {
  analyzeHybridCart,
  mergeCartQuantities,
  type HydratedCart,
  type HydratedCartLine,
} from '../domain/cart-rules';

const DEFAULT_RATE_MICROS: Readonly<Record<CurrencyCode, number>> = {
  USD: 1_000_000,
  BDT: 120_000_000,
  EUR: 920_000,
  GBP: 790_000,
};

function resolveMinorPrice(
  rows: readonly { currencyCode: CurrencyCode; amountMinor: number }[],
  fxMap: Partial<Record<CurrencyCode, number>>,
  currency: CurrencyCode,
): number {
  const explicit = rows.find((r) => r.currencyCode === currency);
  if (explicit) return explicit.amountMinor;
  const usd = rows.find((r) => r.currencyCode === 'USD') ?? rows[0];
  if (!usd) return 0;
  if (usd.currencyCode === currency) return usd.amountMinor;
  const baseMicros = fxMap[usd.currencyCode] ?? DEFAULT_RATE_MICROS[usd.currencyCode];
  const targetMicros = fxMap[currency] ?? DEFAULT_RATE_MICROS[currency];
  const normalizedUsd = (BigInt(usd.amountMinor) * BigInt(1_000_000)) / BigInt(baseMicros);
  const converted = Number((normalizedUsd * BigInt(targetMicros) + BigInt(500_000)) / BigInt(1_000_000));
  if (currency === 'BDT' && converted >= 100_000) {
    return Math.round(converted / 1000) * 1000;
  }
  return converted;
}

export async function findOrCreateCart(options: {
  cartId?: string | null | undefined;
  userId?: string | null | undefined;
  currencyCode: CurrencyCode;
}): Promise<{ id: string; userId: string | null; couponCode: string | null }> {
  const db = getDb();

  if (options.userId) {
    const [existingByUser] = await db
      .select()
      .from(carts)
      .where(eq(carts.userId, options.userId))
      .limit(1);
    if (existingByUser) {
      if (options.cartId && options.cartId !== existingByUser.id) {
        const [guestCart] = await db
          .select()
          .from(carts)
          .where(eq(carts.id, options.cartId))
          .limit(1);
        if (guestCart && guestCart.userId === null) {
          await mergeCarts(guestCart.id, options.userId, options.currencyCode);
        }
      }
      return {
        id: existingByUser.id,
        userId: existingByUser.userId,
        couponCode: existingByUser.couponCode,
      };
    }
  }

  if (options.cartId) {
    const [existingById] = await db
      .select()
      .from(carts)
      .where(eq(carts.id, options.cartId))
      .limit(1);
    if (existingById) {
      if (options.userId && !existingById.userId) {
        await db
          .update(carts)
          .set({ userId: options.userId, updatedAt: new Date() })
          .where(eq(carts.id, existingById.id));
        return {
          id: existingById.id,
          userId: options.userId,
          couponCode: existingById.couponCode,
        };
      }
      return {
        id: existingById.id,
        userId: existingById.userId,
        couponCode: existingById.couponCode,
      };
    }
  }

  const newId = `cart_${crypto.randomUUID()}`;
  await db.insert(carts).values({
    id: newId,
    userId: options.userId ?? null,
    currencyCode: options.currencyCode,
  });
  return { id: newId, userId: options.userId ?? null, couponCode: null };
}

export async function hydrateCart(
  cartId: string,
  locale: 'en' | 'bn',
  currencyCode: CurrencyCode,
): Promise<HydratedCart> {
  const db = getDb();
  const [cartRow] = await db
    .select()
    .from(carts)
    .where(eq(carts.id, cartId))
    .limit(1);

  if (!cartRow) {
    return {
      id: cartId,
      userId: null,
      couponCode: null,
      currencyCode,
      items: [],
      subtotal: { amountMinor: 0, currency: currencyCode },
      analysis: analyzeHybridCart([]),
    };
  }

  const rawItems = await db
    .select()
    .from(cartItems)
    .where(eq(cartItems.cartId, cartId))
    .orderBy(asc(cartItems.addedAt));

  if (rawItems.length === 0) {
    return {
      id: cartRow.id,
      userId: cartRow.userId,
      couponCode: cartRow.couponCode,
      currencyCode,
      items: [],
      subtotal: { amountMinor: 0, currency: currencyCode },
      analysis: analyzeHybridCart([]),
    };
  }

  const variantIds = rawItems.map((i) => i.variantId);
  const [variantRows, priceRows, invRows, fxRows] = await Promise.all([
    db.select().from(productVariants).where(inArray(productVariants.id, variantIds)),
    db.select().from(variantPrices).where(inArray(variantPrices.variantId, variantIds)),
    db.select().from(inventoryItems).where(inArray(inventoryItems.variantId, variantIds)),
    db.select().from(fxRates),
  ]);

  const productIds = Array.from(new Set(variantRows.map((v) => v.productId)));
  const [prodRows, transRows, mediaRows] = await Promise.all([
    db.select().from(products).where(inArray(products.id, productIds)),
    db.select().from(productTranslations).where(inArray(productTranslations.productId, productIds)),
    db
      .select()
      .from(productMedia)
      .where(inArray(productMedia.productId, productIds))
      .orderBy(asc(productMedia.sortOrder)),
  ]);

  const fxMap: Partial<Record<CurrencyCode, number>> = {};
  for (const fx of fxRows) fxMap[fx.currencyCode] = fx.rateMicros;

  const variantMap = new Map(variantRows.map((v) => [v.id, v]));
  const productMap = new Map(prodRows.map((p) => [p.id, p]));
  const invMap = new Map(invRows.map((i) => [i.variantId, i]));

  const lines: HydratedCartLine[] = [];
  let subtotalMinor = 0;

  for (const item of rawItems) {
    const variant = variantMap.get(item.variantId);
    if (!variant) continue;
    const prod = productMap.get(variant.productId);
    if (!prod) continue;

    const trans =
      transRows.find((t) => t.productId === prod.id && t.locale === locale) ??
      transRows.find((t) => t.productId === prod.id && t.locale === 'en');
    const media = mediaRows.find((m) => m.productId === prod.id);
    const unitMinor = resolveMinorPrice(
      priceRows.filter((p) => p.variantId === variant.id),
      fxMap,
      currencyCode,
    );
    const lineMinor = unitMinor * item.quantity;
    subtotalMinor += lineMinor;

    const inv = invMap.get(variant.id);
    const availableQuantity =
      prod.type === 'DIGITAL'
        ? null
        : Math.max(0, (inv?.onHand ?? 0) - (inv?.reserved ?? 0));

    lines.push({
      id: item.id,
      productId: prod.id,
      productSlug: prod.slug,
      productType: prod.type,
      variantId: variant.id,
      sku: variant.sku,
      title: trans?.title ?? prod.slug,
      variantName: variant.name,
      imageUrl: media?.url ?? '/products/k-75-keyboard.svg',
      quantity: item.quantity,
      weightGrams: variant.weightGrams,
      availableQuantity,
      unitPrice: { amountMinor: unitMinor, currency: currencyCode },
      lineTotal: { amountMinor: lineMinor, currency: currencyCode },
    });
  }

  return {
    id: cartRow.id,
    userId: cartRow.userId,
    couponCode: cartRow.couponCode,
    currencyCode,
    items: lines,
    subtotal: { amountMinor: subtotalMinor, currency: currencyCode },
    analysis: analyzeHybridCart(lines),
  };
}

export async function upsertCartLine(
  cartId: string,
  variantId: string,
  quantityToAdd: number,
): Promise<void> {
  const db = getDb();
  const [variant] = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(eq(productVariants.id, variantId))
    .limit(1);
  if (!variant) {
    throw new NotFoundError(`Variant ${variantId} not found`);
  }

  const [existing] = await db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)))
    .limit(1);

  if (existing) {
    const nextQty = Math.min(20, existing.quantity + quantityToAdd);
    await db
      .update(cartItems)
      .set({ quantity: nextQty })
      .where(eq(cartItems.id, existing.id));
  } else {
    await db.insert(cartItems).values({
      id: `ci_${crypto.randomUUID()}`,
      cartId,
      variantId,
      quantity: Math.min(20, quantityToAdd),
    });
  }

  await db
    .update(carts)
    .set({ updatedAt: new Date() })
    .where(eq(carts.id, cartId));
}

export async function setCartLineQuantity(
  cartId: string,
  variantId: string,
  quantity: number,
): Promise<void> {
  const db = getDb();
  if (quantity <= 0) {
    await db
      .delete(cartItems)
      .where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)));
  } else {
    await db
      .update(cartItems)
      .set({ quantity: Math.min(20, quantity) })
      .where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)));
  }
  await db
    .update(carts)
    .set({ updatedAt: new Date() })
    .where(eq(carts.id, cartId));
}

export async function setCartCoupon(
  cartId: string,
  couponCode: string | null,
): Promise<void> {
  const db = getDb();
  await db
    .update(carts)
    .set({ couponCode, updatedAt: new Date() })
    .where(eq(carts.id, cartId));
}

export async function deleteAllCartItems(cartId: string): Promise<void> {
  const db = getDb();
  await db.delete(cartItems).where(eq(cartItems.cartId, cartId));
  await db
    .update(carts)
    .set({ couponCode: null, updatedAt: new Date() })
    .where(eq(carts.id, cartId));
}

export async function mergeCarts(
  guestCartId: string,
  userId: string,
  currencyCode: CurrencyCode,
): Promise<string> {
  const db = getDb();
  const userCart = await findOrCreateCart({ userId, currencyCode });
  if (userCart.id === guestCartId) return userCart.id;

  const [guestItems, userItems] = await Promise.all([
    db.select().from(cartItems).where(eq(cartItems.cartId, guestCartId)),
    db.select().from(cartItems).where(eq(cartItems.cartId, userCart.id)),
  ]);

  if (guestItems.length === 0) return userCart.id;

  const merged = mergeCartQuantities(guestItems, userItems);
  await db.delete(cartItems).where(eq(cartItems.cartId, userCart.id));
  for (const item of merged) {
    await db.insert(cartItems).values({
      id: `ci_${crypto.randomUUID()}`,
      cartId: userCart.id,
      variantId: item.variantId,
      quantity: item.quantity,
    });
  }
  await db.delete(carts).where(eq(carts.id, guestCartId));
  return userCart.id;
}
