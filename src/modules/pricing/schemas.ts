import { z } from 'zod';

export const couponCodeSchema = z
  .string()
  .trim()
  .min(3)
  .max(32)
  .transform((value) => value.toUpperCase());

export const shippingZoneCodeSchema = z.enum([
  'BD_DHAKA',
  'BD_NATIONWIDE',
  'GLOBAL_EXPRESS',
]);

export type ShippingZoneCode = z.infer<typeof shippingZoneCodeSchema>;
