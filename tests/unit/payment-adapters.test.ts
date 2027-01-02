import { describe, expect, it } from 'vitest';
import {
  buildBkashCreatePayload,
  getBkashBaseUrl,
  getNagadBaseUrl,
  initiatePaymentSession,
} from '@/modules/payments';

describe('Bangladesh payment gateway adapters', () => {
  it('resolves sandbox and live base URLs accurately for bKash and Nagad', () => {
    expect(getBkashBaseUrl(false)).toContain('sandbox');
    expect(getBkashBaseUrl(true)).toBe('https://tokenized.pay.bka.sh/v1.2.0-beta');
    expect(getNagadBaseUrl(false)).toContain('sandbox');
    expect(getNagadBaseUrl(true)).toBe('https://api.mynagad.com/api/dfs');
  });

  it('builds valid bKash tokenized create payload', () => {
    const payload = buildBkashCreatePayload({
      orderId: 'ord_1',
      orderNumber: 'ESH-2027-000111',
      amountMinor: 250050,
      currencyCode: 'BDT',
      customerEmail: 'buyer@example.com',
      hasPhysicalItems: true,
      locale: 'bn',
      baseUrl: 'https://eshopier.vercel.app',
    });

    expect(payload.amount).toBe('2500.50');
    expect(payload.currency).toBe('BDT');
    expect(payload.intent).toBe('sale');
    expect(payload.merchantInvoiceNumber).toBe('ESH-2027-000111');
    expect(payload.callbackURL).toBe(
      'https://eshopier.vercel.app/bn/orders/ESH-2027-000111?payment=callback',
    );
  });

  it('falls back cleanly to sandbox redirect when bKash and Nagad credentials are unset', async () => {
    const req = {
      orderId: 'ord_2',
      orderNumber: 'ESH-2027-000222',
      amountMinor: 10000,
      currencyCode: 'BDT' as const,
      customerEmail: 'guest@example.com',
      hasPhysicalItems: false,
      locale: 'en' as const,
      baseUrl: 'http://localhost:3000',
    };

    const bkashSession = await initiatePaymentSession('BKASH', req);
    expect(bkashSession.mode).toBe('sandbox');
    expect(bkashSession.redirectUrl).toContain('/checkout/sandbox/ESH-2027-000222');

    const nagadSession = await initiatePaymentSession('NAGAD', req);
    expect(nagadSession.mode).toBe('sandbox');
    expect(nagadSession.redirectUrl).toContain('/checkout/sandbox/ESH-2027-000222');
  });
});
