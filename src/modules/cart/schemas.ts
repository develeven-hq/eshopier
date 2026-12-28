import { z } from 'zod';

export const couponCodeSchema = z
  .string()
  .trim()
  .min(3)
  .max(32)
  .transform((value) => value.toUpperCase());

export const addCartItemSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(20).default(1),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(20),
});

export const applyCouponSchema = z.object({
  code: couponCodeSchema.nullable(),
});
