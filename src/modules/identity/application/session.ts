import { ForbiddenError, UnauthorizedError, type CurrencyCode } from '@/shared';
import { hasRole, type UserRole } from '../domain/rbac';
import { getAuth } from '../infrastructure/auth-instance';
import { countUsers, setUserRoleByEmail } from '../infrastructure/identity-repository';
import { userRoleSchema } from '../schemas';

export interface SessionUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: UserRole;
  readonly preferredLocale: 'en' | 'bn';
  readonly preferredCurrency: CurrencyCode;
}

export async function getSessionFromHeaders(
  headers: Headers,
): Promise<SessionUser | null> {
  const auth = getAuth();
  const result = await auth.api.getSession({ headers });
  if (!result?.user) {
    return null;
  }

  const rawUser = result.user as {
    id: string;
    name: string;
    email: string;
    role?: unknown;
    preferredLocale?: unknown;
    preferredCurrency?: unknown;
  };

  const parsedRole = userRoleSchema.safeParse(rawUser.role);
  const role: UserRole = parsedRole.success ? parsedRole.data : 'CUSTOMER';
  const preferredLocale = rawUser.preferredLocale === 'bn' ? 'bn' : 'en';
  const preferredCurrency =
    rawUser.preferredCurrency === 'BDT' ||
    rawUser.preferredCurrency === 'EUR' ||
    rawUser.preferredCurrency === 'GBP'
      ? rawUser.preferredCurrency
      : 'USD';

  return {
    id: rawUser.id,
    name: rawUser.name,
    email: rawUser.email,
    role,
    preferredLocale,
    preferredCurrency,
  };
}

export async function requireSession(headers: Headers): Promise<SessionUser> {
  const sessionUser = await getSessionFromHeaders(headers);
  if (!sessionUser) {
    throw new UnauthorizedError();
  }
  return sessionUser;
}

export async function requireRole(
  headers: Headers,
  minimumRole: UserRole,
): Promise<SessionUser> {
  const sessionUser = await requireSession(headers);
  if (!hasRole(sessionUser.role, minimumRole)) {
    throw new ForbiddenError(
      `Role ${minimumRole} or higher is required to access this resource.`,
    );
  }
  return sessionUser;
}

export function getAuthHandler() {
  return getAuth();
}

export async function assignUserRoleByEmail(
  email: string,
  role: UserRole,
): Promise<void> {
  return setUserRoleByEmail(email, role);
}

export async function getTotalUserCount(): Promise<number> {
  return countUsers();
}
