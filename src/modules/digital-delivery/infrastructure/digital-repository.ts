import crypto from 'node:crypto';
import { get as getBlob } from '@vercel/blob';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  digitalAssets,
  digitalDownloadLogs,
  digitalEntitlements,
  orderItems,
  orders,
} from '@/db/schema';
import { generateLicenseKey } from '../domain/entitlement-rules';
import type { EntitlementStatus } from '../schemas';

export interface DigitalEntitlementView {
  readonly id: string;
  readonly orderItemId: string;
  readonly fulfillmentGroupId: string;
  readonly assetId: string;
  readonly fileName: string;
  readonly contentType: string;
  readonly status: EntitlementStatus;
  readonly licenseKey: string;
  readonly downloadCount: number;
  readonly maxDownloads: number;
  readonly expiresAt: string | null;
  readonly createdAt: string;
}

export async function provisionEntitlements(input: {
  readonly userId: string | null;
  readonly customerEmail: string;
  readonly fulfillmentGroupId: string;
  readonly items: readonly { readonly orderItemId: string; readonly variantId: string }[];
}): Promise<number> {
  if (input.items.length === 0) return 0;
  const db = getDb();
  const variantIds = input.items.map((i) => i.variantId);
  const assets = await db
    .select()
    .from(digitalAssets)
    .where(inArray(digitalAssets.variantId, variantIds));

  let created = 0;
  for (const item of input.items) {
    const matched = assets.filter((a) => a.variantId === item.variantId);
    for (const asset of matched) {
      const expiresAt = new Date(Date.now() + asset.expiryDays * 86_400_000);
      const inserted = await db
        .insert(digitalEntitlements)
        .values({
          id: `ent_${crypto.randomUUID()}`,
          userId: input.userId,
          customerEmail: input.customerEmail,
          orderItemId: item.orderItemId,
          fulfillmentGroupId: input.fulfillmentGroupId,
          assetId: asset.id,
          status: 'ACTIVE',
          licenseKey: generateLicenseKey(),
          downloadCount: 0,
          maxDownloads: asset.maxDownloads,
          expiresAt,
        })
        .onConflictDoNothing({
          target: [digitalEntitlements.orderItemId, digitalEntitlements.assetId],
        })
        .returning({ id: digitalEntitlements.id });
      if (inserted.length > 0) created += 1;
    }
  }
  return created;
}

export async function queryEntitlementsByUser(
  userId: string,
): Promise<DigitalEntitlementView[]> {
  const db = getDb();
  const rows = await db
    .select({
      ent: digitalEntitlements,
      asset: digitalAssets,
    })
    .from(digitalEntitlements)
    .innerJoin(digitalAssets, eq(digitalEntitlements.assetId, digitalAssets.id))
    .where(eq(digitalEntitlements.userId, userId))
    .orderBy(desc(digitalEntitlements.createdAt));

  return rows.map(({ ent, asset }) => ({
    id: ent.id,
    orderItemId: ent.orderItemId,
    fulfillmentGroupId: ent.fulfillmentGroupId,
    assetId: asset.id,
    fileName: asset.fileName,
    contentType: asset.contentType,
    status: ent.status,
    licenseKey: ent.licenseKey,
    downloadCount: ent.downloadCount,
    maxDownloads: ent.maxDownloads,
    expiresAt: ent.expiresAt?.toISOString() ?? null,
    createdAt: ent.createdAt.toISOString(),
  }));
}

export async function queryEntitlementsByOrderId(
  orderId: string,
): Promise<DigitalEntitlementView[]> {
  const db = getDb();
  const rows = await db
    .select({
      ent: digitalEntitlements,
      asset: digitalAssets,
    })
    .from(digitalEntitlements)
    .innerJoin(digitalAssets, eq(digitalEntitlements.assetId, digitalAssets.id))
    .innerJoin(orderItems, eq(digitalEntitlements.orderItemId, orderItems.id))
    .where(eq(orderItems.orderId, orderId));

  return rows.map(({ ent, asset }) => ({
    id: ent.id,
    orderItemId: ent.orderItemId,
    fulfillmentGroupId: ent.fulfillmentGroupId,
    assetId: asset.id,
    fileName: asset.fileName,
    contentType: asset.contentType,
    status: ent.status,
    licenseKey: ent.licenseKey,
    downloadCount: ent.downloadCount,
    maxDownloads: ent.maxDownloads,
    expiresAt: ent.expiresAt?.toISOString() ?? null,
    createdAt: ent.createdAt.toISOString(),
  }));
}

export async function findEntitlementForDownload(entitlementId: string) {
  const db = getDb();
  const [row] = await db
    .select({
      ent: digitalEntitlements,
      asset: digitalAssets,
      orderNumber: orders.orderNumber,
      orderCustomerEmail: orders.customerEmail,
    })
    .from(digitalEntitlements)
    .innerJoin(digitalAssets, eq(digitalEntitlements.assetId, digitalAssets.id))
    .innerJoin(orderItems, eq(digitalEntitlements.orderItemId, orderItems.id))
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(eq(digitalEntitlements.id, entitlementId))
    .limit(1);
  return row ?? null;
}

export async function attachGuestEntitlementsToUser(
  userId: string,
  email: string,
): Promise<number> {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  const updated = await db
    .update(digitalEntitlements)
    .set({ userId, updatedAt: new Date() })
    .where(
      and(
        isNull(digitalEntitlements.userId),
        sql`lower(${digitalEntitlements.customerEmail}) = ${normalized}`,
      ),
    )
    .returning({ id: digitalEntitlements.id });
  return updated.length;
}

export async function recordDownloadAndReadContent(input: {
  readonly entitlementId: string;
  readonly licenseKey: string;
  readonly fileName: string;
  readonly blobPathname: string;
  readonly contentType: string;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
}): Promise<{ body: Uint8Array; fileName: string; contentType: string }> {
  const db = getDb();
  await db
    .update(digitalEntitlements)
    .set({
      downloadCount: sql`${digitalEntitlements.downloadCount} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(digitalEntitlements.id, input.entitlementId));

  await db.insert(digitalDownloadLogs).values({
    id: `dl_${crypto.randomUUID()}`,
    entitlementId: input.entitlementId,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const result = await getBlob(input.blobPathname, { access: 'private' });
      if (result && result.statusCode === 200 && result.stream) {
        const arrayBuf = await new Response(result.stream).arrayBuffer();
        return {
          body: new Uint8Array(arrayBuf),
          fileName: input.fileName,
          contentType: input.contentType,
        };
      }
    } catch {
      // Fall back to deterministic showcase manifest below if blob is not uploaded yet.
    }
  }

  const manifest = [
    `eShopier Digital Asset Delivery Manifest`,
    `======================================`,
    `Asset: ${input.fileName}`,
    `License Key: ${input.licenseKey}`,
    `Storage Key: ${input.blobPathname}`,
    `Issued At: ${new Date().toISOString()}`,
    ``,
    `Note: Connect a private Vercel Blob store (BLOB_READ_WRITE_TOKEN)`,
    `to stream the binary archive directly from private cloud storage.`,
  ].join('\n');

  return {
    body: new TextEncoder().encode(manifest),
    fileName: `${input.fileName}.license.txt`,
    contentType: 'text/plain; charset=utf-8',
  };
}

export async function revokeEntitlementsByOrder(orderId: string): Promise<void> {
  const db = getDb();
  const items = await db
    .select({ id: orderItems.id })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  if (items.length === 0) return;

  await db
    .update(digitalEntitlements)
    .set({ status: 'REVOKED', updatedAt: new Date() })
    .where(
      inArray(
        digitalEntitlements.orderItemId,
        items.map((i) => i.id),
      ),
    );
}
