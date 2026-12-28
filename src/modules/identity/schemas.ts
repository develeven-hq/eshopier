import { z } from 'zod';

export const userRoleSchema = z.enum(['CUSTOMER', 'STAFF', 'ADMIN']);

export const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

export type UserRoleInput = z.infer<typeof userRoleSchema>;
