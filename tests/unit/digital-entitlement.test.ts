import { describe, expect, it } from 'vitest';
import {
  evaluateDownloadEligibility,
  generateLicenseKey,
} from '@/modules/digital-delivery';

describe('digital entitlement rules', () => {
  it('generates formatted unique license keys', () => {
    const key1 = generateLicenseKey();
    const key2 = generateLicenseKey();
    expect(key1).toMatch(/^ESH-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(key1).not.toBe(key2);
  });

  it('evaluates download eligibility for active, expired, limit-reached, and revoked states', () => {
    const future = new Date(Date.now() + 86_400_000);
    const past = new Date(Date.now() - 86_400_000);

    expect(
      evaluateDownloadEligibility({
        status: 'ACTIVE',
        downloadCount: 0,
        maxDownloads: 5,
        expiresAt: future,
      }),
    ).toEqual({ allowed: true });

    expect(
      evaluateDownloadEligibility({
        status: 'ACTIVE',
        downloadCount: 5,
        maxDownloads: 5,
        expiresAt: future,
      }),
    ).toEqual({ allowed: false, reason: 'LIMIT_REACHED' });

    expect(
      evaluateDownloadEligibility({
        status: 'ACTIVE',
        downloadCount: 1,
        maxDownloads: 5,
        expiresAt: past,
      }),
    ).toEqual({ allowed: false, reason: 'EXPIRED' });

    expect(
      evaluateDownloadEligibility({
        status: 'REVOKED',
        downloadCount: 0,
        maxDownloads: 5,
        expiresAt: future,
      }),
    ).toEqual({ allowed: false, reason: 'NOT_ACTIVE' });
  });
});
