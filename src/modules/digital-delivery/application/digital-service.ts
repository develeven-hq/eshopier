import {
  ForbiddenError,
  NotFoundError,
  verifyOrderAccessToken,
} from '@/shared';
import { evaluateDownloadEligibility } from '../domain/entitlement-rules';
import {
  attachGuestEntitlementsToUser,
  findEntitlementForDownload,
  provisionEntitlements,
  queryEntitlementsByOrderId,
  queryEntitlementsByUser,
  recordDownloadAndReadContent,
  revokeEntitlementsByOrder,
  type DigitalEntitlementView,
} from '../infrastructure/digital-repository';

export async function provisionOrderDigitalEntitlements(input: {
  readonly userId: string | null;
  readonly customerEmail: string;
  readonly fulfillmentGroupId: string;
  readonly items: readonly { readonly orderItemId: string; readonly variantId: string }[];
}): Promise<number> {
  return provisionEntitlements(input);
}

export async function listUserDigitalEntitlements(
  userId: string,
): Promise<DigitalEntitlementView[]> {
  return queryEntitlementsByUser(userId);
}

export async function listOrderDigitalEntitlements(
  orderId: string,
): Promise<DigitalEntitlementView[]> {
  return queryEntitlementsByOrderId(orderId);
}

export async function claimGuestEntitlementsForUser(
  userId: string,
  email: string,
): Promise<number> {
  return attachGuestEntitlementsToUser(userId, email);
}

export async function authorizeAndReadDownload(input: {
  readonly entitlementId: string;
  readonly requesterUserId: string | null;
  readonly isAdmin: boolean;
  readonly accessToken?: string | null | undefined;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
}) {
  const row = await findEntitlementForDownload(input.entitlementId);
  if (!row) {
    throw new NotFoundError('Digital entitlement not found');
  }

  const isOwner =
    input.requesterUserId !== null && row.ent.userId === input.requesterUserId;
  const hasValidToken = verifyOrderAccessToken(
    row.orderNumber,
    row.orderCustomerEmail,
    input.accessToken,
  );

  if (!input.isAdmin && !isOwner && !hasValidToken) {
    throw new ForbiddenError('You do not have access to this digital license.');
  }

  const eligibility = evaluateDownloadEligibility({
    status: row.ent.status,
    downloadCount: row.ent.downloadCount,
    maxDownloads: row.ent.maxDownloads,
    expiresAt: row.ent.expiresAt,
  });

  if (!eligibility.allowed) {
    throw new ForbiddenError(`Download unavailable: ${eligibility.reason}`);
  }

  return recordDownloadAndReadContent({
    entitlementId: row.ent.id,
    licenseKey: row.ent.licenseKey,
    fileName: row.asset.fileName,
    blobPathname: row.asset.blobPathname,
    contentType: row.asset.contentType,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });
}

export async function revokeOrderEntitlements(orderId: string): Promise<void> {
  return revokeEntitlementsByOrder(orderId);
}
