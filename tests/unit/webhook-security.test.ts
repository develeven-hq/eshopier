import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  verifyProviderWebhook,
  verifyStripeWebhookSignature,
} from '@/modules/payments';
import { verifyCourierWebhookRequest } from '@/modules/shipping';

function signStripe(payload: string, secret: string, timestamp: number): string {
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${payload}`, 'utf8')
    .digest('hex');
  return `t=${timestamp},v1=${sig}`;
}

describe('webhook security verification', () => {
  it('verifies valid Stripe signatures and rejects tampered or expired payloads', () => {
    const secret = 'whsec_test_123';
    const body = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
    const now = 1_700_000_000;
    const validHeader = signStripe(body, secret, now);

    expect(verifyStripeWebhookSignature(body, validHeader, secret, now)).toBe(true);
    expect(verifyStripeWebhookSignature(body, validHeader, secret, now + 301)).toBe(false);
    expect(verifyStripeWebhookSignature(`${body} `, validHeader, secret, now)).toBe(false);
    expect(verifyStripeWebhookSignature(body, validHeader, undefined, now)).toBe(false);
  });

  it('parses real Stripe checkout.session.completed events', async () => {
    const secret = 'whsec_stripe_live_test';
    const prev = process.env.STRIPE_WEBHOOK_SECRET;
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    try {
      const payload = JSON.stringify({
        id: 'evt_test_001',
        type: 'checkout.session.completed',
        data: {
          object: {
            metadata: { orderNumber: 'ESH-2027-000999' },
          },
        },
      });
      const now = Math.floor(Date.now() / 1000);
      const headers = new Headers({
        'stripe-signature': signStripe(payload, secret, now),
      });

      const result = await verifyProviderWebhook('STRIPE', payload, headers);
      expect(result.valid).toBe(true);
      expect(result.eventId).toBe('evt_test_001');
      expect(result.orderNumber).toBe('ESH-2027-000999');
      expect(result.outcome).toBe('PAID');
    } finally {
      if (prev === undefined) {
        delete process.env.STRIPE_WEBHOOK_SECRET;
      } else {
        process.env.STRIPE_WEBHOOK_SECRET = prev;
      }
    }
  });

  it('verifies courier webhooks via HMAC or Bearer token and fails closed in production', () => {
    const secret = 'courier_secret_xyz';
    const body = JSON.stringify({ trackingCode: 'STF-2027-123456', status: 'delivered' });
    const hmac = crypto.createHmac('sha256', secret).update(body, 'utf8').digest('hex');

    const prodEnv = { NODE_ENV: 'production', COURIER_WEBHOOK_SECRET: secret } as NodeJS.ProcessEnv;
    expect(
      verifyCourierWebhookRequest(
        'STEADFAST',
        body,
        new Headers({ 'x-eshopier-signature': hmac }),
        prodEnv,
      ),
    ).toBe(true);
    expect(
      verifyCourierWebhookRequest(
        'STEADFAST',
        body,
        new Headers({ authorization: `Bearer ${secret}` }),
        prodEnv,
      ),
    ).toBe(true);
    expect(
      verifyCourierWebhookRequest(
        'STEADFAST',
        body,
        new Headers({ 'x-eshopier-signature': 'bad_sig' }),
        prodEnv,
      ),
    ).toBe(false);

    const prodNoSecret = { NODE_ENV: 'production' } as NodeJS.ProcessEnv;
    expect(verifyCourierWebhookRequest('STEADFAST', body, new Headers(), prodNoSecret)).toBe(false);
  });
});
