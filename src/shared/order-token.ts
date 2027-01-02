import crypto from 'node:crypto';

export const ORDER_TOKEN_COOKIE_NAME = 'eshopier_order_token';

function resolveOrderTokenSecret(secret?: string): string {
  return (
    secret ??
    process.env.ORDER_ACCESS_SECRET ??
    process.env.BETTER_AUTH_SECRET ??
    'eshopier-dev-order-token-secret'
  );
}

function buildPayload(orderNumber: string, customerEmail: string): string {
  return `${orderNumber.trim().toUpperCase()}:${customerEmail.trim().toLowerCase()}`;
}

export function createOrderAccessToken(
  orderNumber: string,
  customerEmail: string,
  secret?: string,
): string {
  const key = resolveOrderTokenSecret(secret);
  const payload = buildPayload(orderNumber, customerEmail);
  return crypto.createHmac('sha256', key).update(payload, 'utf8').digest('base64url');
}

export function verifyOrderAccessToken(
  orderNumber: string,
  customerEmail: string,
  token: string | null | undefined,
  secret?: string,
): boolean {
  if (!token || typeof token !== 'string') {
    return false;
  }
  const trimmed = token.trim();
  if (!trimmed) {
    return false;
  }

  const expected = createOrderAccessToken(orderNumber, customerEmail, secret);
  const actualBuf = Buffer.from(trimmed, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
