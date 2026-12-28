import type { CurrencyCode } from '@/shared';
import type {
  PaymentProviderId,
  PaymentSessionRequest,
  PaymentSessionResult,
  PaymentTxType,
  WebhookVerificationResult,
} from '../domain/payment-gateway';
import { getPaymentGatewayAdapter } from '../infrastructure/adapters/gateway-adapters';
import {
  insertPaymentTransaction,
  queryOrderPaymentTransactions,
  type PaymentTransactionRecord,
} from '../infrastructure/payment-ledger-repository';

export async function initiatePaymentSession(
  provider: PaymentProviderId,
  request: PaymentSessionRequest,
): Promise<PaymentSessionResult> {
  const adapter = getPaymentGatewayAdapter(provider);
  return adapter.createSession(request);
}

export async function recordPaymentEvent(input: {
  readonly orderId: string;
  readonly provider: PaymentProviderId;
  readonly providerEventId: string;
  readonly type: PaymentTxType;
  readonly amountMinor: number;
  readonly currencyCode: CurrencyCode;
  readonly payload?: Record<string, unknown>;
}): Promise<{ inserted: boolean }> {
  return insertPaymentTransaction(input);
}

export async function verifyProviderWebhook(
  provider: PaymentProviderId,
  rawBody: string,
  headers: Headers,
): Promise<WebhookVerificationResult> {
  const adapter = getPaymentGatewayAdapter(provider);
  return adapter.verifyWebhook(rawBody, headers);
}

export async function listOrderPayments(
  orderId: string,
): Promise<PaymentTransactionRecord[]> {
  return queryOrderPaymentTransactions(orderId);
}
