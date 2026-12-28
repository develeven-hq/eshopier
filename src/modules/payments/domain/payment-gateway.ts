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
