import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  EXPERIENCE_MEDIA_CATEGORIES,
  EXPERIENCE_MEDIA_KINDS,
} from '@/lib/experience/types';
import {
  isSafeExperienceMediaUrl,
  slugifyExperienceSlug,
} from '@/lib/experience/workflow';
import {
  createExperienceMediaAsset,
  findDuplicateMediaAsset,
  findMediaAssetUsageMap,
  listExperienceMediaAssets,
  replaceExperienceMediaAssetFile,
} from '@/lib/experience/server';
import {
  ALLOWED_MEDIA_MIME_EXTENSIONS,
  detectUploadedMediaMime,
  validateSafeSvgUpload,
} from '@/lib/experience/brand-system';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 10 * 1024 * 1024;

const optionalSafeMediaUrl = z
  .string()
  .trim()
  .max(600)
  .refine((val) => val === '' || isSafeExperienceMediaUrl(val), {
    message: 'Media URL must be a /relative asset or https:// URL',
  })
  .nullable()
  .optional();

const isoNullableSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || !Number.isNaN(Date.parse(val)), {
    message: 'Invalid ISO timestamp',
  })
  .transform((val) => (val === '' ? null : new Date(val).toISOString()))
  .nullable()
  .optional();

const registerExternalMediaSchema = z.object({
  title: z.string().trim().min(2).max(140),
  altText: z.string().trim().max(240).optional().default(''),
  category: z.enum(EXPERIENCE_MEDIA_CATEGORIES).optional().default('general'),
  publicUrl: z
    .string()
    .trim()
    .min(1)
    .max(600)
    .refine((val) => isSafeExperienceMediaUrl(val), {
      message: 'Media URL must be a /relative asset or https:// URL',
    }),
  mediaKind: z.enum(EXPERIENCE_MEDIA_KINDS).optional().default('image'),
  motionPreset: z.string().trim().max(60).nullable().optional(),
  posterUrl: optionalSafeMediaUrl,
  mobileVideoUrl: optionalSafeMediaUrl,
  webmUrl: optionalSafeMediaUrl,
  durationSec: z.number().min(0).max(600).nullable().optional(),
  scheduledStartAt: isoNullableSchema,
  scheduledEndAt: isoNullableSchema,
  compressionNotes: z.string().trim().max(300).optional().default(''),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).optional().default([]),
  allowDuplicate: z.boolean().optional().default(false),
});

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:media-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const includeArchived =
      request.nextUrl.searchParams.get('includeArchived') === 'true';
    const result = await listExperienceMediaAssets({ includeArchived });
    const usages = await findMediaAssetUsageMap(result.assets).catch(() => ({}));
    return NextResponse.json(
      { ...result, usages },
      {
        headers: { 'Cache-Control': 'private, no-store' },
      }
    );
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:media-write', 25, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    const contentType = request.headers.get('content-type') ?? '';

    if (contentType.includes('application/json')) {
      const raw = await request.json().catch(() => null);
      const parsed = registerExternalMediaSchema.safeParse(raw);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? 'Invalid media registration payload' },
          { status: 400 }
        );
      }

      if (!parsed.data.allowDuplicate) {
        const duplicateAsset = await findDuplicateMediaAsset({
          publicUrl: parsed.data.publicUrl,
        });
        if (duplicateAsset) {
          return NextResponse.json(
            {
              error: `An identical asset ("${duplicateAsset.title}") is already registered in the Asset Library.`,
              code: 'DUPLICATE_ASSET',
              duplicateAsset,
            },
            { status: 409 }
          );
        }
      }

      const asset = await createExperienceMediaAsset(
        {
          title: parsed.data.title,
          altText: parsed.data.altText,
          category: parsed.data.category,
          mediaKind: parsed.data.mediaKind,
          storageBucket: null,
          storagePath: null,
          publicUrl: parsed.data.publicUrl,
          mimeType:
            parsed.data.mediaKind === 'video'
              ? 'video/mp4'
              : parsed.data.mediaKind === 'document'
                ? 'application/pdf'
                : 'image/png',
          sizeBytes: null,
          motionPreset: parsed.data.motionPreset ?? null,
          posterUrl: parsed.data.posterUrl ?? null,
          mobileVideoUrl: parsed.data.mobileVideoUrl ?? null,
          webmUrl: parsed.data.webmUrl ?? null,
          durationSec: parsed.data.durationSec ?? null,
          scheduledStartAt: parsed.data.scheduledStartAt ?? null,
          scheduledEndAt: parsed.data.scheduledEndAt ?? null,
          compressionNotes: parsed.data.compressionNotes ?? '',
          tags: parsed.data.tags,
        },
        auth.userId
      );
      return NextResponse.json({ asset }, { status: 201 });
    }

    const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
    if (!supabase) {
      return NextResponse.json({ error: 'Media storage is unavailable' }, { status: 503 });
    }

    const form = await request.formData();
    const file = form.get('file');
    const rawTitle = String(form.get('title') ?? '').trim();
    const rawAlt = String(form.get('altText') ?? '').trim();
    const rawCategory = String(form.get('category') ?? 'general').trim();
    const rawMotion = String(form.get('motionPreset') ?? '').trim() || null;
    const rawPosterUrl = String(form.get('posterUrl') ?? '').trim() || null;
    const rawMobileVideoUrl = String(form.get('mobileVideoUrl') ?? '').trim() || null;
    const rawWebmUrl = String(form.get('webmUrl') ?? '').trim() || null;
    const rawScheduledStart = String(form.get('scheduledStartAt') ?? '').trim();
    const rawScheduledEnd = String(form.get('scheduledEndAt') ?? '').trim();
    const rawCompressionNotes = String(form.get('compressionNotes') ?? '').trim().slice(0, 300);

    const safePoster = rawPosterUrl && isSafeExperienceMediaUrl(rawPosterUrl) ? rawPosterUrl : null;
    const safeMobileVideo =
      rawMobileVideoUrl && isSafeExperienceMediaUrl(rawMobileVideoUrl) ? rawMobileVideoUrl : null;
    const safeWebm = rawWebmUrl && isSafeExperienceMediaUrl(rawWebmUrl) ? rawWebmUrl : null;
    const scheduledStartAt =
      rawScheduledStart && !Number.isNaN(Date.parse(rawScheduledStart))
        ? new Date(rawScheduledStart).toISOString()
        : null;
    const scheduledEndAt =
      rawScheduledEnd && !Number.isNaN(Date.parse(rawScheduledEnd))
        ? new Date(rawScheduledEnd).toISOString()
        : null;

    const category = (EXPERIENCE_MEDIA_CATEGORIES as readonly string[]).includes(rawCategory)
      ? (rawCategory as (typeof EXPERIENCE_MEDIA_CATEGORIES)[number])
      : 'general';

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Select an image, video, vector, or PDF file to upload' }, { status: 400 });
    }
    if (!ALLOWED_MEDIA_MIME_EXTENSIONS[file.type]) {
      return NextResponse.json(
        { error: 'Supported formats: SVG, PNG, JPEG, WebP, MP4, WebM, PDF' },
        { status: 400 }
      );
    }
    if (file.size < 1 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Asset file size must be between 1 byte and 10 MB' },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const detectedMime = detectUploadedMediaMime(bytes);
    if (detectedMime !== file.type) {
      return NextResponse.json(
        { error: 'Uploaded file signature does not match its declared media type' },
        { status: 400 }
      );
    }

    if (file.type === 'image/svg+xml') {
      const svgCheck = validateSafeSvgUpload(new TextDecoder().decode(bytes));
      if (!svgCheck.valid) {
        return NextResponse.json(
          { error: svgCheck.reason ?? 'Unsafe SVG markup rejected' },
          { status: 400 }
        );
      }
    }

    const replaceAssetIdRaw = String(form.get('replaceAssetId') ?? '').trim();
    const allowDuplicate =
      String(form.get('allowDuplicate') ?? '').toLowerCase() === 'true';
    const rawTags = String(form.get('tags') ?? '');
    const parsedTags = rawTags
      .split(',')
      .map((t) => t.trim().slice(0, 40))
      .filter(Boolean);

    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const hash = Array.from(new Uint8Array(digest))
      .map((val) => val.toString(16).padStart(2, '0'))
      .join('');
    const storagePath = `published/${slugifyExperienceSlug(category) || 'general'}/${hash}.${ALLOWED_MEDIA_MIME_EXTENSIONS[file.type]}`;

    if (!replaceAssetIdRaw && !allowDuplicate) {
      const duplicateAsset = await findDuplicateMediaAsset({
        sha256: hash,
        storagePath,
      });
      if (duplicateAsset) {
        return NextResponse.json(
          {
            error: `Duplicate file detected: "${duplicateAsset.title}" (${duplicateAsset.category}) already uses this exact file.`,
            code: 'DUPLICATE_ASSET',
            duplicateAsset,
          },
          { status: 409 }
        );
      }
    }

    const { error: uploadError } = await supabase.storage
      .from('experience-media')
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError && !/duplicate|already exists/i.test(uploadError.message)) {
      if (/mime|type|allowed/i.test(uploadError.message)) {
        return NextResponse.json(
          {
            error: `Storage bucket rejected ${file.type}. Apply migration 0038_brand_management_extensions.sql to allow SVG & PDF uploads in experience-media.`,
          },
          { status: 400 }
        );
      }
      return NextResponse.json({ error: 'Failed to store uploaded media asset' }, { status: 503 });
    }

    const { data: urlData } = supabase.storage
      .from('experience-media')
      .getPublicUrl(storagePath);

    const title = rawTitle || file.name.replace(/\.[^.]+$/, '').slice(0, 140) || 'Experience Asset';
    const mediaKind =
      file.type === 'application/pdf'
        ? 'document'
        : file.type === 'image/svg+xml'
          ? 'vector'
          : file.type.startsWith('video/')
            ? 'video'
            : 'image';

    const mergedTags = Array.from(new Set([category, mediaKind, ...parsedTags])).slice(0, 15);

    if (replaceAssetIdRaw && z.string().uuid().safeParse(replaceAssetIdRaw).success) {
      const replaced = await replaceExperienceMediaAssetFile(
        replaceAssetIdRaw,
        {
          publicUrl: urlData.publicUrl,
          mimeType: file.type,
          sizeBytes: file.size,
          storageBucket: 'experience-media',
          storagePath,
          mediaKind,
          sha256: hash,
          originalFilename: file.name.slice(0, 180),
        },
        auth.userId
      );
      if (replaced) {
        return NextResponse.json({ asset: replaced }, { status: 200 });
      }
    }

    const asset = await createExperienceMediaAsset(
      {
        title,
        altText: rawAlt || title,
        category,
        mediaKind,
        storageBucket: 'experience-media',
        storagePath,
        publicUrl: urlData.publicUrl,
        mimeType: file.type,
        sizeBytes: file.size,
        motionPreset: rawMotion,
        posterUrl: safePoster,
        mobileVideoUrl: safeMobileVideo,
        webmUrl: safeWebm,
        scheduledStartAt,
        scheduledEndAt,
        compressionNotes:
          rawCompressionNotes ||
          (mediaKind === 'video' && file.size > 6 * 1024 * 1024
            ? 'Consider re-encoding below 6 MB for faster mobile playback.'
            : ''),
        tags: mergedTags,
        metadata: {
          sha256: hash,
          originalFilename: file.name.slice(0, 180),
        },
      },
      auth.userId
    );

    return NextResponse.json({ asset }, { status: 201 });
  } catch (error) {
    return experienceApiError(error);
  }
}
