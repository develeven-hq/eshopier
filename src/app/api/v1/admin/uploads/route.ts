import { put } from '@vercel/blob';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { requireRole } from '@/modules/identity';
import { handleApiError } from '../../_lib/http';

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
  'application/zip',
]);

export async function POST(request: Request) {
  try {
    await requireRole(await headers(), 'STAFF');

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return NextResponse.json(
        {
          error: 'BLOB_NOT_CONFIGURED',
          message: 'BLOB_READ_WRITE_TOKEN is not configured for cloud uploads.',
        },
        { status: 503 },
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Missing file upload field.' },
        { status: 400 },
      );
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'File size must be between 1 byte and 25 MB.' },
        { status: 400 },
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: `Unsupported file type: ${file.type}` },
        { status: 400 },
      );
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
    const accessRaw = formData.get('access');
    const access = accessRaw === 'private' ? 'private' : 'public';
    const blob = await put(`catalog/${Date.now()}-${safeName}`, file, {
      access,
    });

    return NextResponse.json(
      {
        url: blob.url,
        pathname: blob.pathname,
        contentType: blob.contentType,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
