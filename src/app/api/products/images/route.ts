import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { SupabaseClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const maxBytes = 5 * 1024 * 1024;
const mimeExtensions: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const slugSchema = z.string().trim().min(1).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const deleteSchema = z.object({
  path: z.string().trim().regex(/^published\/[a-z0-9-]+\/[a-f0-9]{64}\.(png|jpg|jpeg|webp)$/),
});

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];

function storageClient(): SupabaseClient | null {
  return createSupabaseAdminClient() as unknown as SupabaseClient | null;
}

function matches(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((value, index) => bytes[offset + index] === value);
}

function detectImageMime(bytes: Uint8Array): string | null {
  if (matches(bytes, PNG_SIGNATURE)) return 'image/png';
  if (matches(bytes, JPEG_SIGNATURE)) return 'image/jpeg';
  if (
    bytes.length >= 12 &&
    new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'products:image', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'products.create' });
    if (!auth.ok) return auth.response;

    const supabase = storageClient();
    if (!supabase) return NextResponse.json({ error: 'Image storage is unavailable' }, { status: 503 });

    const form = await request.formData();
    const file = form.get('file');
    const slugResult = slugSchema.safeParse(form.get('slug'));

    if (!(file instanceof File) || !slugResult.success) {
      return NextResponse.json({ error: 'Invalid image upload' }, { status: 400 });
    }
    if (!mimeExtensions[file.type]) {
      return NextResponse.json({ error: 'Unsupported image type' }, { status: 400 });
    }
    if (file.size < 1 || file.size > maxBytes) {
      return NextResponse.json({ error: 'Image must be between 1 byte and 5 MB' }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (detectImageMime(bytes) !== file.type) {
      return NextResponse.json({ error: 'Image contents do not match the declared type' }, { status: 400 });
    }
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const hash = Array.from(new Uint8Array(digest))
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('');
    const path = `published/${slugResult.data}/${hash}.${mimeExtensions[file.type]}`;

    const { error } = await supabase.storage.from('product-images').upload(path, bytes, {
      contentType: file.type,
      upsert: false,
    });

    if (error && !/duplicate|already exists/i.test(error.message)) {
      return NextResponse.json({ error: 'Unable to upload image' }, { status: 503 });
    }

    const { data } = supabase.storage.from('product-images').getPublicUrl(path);
    return NextResponse.json({ image: { path, url: data.publicUrl, deduplicated: Boolean(error) } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Invalid image upload' }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const limited = await rateLimit(request, 'products:image', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'products.delete',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    const parsed = deleteSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid image path' }, { status: 400 });

    const supabase = storageClient();
    if (!supabase) return NextResponse.json({ error: 'Image storage is unavailable' }, { status: 503 });

    const { error } = await supabase.storage.from('product-images').remove([parsed.data.path]);
    if (error) return NextResponse.json({ error: 'Unable to delete image' }, { status: 503 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Invalid image path' }, { status: 400 });
  }
}
