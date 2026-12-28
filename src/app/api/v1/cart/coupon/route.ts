import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  applyCouponSchema,
  applyCouponToCart,
  getHydratedCart,
} from '@/modules/cart';
import { getSessionFromHeaders } from '@/modules/identity';
import { validateCouponCode } from '@/modules/pricing';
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
    const raw = (await request.json()) as { code?: string | null };
    const normalizedCode =
      raw.code && raw.code.trim().length > 0 ? raw.code.trim() : null;
    const parsed = applyCouponSchema.parse({ code: normalizedCode });

    const [prefs, reqHeaders] = await Promise.all([
      getRequestPreferences(),
      headers(),
    ]);
    const sessionUser = await getSessionFromHeaders(reqHeaders);
    const currentCart = await getHydratedCart({
      cartId: prefs.cartId,
      userId: sessionUser?.id ?? null,
      locale: prefs.locale,
      currencyCode: prefs.currencyCode,
    });

    if (parsed.code) {
      const check = await validateCouponCode(
        parsed.code,
        currentCart.subtotal.amountMinor,
        prefs.currencyCode,
      );
      if (!check.valid) {
        return NextResponse.json(
          { error: check.reason ?? 'COUPON_INVALID', message: `Coupon rejected: ${check.reason}` },
          { status: 400 },
        );
      }
    }

    const cart = await applyCouponToCart({
      cartId: currentCart.id,
      code: parsed.code,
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
