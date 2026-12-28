import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  getHydratedCart,
  removeCartItem,
  updateCartItemQty,
  updateCartItemSchema,
} from '@/modules/cart';
import { getSessionFromHeaders } from '@/modules/identity';
import {
  attachCartCookie,
  ensureDatabaseConfigured,
  getRequestPreferences,
  handleApiError,
} from '../../../_lib/http';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ variantId: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const { variantId } = await context.params;
    const body = updateCartItemSchema.parse(await request.json());
    const [prefs, reqHeaders] = await Promise.all([
      getRequestPreferences(),
      headers(),
    ]);
    const sessionUser = await getSessionFromHeaders(reqHeaders);
    const activeCart = await getHydratedCart({
      cartId: prefs.cartId,
      userId: sessionUser?.id ?? null,
      locale: prefs.locale,
      currencyCode: prefs.currencyCode,
    });

    const cart = await updateCartItemQty({
      cartId: activeCart.id,
      variantId,
      quantity: body.quantity,
      locale: prefs.locale,
      currencyCode: prefs.currencyCode,
    });

    const response = NextResponse.json({ cart });
    attachCartCookie(response, cart.id);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ variantId: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const { variantId } = await context.params;
    const [prefs, reqHeaders] = await Promise.all([
      getRequestPreferences(),
      headers(),
    ]);
    const sessionUser = await getSessionFromHeaders(reqHeaders);
    const activeCart = await getHydratedCart({
      cartId: prefs.cartId,
      userId: sessionUser?.id ?? null,
      locale: prefs.locale,
      currencyCode: prefs.currencyCode,
    });

    const cart = await removeCartItem({
      cartId: activeCart.id,
      variantId,
      locale: prefs.locale,
      currencyCode: prefs.currencyCode,
    });

    const response = NextResponse.json({ cart });
    attachCartCookie(response, cart.id);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
