import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { getHydratedCart } from '@/modules/cart';
import { getSessionFromHeaders } from '@/modules/identity';
import {
  attachCartCookie,
  ensureDatabaseConfigured,
  getRequestPreferences,
  handleApiError,
} from '../_lib/http';

export async function GET() {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const [prefs, reqHeaders] = await Promise.all([
      getRequestPreferences(),
      headers(),
    ]);
    const sessionUser = await getSessionFromHeaders(reqHeaders);
    const cart = await getHydratedCart({
      cartId: prefs.cartId,
      userId: sessionUser?.id ?? null,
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
