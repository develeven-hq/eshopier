import { z } from 'zod';

export const reserveItemSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
});

export type ReserveItemInput = z.infer<typeof reserveItemSchema>;
