import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getHydratedCart } from '@/modules/cart';
import { getSessionFromHeaders } from '@/modules/identity';
import { computeQuoteForLines } from '@/modules/pricing';
import { SUPPORTED_CURRENCIES } from '@/shared';
import {
  ensureDatabaseConfigured,
  getRequestPreferences,
  handleApiError,
} from '../../_lib/http';

const quoteRequestSchema = z.object({
  shippingZoneCode: z.string().trim().min(1).max(60).nullable().optional(),
  currencyCode: z.enum(SUPPORTED_CURRENCIES).optional(),
});

export async function POST(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const [prefs, reqHeaders] = await Promise.all([
      getRequestPreferences(),
      headers(),
    ]);
    const rawBody = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = quoteRequestSchema.parse(rawBody);
    const currencyCode = parsed.currencyCode ?? prefs.currencyCode;

    const sessionUser = await getSessionFromHeaders(reqHeaders);
    const cart = await getHydratedCart({
      cartId: prefs.cartId,
      userId: sessionUser?.id ?? null,
      locale: prefs.locale,
      currencyCode,
    });

    const quote = await computeQuoteForLines({
      items: cart.items.map((item) => ({
        unitPriceMinor: item.unitPrice.amountMinor,
        quantity: item.quantity,
        weightGrams: item.weightGrams,
        productType: item.productType,
      })),
      couponCode: cart.couponCode,
      shippingZoneCode: cart.analysis.hasPhysical
        ? (parsed.shippingZoneCode ?? null)
        : null,
      currencyCode,
    });

    return NextResponse.json({
      currencyCode,
      couponCode: quote.totals.discountMinor > 0 ? cart.couponCode : null,
      totals: quote.totals,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
