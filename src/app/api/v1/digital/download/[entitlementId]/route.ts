import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { authorizeAndReadDownload } from '@/modules/digital-delivery';
import { canAccessAdmin, requireSession } from '@/modules/identity';
import { ensureDatabaseConfigured, handleApiError } from '../../../_lib/http';

export async function GET(
  _request: Request,
  context: { params: Promise<{ entitlementId: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const { entitlementId } = await context.params;
    const reqHeaders = await headers();
    const sessionUser = await requireSession(reqHeaders);

    const file = await authorizeAndReadDownload({
      entitlementId,
      requesterUserId: sessionUser.id,
      isAdmin: canAccessAdmin(sessionUser.role),
      ipAddress: reqHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
      userAgent: reqHeaders.get('user-agent'),
    });

    return new NextResponse(Buffer.from(file.body), {
      status: 200,
      headers: {
        'Content-Type': file.contentType,
        'Content-Disposition': `attachment; filename="${file.fileName.replace(/"/g, '')}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
