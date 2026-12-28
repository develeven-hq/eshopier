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
    async createConsignment() {
      return makeSandboxConsignment('PATHAO', 2);
    },
  },
  REDX: {
    carrier: 'REDX',
    async createConsignment() {
      return makeSandboxConsignment('REDX', 3);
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
