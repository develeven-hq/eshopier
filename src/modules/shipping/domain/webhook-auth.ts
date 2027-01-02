import crypto from 'node:crypto';
import type { CourierProviderId } from '../schemas';

function timingSafeHexEqual(actual: string, expected: string): boolean {
  const actualBuf = Buffer.from(actual.trim(), 'utf8');
  const expectedBuf = Buffer.from(expected.trim(), 'utf8');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function verifyCourierWebhookRequest(
  carrier: CourierProviderId,
  rawBody: string,
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const secret = env[`${carrier}_WEBHOOK_SECRET`] ?? env.COURIER_WEBHOOK_SECRET;

  if (!secret) {
    // Fail-closed in production when no webhook secret is configured.
    return (
      env.NODE_ENV !== 'production' &&
      env.ESHOP_SANDBOX_PAYMENTS_ENABLED !== 'false'
    );
  }

  const signature = headers.get('x-eshopier-signature');
  if (signature) {
    const expectedHmac = crypto
      .createHmac('sha256', secret)
      .update(rawBody, 'utf8')
      .digest('hex');
    if (timingSafeHexEqual(signature, expectedHmac)) {
      return true;
    }
  }

  const authHeader = headers.get('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (timingSafeHexEqual(token, secret)) {
      return true;
    }
  }

  return false;
}
