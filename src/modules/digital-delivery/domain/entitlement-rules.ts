import crypto from 'node:crypto';
import type { EntitlementStatus } from '../schemas';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomBlock(length = 4): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    const idx = (bytes[i] ?? 0) % ALPHABET.length;
    out += ALPHABET[idx];
  }
  return out;
}

export function generateLicenseKey(): string {
  return `ESH-${randomBlock()}-${randomBlock()}-${randomBlock()}`;
}

export interface EntitlementCheckInput {
  readonly status: EntitlementStatus;
  readonly downloadCount: number;
  readonly maxDownloads: number;
  readonly expiresAt: Date | null;
}

export type DownloadEligibility =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      readonly reason: 'NOT_ACTIVE' | 'LIMIT_REACHED' | 'EXPIRED';
    };

export function evaluateDownloadEligibility(
  entitlement: EntitlementCheckInput,
  now: Date = new Date(),
): DownloadEligibility {
  if (entitlement.status !== 'ACTIVE') {
    return { allowed: false, reason: 'NOT_ACTIVE' };
  }
  if (entitlement.expiresAt && entitlement.expiresAt.getTime() < now.getTime()) {
    return { allowed: false, reason: 'EXPIRED' };
  }
  if (entitlement.downloadCount >= entitlement.maxDownloads) {
    return { allowed: false, reason: 'LIMIT_REACHED' };
  }
  return { allowed: true };
}
