import { z } from 'zod';

export const entitlementStatusSchema = z.enum([
  'LOCKED',
  'ACTIVE',
  'EXPIRED',
  'REVOKED',
]);

export type EntitlementStatus = z.infer<typeof entitlementStatusSchema>;
