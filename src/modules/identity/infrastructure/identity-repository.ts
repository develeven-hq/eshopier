import { count, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { user } from '@/db/schema';
import type { UserRole } from '../domain/rbac';

export async function setUserRoleByEmail(
  email: string,
  role: UserRole,
): Promise<void> {
  const db = getDb();
  await db.update(user).set({ role, updatedAt: new Date() }).where(eq(user.email, email));
}

export async function countUsers(): Promise<number> {
  const db = getDb();
  const [row] = await db.select({ total: count() }).from(user);
  return row?.total ?? 0;
}
