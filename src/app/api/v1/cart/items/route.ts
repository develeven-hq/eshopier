import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { addCartItemSchema, addItemToCart } from '@/modules/cart';
import { getSessionFromHeaders } from '@/modules/identity';
import {
  attachCartCookie,
  ensureDatabaseConfigured,
  getRequestPreferences,
  handleApiError,
} from '../../_lib/http';

export async function POST(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const body = addCartItemSchema.parse(await request.json());
    const [prefs, reqHeaders] = await Promise.all([
      getRequestPreferences(),
      headers(),
    ]);
    const sessionUser = await getSessionFromHeaders(reqHeaders);

    const cart = await addItemToCart({
      cartId: prefs.cartId,
      userId: sessionUser?.id ?? null,
      variantId: body.variantId,
      quantity: body.quantity,
      locale: prefs.locale,
      currencyCode: prefs.currencyCode,
    });

    const response = NextResponse.json({ cart }, { status: 201 });
    attachCartCookie(response, cart.id);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
