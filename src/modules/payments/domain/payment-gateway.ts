import crypto from 'node:crypto';
import type { CurrencyCode } from '@/shared';

export type PaymentProviderId =
  | 'STRIPE'
  | 'SSLCOMMERZ'
  | 'BKASH'
  | 'NAGAD'
  | 'COD'
  | 'SANDBOX_SHOWCASE';

export type PaymentTxType =
  | 'INITIATED'
  | 'AUTHORIZED'
  | 'CAPTURED'
  | 'FAILED'
  | 'REFUNDED'
  | 'WEBHOOK_RECEIVED';

export interface PaymentSessionRequest {
  readonly orderId: string;
  readonly orderNumber: string;
  readonly amountMinor: number;
  readonly currencyCode: CurrencyCode;
  readonly customerEmail: string;
  readonly hasPhysicalItems: boolean;
  readonly locale: 'en' | 'bn';
  readonly baseUrl: string;
}

export interface PaymentSessionResult {
  readonly provider: PaymentProviderId;
  readonly sessionId: string;
  readonly status: 'REDIRECT' | 'COD_CONFIRMED';
  readonly redirectUrl: string;
  readonly mode: 'live' | 'sandbox';
}

export interface WebhookVerificationResult {
  readonly valid: boolean;
  readonly eventId: string;
  readonly orderNumber: string | null;
  readonly outcome: 'PAID' | 'FAILED' | 'IGNORED';
  readonly payload: Record<string, unknown>;
}

export function verifyHmacSha256Signature(
  rawBody: string,
  signatureHex: string | null,
  secret: string | undefined,
): boolean {
  if (!secret || !signatureHex) {
    return false;
  }
  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex');

  const actualBuf = Buffer.from(signatureHex.trim(), 'utf8');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function verifyStripeWebhookSignature(
  rawBody: string,
  stripeSignatureHeader: string | null,
  secret: string | undefined,
  nowSeconds: number = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300,
): boolean {
  if (!secret || !stripeSignatureHeader) {
    return false;
  }

  let timestamp: number | null = null;
  const v1Signatures: string[] = [];

  for (const part of stripeSignatureHeader.split(',')) {
    const [rawKey, ...rest] = part.split('=');
    const key = rawKey?.trim();
    const value = rest.join('=').trim();
    if (!key || !value) continue;
    if (key === 't') {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        timestamp = parsed;
      }
    } else if (key === 'v1') {
      v1Signatures.push(value);
    }
  }

  if (timestamp === null || v1Signatures.length === 0) {
    return false;
  }

  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    return false;
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(signedPayload, 'utf8')
    .digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');

  return v1Signatures.some((sig) => {
    const actualBuf = Buffer.from(sig, 'utf8');
    return (
      actualBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(actualBuf, expectedBuf)
    );
  });
}

export function parseFormUrlEncoded(raw: string): Record<string, string> {
  const params = new URLSearchParams(raw);
  const out: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    out[key] = value;
  }
  return out;
}

export function getBkashBaseUrl(isLive: boolean): string {
  return isLive
    ? 'https://tokenized.pay.bka.sh/v1.2.0-beta'
    : 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';
}

export function getNagadBaseUrl(isLive: boolean): string {
  return isLive
    ? 'https://api.mynagad.com/api/dfs'
    : 'http://sandbox.mynagad.com:10080/remote-payment-gateway-1.0/api/dfs';
}

export function buildBkashCreatePayload(req: PaymentSessionRequest): {
  mode: '0011';
  payerReference: string;
  callbackURL: string;
  amount: string;
  currency: 'BDT';
  intent: 'sale';
  merchantInvoiceNumber: string;
} {
  const prefix = req.locale === 'bn' ? '/bn' : '';
  return {
    mode: '0011',
    payerReference: req.customerEmail,
    callbackURL: `${req.baseUrl}${prefix}/orders/${req.orderNumber}?payment=callback`,
    amount: (req.amountMinor / 100).toFixed(2),
    currency: 'BDT',
    intent: 'sale',
    merchantInvoiceNumber: req.orderNumber,
  };
}
