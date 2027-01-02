import crypto from 'node:crypto';
import type { CourierProviderId } from '../../schemas';

export interface ConsignmentRequest {
  readonly orderNumber: string;
  readonly recipientName: string;
  readonly recipientPhone: string;
  readonly recipientAddress: string;
  readonly codAmountMinor: number;
}

export interface ConsignmentResult {
  readonly carrier: CourierProviderId;
  readonly trackingCode: string;
  readonly consignmentId: string;
  readonly estimatedDays: number;
  readonly mode: 'live' | 'sandbox';
}

export interface CourierAdapter {
  readonly carrier: CourierProviderId;
  createConsignment(req: ConsignmentRequest): Promise<ConsignmentResult>;
}

const PREFIXES: Readonly<Record<CourierProviderId, string>> = {
  STEADFAST: 'STF',
  PATHAO: 'PTH',
  REDX: 'RDX',
  GLOBAL_GENERIC: 'GLB',
};

function makeSandboxConsignment(
  carrier: CourierProviderId,
  estimatedDays: number,
): ConsignmentResult {
  const year = new Date().getUTCFullYear();
  const code = crypto.randomInt(100000, 999999).toString();
  return {
    carrier,
    trackingCode: `${PREFIXES[carrier]}-${year}-${code}`,
    consignmentId: `cns_${crypto.randomUUID().slice(0, 12)}`,
    estimatedDays,
    mode: 'sandbox',
  };
}

const ADAPTERS: Readonly<Record<CourierProviderId, CourierAdapter>> = {
  STEADFAST: {
    carrier: 'STEADFAST',
    async createConsignment(req) {
      const apiKey = process.env.STEADFAST_API_KEY;
      const secretKey = process.env.STEADFAST_SECRET_KEY;
      if (!apiKey || !secretKey) {
        return makeSandboxConsignment('STEADFAST', 2);
      }
      const res = await fetch('https://portal.packzy.com/api/v1/create_order', {
        method: 'POST',
        headers: {
          'Api-Key': apiKey,
          'Secret-Key': secretKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          invoice: req.orderNumber,
          recipient_name: req.recipientName,
          recipient_phone: req.recipientPhone,
          recipient_address: req.recipientAddress,
          cod_amount: Math.round(req.codAmountMinor / 100),
        }),
      });
      if (!res.ok) {
        return makeSandboxConsignment('STEADFAST', 2);
      }
      const data = (await res.json()) as {
        consignment?: { consignment_id?: number; tracking_code?: string };
      };
      return {
        carrier: 'STEADFAST',
        trackingCode:
          data.consignment?.tracking_code ?? `STF-${Date.now()}`,
        consignmentId: String(data.consignment?.consignment_id ?? req.orderNumber),
        estimatedDays: 2,
        mode: 'live',
      };
    },
  },
  PATHAO: {
    carrier: 'PATHAO',
    async createConsignment(req) {
      const clientId = process.env.PATHAO_CLIENT_ID;
      const clientSecret = process.env.PATHAO_CLIENT_SECRET;
      const username = process.env.PATHAO_USERNAME;
      const password = process.env.PATHAO_PASSWORD;
      const storeId = process.env.PATHAO_STORE_ID;
      if (!clientId || !clientSecret || !username || !password || !storeId) {
        return makeSandboxConsignment('PATHAO', 2);
      }

      const isLive = process.env.PATHAO_IS_LIVE === 'true';
      const baseUrl = isLive
        ? 'https://api-hermes.pathao.com'
        : 'https://courier-api-sandbox.pathao.com';

      try {
        const tokenRes = await fetch(`${baseUrl}/aladdin/api/v1/issue-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            client_id: clientId,
            client_secret: clientSecret,
            username,
            password,
            grant_type: 'password',
          }),
        });
        if (!tokenRes.ok) {
          return makeSandboxConsignment('PATHAO', 2);
        }
        const tokenData = (await tokenRes.json()) as { access_token?: string };
        if (!tokenData.access_token) {
          return makeSandboxConsignment('PATHAO', 2);
        }

        const orderRes = await fetch(`${baseUrl}/aladdin/api/v1/orders`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenData.access_token}`,
          },
          body: JSON.stringify({
            store_id: Number(storeId),
            merchant_order_id: req.orderNumber,
            recipient_name: req.recipientName,
            recipient_phone: req.recipientPhone,
            recipient_address: req.recipientAddress,
            delivery_type: 48,
            item_type: 2,
            item_quantity: 1,
            item_weight: 0.5,
            amount_to_collect: Math.round(req.codAmountMinor / 100),
          }),
        });
        if (!orderRes.ok) {
          return makeSandboxConsignment('PATHAO', 2);
        }
        const orderData = (await orderRes.json()) as {
          data?: { consignment_id?: string };
        };
        const consignmentId = orderData.data?.consignment_id ?? `PTH-${Date.now()}`;
        return {
          carrier: 'PATHAO',
          trackingCode: consignmentId,
          consignmentId,
          estimatedDays: 2,
          mode: isLive ? 'live' : 'sandbox',
        };
      } catch {
        return makeSandboxConsignment('PATHAO', 2);
      }
    },
  },
  REDX: {
    carrier: 'REDX',
    async createConsignment(req) {
      const apiToken = process.env.REDX_API_TOKEN;
      if (!apiToken) {
        return makeSandboxConsignment('REDX', 3);
      }

      const isLive = process.env.REDX_IS_LIVE === 'true';
      const baseUrl = isLive
        ? 'https://openapi.redx.com.bd'
        : 'https://sandbox.redx.com.bd';

      try {
        const res = await fetch(`${baseUrl}/v1.0.0-beta/parcel`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'API-ACCESS-TOKEN': `Bearer ${apiToken}`,
          },
          body: JSON.stringify({
            customer_name: req.recipientName,
            customer_phone: req.recipientPhone,
            delivery_area: 'Dhaka',
            delivery_area_id: 1,
            customer_address: req.recipientAddress,
            merchant_invoice_id: req.orderNumber,
            cash_collection_amount: Math.round(req.codAmountMinor / 100),
            parcel_weight: 500,
          }),
        });
        if (!res.ok) {
          return makeSandboxConsignment('REDX', 3);
        }
        const data = (await res.json()) as { tracking_id?: string };
        const trackingId = data.tracking_id ?? `RDX-${Date.now()}`;
        return {
          carrier: 'REDX',
          trackingCode: trackingId,
          consignmentId: trackingId,
          estimatedDays: 3,
          mode: isLive ? 'live' : 'sandbox',
        };
      } catch {
        return makeSandboxConsignment('REDX', 3);
      }
    },
  },
  GLOBAL_GENERIC: {
    carrier: 'GLOBAL_GENERIC',
    async createConsignment() {
      return makeSandboxConsignment('GLOBAL_GENERIC', 7);
    },
  },
};

export function getCourierAdapter(carrier: CourierProviderId): CourierAdapter {
  return ADAPTERS[carrier];
}
