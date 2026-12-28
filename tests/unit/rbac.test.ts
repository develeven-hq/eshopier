import { describe, expect, it } from 'vitest';
import { canAccessAdmin, hasRole } from '@/modules/identity';

describe('identity RBAC hierarchy', () => {
  it('enforces CUSTOMER < STAFF < ADMIN order', () => {
    expect(hasRole('CUSTOMER', 'CUSTOMER')).toBe(true);
    expect(hasRole('CUSTOMER', 'STAFF')).toBe(false);
    expect(hasRole('CUSTOMER', 'ADMIN')).toBe(false);

    expect(hasRole('STAFF', 'CUSTOMER')).toBe(true);
    expect(hasRole('STAFF', 'STAFF')).toBe(true);
    expect(hasRole('STAFF', 'ADMIN')).toBe(false);

    expect(hasRole('ADMIN', 'CUSTOMER')).toBe(true);
    expect(hasRole('ADMIN', 'STAFF')).toBe(true);
    expect(hasRole('ADMIN', 'ADMIN')).toBe(true);
  });

  it('grants admin console access only to STAFF and ADMIN', () => {
    expect(canAccessAdmin('CUSTOMER')).toBe(false);
    expect(canAccessAdmin('STAFF')).toBe(true);
    expect(canAccessAdmin('ADMIN')).toBe(true);
  });
});
