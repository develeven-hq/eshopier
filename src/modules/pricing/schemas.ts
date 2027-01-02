import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '@/shared';

export const couponCodeSchema = z
  .string()
  .trim()
  .min(3)
  .max(32)
  .transform((value) => value.toUpperCase());

export const createCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .transform((value) => value.toUpperCase()),
  type: z.enum(['PERCENTAGE', 'FIXED_MINOR']),
  value: z.number().int().positive(),
  currencyCode: z.enum(SUPPORTED_CURRENCIES).nullable().optional(),
  minSubtotalMinor: z.number().int().min(0).default(0),
  maxUses: z.number().int().positive().nullable().optional(),
  active: z.boolean().default(true),
  expiresAt: z.string().datetime().nullable().optional(),
});

export const updateCouponSchema = z.object({
  active: z.boolean().optional(),
  maxUses: z.number().int().positive().nullable().optional(),
  minSubtotalMinor: z.number().int().min(0).optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export const shippingZoneCodeSchema = z.enum([
  'BD_DHAKA',
  'BD_NATIONWIDE',
  'GLOBAL_EXPRESS',
]);

export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
export type ShippingZoneCode = z.infer<typeof shippingZoneCodeSchema>;
