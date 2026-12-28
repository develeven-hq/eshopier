import { z } from 'zod';

export const courierProviderSchema = z.enum([
  'STEADFAST',
  'PATHAO',
  'REDX',
  'GLOBAL_GENERIC',
]);

export const shipmentStatusSchema = z.enum([
  'LABEL_CREATED',
  'PICKUP_REQUESTED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_ATTEMPTED',
  'RETURN_TO_SENDER',
  'RETURNED',
  'CANCELLED',
]);

export const createShipmentSchema = z.object({
  orderId: z.string().min(1),
  fulfillmentGroupId: z.string().min(1),
  carrier: courierProviderSchema,
  location: z.string().trim().max(120).optional(),
});

export const advanceShipmentSchema = z.object({
  shipmentId: z.string().min(1),
  nextStatus: shipmentStatusSchema,
  location: z.string().trim().max(120).optional(),
  description: z.string().trim().min(2).max(240),
});

export const courierWebhookSchema = z.object({
  trackingCode: z.string().trim().min(3),
  status: z.string().trim().min(1),
  location: z.string().trim().max(120).optional(),
  description: z.string().trim().max(240).optional(),
});

export type CourierProviderId = z.infer<typeof courierProviderSchema>;
export type ShipmentStatus = z.infer<typeof shipmentStatusSchema>;
