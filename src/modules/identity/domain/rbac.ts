export type UserRole = 'CUSTOMER' | 'STAFF' | 'ADMIN';

export const ROLE_HIERARCHY: Readonly<Record<UserRole, number>> = {
  CUSTOMER: 0,
  STAFF: 1,
  ADMIN: 2,
};

export function hasRole(userRole: UserRole, requiredRole: UserRole): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}

export function canAccessAdmin(userRole: UserRole): boolean {
  return hasRole(userRole, 'STAFF');
}
