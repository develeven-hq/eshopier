import crypto from 'node:crypto';
import { ValidationError } from '@/shared';
import {
  buildBkashCreatePayload,
  getBkashBaseUrl,
  getNagadBaseUrl,
  parseFormUrlEncoded,
  verifyHmacSha256Signature,
  verifyStripeWebhookSignature,
  type PaymentProviderId,
  type PaymentSessionRequest,
  type PaymentSessionResult,
  type WebhookVerificationResult,
} from '../../domain/payment-gateway';

export interface PaymentGatewayAdapter {
  readonly provider: PaymentProviderId;
  createSession(req: PaymentSessionRequest): Promise<PaymentSessionResult>;
  verifyWebhook(
    rawBody: string,
    headers: Headers,
  ): Promise<WebhookVerificationResult>;
}

function parseJsonObject(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function sandboxRedirect(
  provider: PaymentProviderId,
  req: PaymentSessionRequest,
): PaymentSessionResult {
  const prefix = req.locale === 'bn' ? '/bn' : '';
  return {
    provider,
    sessionId: `sbx_${provider.toLowerCase()}_${crypto.randomUUID().slice(0, 10)}`,
    status: 'REDIRECT',
    redirectUrl: `${prefix}/checkout/sandbox/${req.orderNumber}?provider=${provider}`,
    mode: 'sandbox',
  };
}

export function isSandboxEnvEnabled(): boolean {
  return (process.env.ESHOP_SANDBOX_PAYMENTS_ENABLED ?? 'true') !== 'false';
}

function isSandboxAllowed(): boolean {
  return isSandboxEnvEnabled();
}

function createHmacWebhookVerifier(
  provider: PaymentProviderId,
  secretEnvName: string,
  headerName: string,
): (rawBody: string, headers: Headers) => Promise<WebhookVerificationResult> {
  return async (rawBody, headers) => {
    const secret = process.env[secretEnvName];
    const sig = headers.get(headerName);
    const payload = parseJsonObject(rawBody);
    const valid = verifyHmacSha256Signature(rawBody, sig, secret);
    const eventId =
      typeof payload.eventId === 'string'
        ? payload.eventId
        : `${provider}_${crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`;
    const orderNumber =
      typeof payload.orderNumber === 'string' ? payload.orderNumber : null;
    const rawOutcome =
      typeof payload.status === 'string' ? payload.status.toUpperCase() : '';
    const outcome =
      rawOutcome === 'PAID' || rawOutcome === 'SUCCESS' || rawOutcome === 'COMPLETED'
        ? 'PAID'
        : rawOutcome === 'FAILED' || rawOutcome === 'CANCELLED'
          ? 'FAILED'
          : 'IGNORED';

    return { valid, eventId, orderNumber, outcome, payload };
  };
}

const stripeAdapter: PaymentGatewayAdapter = {
  provider: 'STRIPE',
  async createSession(req) {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      if (isSandboxAllowed()) return sandboxRedirect('STRIPE', req);
      throw new ValidationError('STRIPE_SECRET_KEY is not configured');
    }

    const prefix = req.locale === 'bn' ? '/bn' : '';
    const body = new URLSearchParams({
      mode: 'payment',
      customer_email: req.customerEmail,
      success_url: `${req.baseUrl}${prefix}/orders/${req.orderNumber}?payment=success`,
      cancel_url: `${req.baseUrl}${prefix}/orders/${req.orderNumber}?payment=cancelled`,
      'metadata[orderNumber]': req.orderNumber,
      'line_items[0][price_data][currency]': req.currencyCode.toLowerCase(),
      'line_items[0][price_data][unit_amount]': String(req.amountMinor),
      'line_items[0][price_data][product_data][name]': `eShopier Order ${req.orderNumber}`,
      'line_items[0][quantity]': '1',
    });

    const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    if (!response.ok) {
      throw new ValidationError('Failed to create Stripe Checkout session');
    }

    const data = (await response.json()) as { id: string; url?: string };
    return {
      provider: 'STRIPE',
      sessionId: data.id,
      status: 'REDIRECT',
      redirectUrl: data.url ?? `${prefix}/orders/${req.orderNumber}`,
      mode: 'live',
    };
  },
  async verifyWebhook(rawBody, headers) {
    const stripeSig = headers.get('stripe-signature');
    if (stripeSig) {
      const secret = process.env.STRIPE_WEBHOOK_SECRET;
      const valid = verifyStripeWebhookSignature(rawBody, stripeSig, secret);
      const payload = parseJsonObject(rawBody);
      const eventId =
        typeof payload.id === 'string'
          ? payload.id
          : `STRIPE_${crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`;
      const eventType = typeof payload.type === 'string' ? payload.type : '';
      const dataObj =
        payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
          ? (payload.data as Record<string, unknown>).object
          : null;
      const obj =
        dataObj && typeof dataObj === 'object' && !Array.isArray(dataObj)
          ? (dataObj as Record<string, unknown>)
          : {};
      const metadata =
        obj.metadata && typeof obj.metadata === 'object' && !Array.isArray(obj.metadata)
          ? (obj.metadata as Record<string, unknown>)
          : {};
      const orderNumber =
        typeof metadata.orderNumber === 'string'
          ? metadata.orderNumber
          : typeof obj.client_reference_id === 'string'
            ? obj.client_reference_id
            : null;
      const outcome =
        eventType === 'checkout.session.completed' ||
        eventType === 'payment_intent.succeeded'
          ? 'PAID'
          : eventType === 'checkout.session.expired' ||
              eventType === 'payment_intent.payment_failed'
            ? 'FAILED'
            : 'IGNORED';

      return { valid, eventId, orderNumber, outcome, payload };
    }

    return createHmacWebhookVerifier(
      'STRIPE',
      'STRIPE_WEBHOOK_SECRET',
      'x-eshopier-signature',
    )(rawBody, headers);
  },
};

const sslCommerzAdapter: PaymentGatewayAdapter = {
  provider: 'SSLCOMMERZ',
  async createSession(req) {
    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;
    if (!storeId || !storePassword) {
      if (isSandboxAllowed()) return sandboxRedirect('SSLCOMMERZ', req);
      throw new ValidationError('SSLCommerz credentials are not configured');
    }

    const prefix = req.locale === 'bn' ? '/bn' : '';
    const isLive = process.env.SSLCOMMERZ_IS_LIVE === 'true';
    const endpoint = isLive
      ? 'https://securepay.sslcommerz.com/gwprocess/v4/api.php'
      : 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php';

    const form = new URLSearchParams({
      store_id: storeId,
      store_passwd: storePassword,
      total_amount: (req.amountMinor / 100).toFixed(2),
      currency: req.currencyCode,
      tran_id: req.orderNumber,
      success_url: `${req.baseUrl}${prefix}/orders/${req.orderNumber}?payment=success`,
      fail_url: `${req.baseUrl}${prefix}/orders/${req.orderNumber}?payment=failed`,
      cancel_url: `${req.baseUrl}${prefix}/orders/${req.orderNumber}?payment=cancelled`,
      ipn_url: `${req.baseUrl}/api/v1/webhooks/payments/SSLCOMMERZ`,
      cus_email: req.customerEmail,
      product_name: `eShopier ${req.orderNumber}`,
      product_category: 'Hybrid Commerce',
      product_profile: 'general',
    });

    const response = await fetch(endpoint, { method: 'POST', body: form });
    if (!response.ok) {
      throw new ValidationError('Failed to initialize SSLCommerz session');
    }
    const data = (await response.json()) as { GatewayPageURL?: string; sessionkey?: string };
    return {
      provider: 'SSLCOMMERZ',
      sessionId: data.sessionkey ?? req.orderNumber,
      status: 'REDIRECT',
      redirectUrl: data.GatewayPageURL ?? `${prefix}/orders/${req.orderNumber}`,
      mode: isLive ? 'live' : 'sandbox',
    };
  },
  async verifyWebhook(rawBody, headers) {
    const contentType = headers.get('content-type') ?? '';
    if (contentType.includes('application/x-www-form-urlencoded')) {
      const form = parseFormUrlEncoded(rawBody);
      const orderNumber = form.tran_id ?? null;
      const valId = form.val_id ?? '';
      const rawStatus = (form.status ?? '').toUpperCase();
      const eventId = valId
        ? `sslc_${valId}`
        : `SSLCOMMERZ_${crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`;

      const storeId = process.env.SSLCOMMERZ_STORE_ID;
      const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;
      const isLive = process.env.SSLCOMMERZ_IS_LIVE === 'true';

      let valid = false;
      let outcome: 'PAID' | 'FAILED' | 'IGNORED' =
        rawStatus === 'VALID' || rawStatus === 'VALIDATED'
          ? 'PAID'
          : rawStatus === 'FAILED' || rawStatus === 'CANCELLED'
            ? 'FAILED'
            : 'IGNORED';

      if (valId && storeId && storePassword) {
        const validatorBase = isLive
          ? 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php'
          : 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php';
        const url = new URL(validatorBase);
        url.searchParams.set('val_id', valId);
        url.searchParams.set('store_id', storeId);
        url.searchParams.set('store_passwd', storePassword);
        url.searchParams.set('format', 'json');
        try {
          const res = await fetch(url.toString(), { method: 'GET' });
          if (res.ok) {
            const check = (await res.json()) as { status?: string; tran_id?: string };
            const checkStatus = (check.status ?? '').toUpperCase();
            if (
              (checkStatus === 'VALID' || checkStatus === 'VALIDATED') &&
              check.tran_id === orderNumber
            ) {
              valid = true;
              outcome = 'PAID';
            } else if (checkStatus === 'FAILED' || checkStatus === 'CANCELLED') {
              valid = check.tran_id === orderNumber;
              outcome = 'FAILED';
            }
          }
        } catch {
          valid = false;
        }
      }

      return { valid, eventId, orderNumber, outcome, payload: form };
    }

    return createHmacWebhookVerifier(
      'SSLCOMMERZ',
      'SSLCOMMERZ_STORE_PASSWORD',
      'x-eshopier-signature',
    )(rawBody, headers);
  },
};

const bkashAdapter: PaymentGatewayAdapter = {
  provider: 'BKASH',
  async createSession(req) {
    const appKey = process.env.BKASH_APP_KEY;
    const appSecret = process.env.BKASH_APP_SECRET;
    const username = process.env.BKASH_USERNAME;
    const password = process.env.BKASH_PASSWORD;
    if (!appKey || !appSecret || !username || !password) {
      if (isSandboxAllowed()) return sandboxRedirect('BKASH', req);
      throw new ValidationError('bKash credentials are not configured');
    }

    const isLive = process.env.BKASH_IS_LIVE === 'true';
    const baseUrl = getBkashBaseUrl(isLive);

    try {
      const tokenRes = await fetch(`${baseUrl}/tokenized/checkout/token/grant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          username,
          password,
        },
        body: JSON.stringify({ app_key: appKey, app_secret: appSecret }),
      });

      if (!tokenRes.ok) {
        throw new ValidationError('Failed to obtain bKash checkout grant token');
      }

      const tokenData = (await tokenRes.json()) as { id_token?: string };
      if (!tokenData.id_token) {
        throw new ValidationError('Missing bKash id_token in grant response');
      }

      const createRes = await fetch(`${baseUrl}/tokenized/checkout/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          authorization: tokenData.id_token,
          'x-app-key': appKey,
        },
        body: JSON.stringify(buildBkashCreatePayload(req)),
      });

      if (!createRes.ok) {
        throw new ValidationError('Failed to initialize bKash payment session');
      }

      const createData = (await createRes.json()) as {
        paymentID?: string;
        bkashURL?: string;
      };
      if (!createData.paymentID || !createData.bkashURL) {
        throw new ValidationError('Incomplete bKash create payment response');
      }

      return {
        provider: 'BKASH',
        sessionId: createData.paymentID,
        status: 'REDIRECT',
        redirectUrl: createData.bkashURL,
        mode: isLive ? 'live' : 'sandbox',
      };
    } catch (error) {
      if (isSandboxAllowed()) {
        return sandboxRedirect('BKASH', req);
      }
      throw error;
    }
  },
  verifyWebhook: createHmacWebhookVerifier(
    'BKASH',
    'BKASH_APP_SECRET',
    'x-eshopier-signature',
  ),
};

const nagadAdapter: PaymentGatewayAdapter = {
  provider: 'NAGAD',
  async createSession(req) {
    const merchantId = process.env.NAGAD_MERCHANT_ID;
    const privateKey = process.env.NAGAD_PRIVATE_KEY;
    const publicKey = process.env.NAGAD_PUBLIC_KEY;
    if (!merchantId || !privateKey || !publicKey) {
      if (isSandboxAllowed()) return sandboxRedirect('NAGAD', req);
      throw new ValidationError('Nagad credentials are not configured');
    }

    const isLive = process.env.NAGAD_IS_LIVE === 'true';
    const baseUrl = getNagadBaseUrl(isLive);
    const datetime = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
    const challenge = crypto.randomBytes(20).toString('hex');

    try {
      const sensitiveData = JSON.stringify({
        merchantId,
        datetime,
        orderId: req.orderNumber,
        challenge,
      });
      const signature = crypto
        .sign('RSA-SHA256', Buffer.from(sensitiveData, 'utf8'), privateKey)
        .toString('base64');

      const initRes = await fetch(
        `${baseUrl}/check-out/initialize/${merchantId}/${req.orderNumber}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-KM-Api-Version': 'v-0.2.0',
            'X-KM-Client-Type': 'PC_WEB',
          },
          body: JSON.stringify({
            dateTime: datetime,
            sensitiveData: Buffer.from(sensitiveData, 'utf8').toString('base64'),
            signature,
          }),
        },
      );

      if (!initRes.ok) {
        throw new ValidationError('Failed to initialize Nagad payment session');
      }

      const initData = (await initRes.json()) as {
        callBackUrl?: string;
        paymentReferenceId?: string;
      };
      if (!initData.callBackUrl) {
        throw new ValidationError('Missing Nagad callback URL in response');
      }

      return {
        provider: 'NAGAD',
        sessionId: initData.paymentReferenceId ?? req.orderNumber,
        status: 'REDIRECT',
        redirectUrl: initData.callBackUrl,
        mode: isLive ? 'live' : 'sandbox',
      };
    } catch (error) {
      if (isSandboxAllowed()) {
        return sandboxRedirect('NAGAD', req);
      }
      throw error;
    }
  },
  verifyWebhook: createHmacWebhookVerifier(
    'NAGAD',
    'NAGAD_PUBLIC_KEY',
    'x-eshopier-signature',
  ),
};

const codAdapter: PaymentGatewayAdapter = {
  provider: 'COD',
  async createSession(req) {
    if (!req.hasPhysicalItems) {
      throw new ValidationError(
        'Cash on Delivery is unavailable for digital-only orders.',
      );
    }
    const prefix = req.locale === 'bn' ? '/bn' : '';
    return {
      provider: 'COD',
      sessionId: `cod_${req.orderNumber}`,
      status: 'COD_CONFIRMED',
      redirectUrl: `${prefix}/orders/${req.orderNumber}`,
      mode: 'live',
    };
  },
  async verifyWebhook(rawBody) {
    return {
      valid: false,
      eventId: 'cod_noop',
      orderNumber: null,
      outcome: 'IGNORED',
      payload: parseJsonObject(rawBody),
    };
  },
};

const sandboxShowcaseAdapter: PaymentGatewayAdapter = {
  provider: 'SANDBOX_SHOWCASE',
  async createSession(req) {
    if (!isSandboxAllowed()) {
      throw new ValidationError('Sandbox showcase payments are disabled.');
    }
    return sandboxRedirect('SANDBOX_SHOWCASE', req);
  },
  async verifyWebhook(rawBody) {
    const payload = parseJsonObject(rawBody);
    return {
      valid: isSandboxAllowed(),
      eventId:
        typeof payload.eventId === 'string'
          ? payload.eventId
          : `sbx_${crypto.randomUUID()}`,
      orderNumber:
        typeof payload.orderNumber === 'string' ? payload.orderNumber : null,
      outcome:
        payload.status === 'PAID'
          ? 'PAID'
          : payload.status === 'FAILED'
            ? 'FAILED'
            : 'IGNORED',
      payload,
    };
  },
};

const ADAPTERS: Readonly<Record<PaymentProviderId, PaymentGatewayAdapter>> = {
  STRIPE: stripeAdapter,
  SSLCOMMERZ: sslCommerzAdapter,
  BKASH: bkashAdapter,
  NAGAD: nagadAdapter,
  COD: codAdapter,
  SANDBOX_SHOWCASE: sandboxShowcaseAdapter,
};

export function getPaymentGatewayAdapter(
  provider: PaymentProviderId,
): PaymentGatewayAdapter {
  return ADAPTERS[provider];
}
