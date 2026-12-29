import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { z } from 'zod';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { dispatchSocialPostPublish, listSocialAccountsOperational } from './social-integrations';
import {
  canTransitionSocialPostStatus,
  validateSocialPostForPlatforms,
} from './social-capabilities';
import { sanitizeExperienceHref, slugifyExperienceSlug } from './workflow';
import type {
  experienceSocialPostCreateSchema,
  experienceSocialPostPatchSchema,
} from './schemas';
import {
  SOCIAL_PLATFORMS,
  SOCIAL_POST_FORMATS,
  type ExperienceSocialPostRecord,
  type ExperienceSocialPublishAttemptRecord,
  type SocialPlatform,
  type SocialPostFormat,
  type SocialPostWorkflowAction,
  type SocialPostWorkflowStatus,
} from './types';
import { ExperienceError } from './server';
import type { AiSocialCalendarSlot } from './ai-social-assistant';

function asStr(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNullableStr(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function asRec(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function mapAttempt(row: Record<string, unknown>): ExperienceSocialPublishAttemptRecord {
  return {
    id: asStr(row.id),
    postId: asStr(row.post_id),
    platform: asStr(row.platform, 'instagram') as SocialPlatform,
    attemptNumber: Number(row.attempt_number ?? 1),
    status: asStr(row.status, 'failed') as ExperienceSocialPublishAttemptRecord['status'],
    externalPostId: asNullableStr(row.external_post_id),
    externalPostUrl: asNullableStr(row.external_post_url),
    errorCode: asNullableStr(row.error_code),
    errorMessage: asNullableStr(row.error_message),
    httpStatus: typeof row.http_status === 'number' ? row.http_status : null,
    triggeredBy: asNullableStr(row.triggered_by),
    attemptedAt: asStr(row.attempted_at, new Date().toISOString()),
    completedAt: asNullableStr(row.completed_at),
  };
}

function mapSocialPost(
  row: Record<string, unknown>,
  attempts: ExperienceSocialPublishAttemptRecord[] = []
): ExperienceSocialPostRecord {
  const platforms = Array.isArray(row.target_platforms)
    ? row.target_platforms
        .map(String)
        .filter((p): p is SocialPlatform => (SOCIAL_PLATFORMS as readonly string[]).includes(p))
    : (['instagram'] as SocialPlatform[]);

  const formatRaw = asStr(row.content_format, 'image_post');
  const contentFormat = (SOCIAL_POST_FORMATS as readonly string[]).includes(formatRaw)
    ? (formatRaw as SocialPostFormat)
    : 'image_post';

  return {
    id: asStr(row.id),
    slug: asStr(row.slug),
    title: asStr(row.title),
    contentFormat,
    caption: asStr(row.caption),
    videoTitle: asStr(row.video_title),
    videoDescription: asStr(row.video_description),
    hashtags: Array.isArray(row.hashtags) ? row.hashtags.map(String) : [],
    ctaLabel: asStr(row.cta_label),
    ctaUrl: sanitizeExperienceHref(row.cta_url, '/menu'),
    targetPlatforms: platforms.length > 0 ? platforms : ['instagram'],
    mediaAssetId: asNullableStr(row.media_asset_id),
    mediaUrls: Array.isArray(row.media_urls) ? row.media_urls.map(String) : [],
    coverImageUrl: asNullableStr(row.cover_image_url),
    mediaKind: asStr(row.media_kind, 'image') as ExperienceSocialPostRecord['mediaKind'],
    campaignId: asNullableStr(row.campaign_id),
    productSlug: asNullableStr(row.product_slug),
    brandTemplateSlug: asNullableStr(row.brand_template_slug),
    platformOverrides: asRec(row.platform_overrides) as ExperienceSocialPostRecord['platformOverrides'],
    aiSuggestionsUsed: Boolean(row.ai_suggestions_used),
    status: asStr(row.status, 'draft') as SocialPostWorkflowStatus,
    scheduledAt: asNullableStr(row.scheduled_at),
    timezone: asStr(row.timezone, 'Africa/Accra'),
    approvedBy: asNullableStr(row.approved_by),
    approvedAt: asNullableStr(row.approved_at),
    publishedAt: asNullableStr(row.published_at),
    failedAt: asNullableStr(row.failed_at),
    failureReason: asNullableStr(row.failure_reason),
    retryCount: Number(row.retry_count ?? 0),
    currentVersion: Number(row.current_version ?? 1),
    createdBy: asNullableStr(row.created_by),
    updatedBy: asNullableStr(row.updated_by),
    createdAt: asStr(row.created_at),
    updatedAt: asStr(row.updated_at),
    latestAttempts: attempts,
  };
}

async function recordSocialVersionAndAudit(
  supabase: SupabaseClient,
  params: {
    postId: string;
    versionNumber: number;
    status: SocialPostWorkflowStatus;
    snapshot: Record<string, unknown>;
    changeSummary: string;
    actorId: string;
    action: string;
    fromStatus?: string | null;
    details?: Record<string, unknown>;
  }
) {
  await Promise.all([
    supabase.from('experience_versions').insert({
      entity_type: 'social_post',
      entity_id: params.postId,
      version_number: params.versionNumber,
      workflow_status: params.status,
      snapshot: params.snapshot,
      change_summary: params.changeSummary,
      created_by: params.actorId,
    }),
    supabase.from('experience_audit_log').insert({
      actor_id: params.actorId,
      entity_type: 'social_post',
      entity_id: params.postId,
      action: params.action,
      from_status: params.fromStatus ?? null,
      to_status: params.status,
      details: params.details ?? {},
    }),
  ]);
}

export async function listSocialPostsOperational(): Promise<{
  posts: ExperienceSocialPostRecord[];
  schemaReady: boolean;
}> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) return { posts: [], schemaReady: false };

  const { data: postRows, error } = await supabase
    .from('experience_social_posts')
    .select('*')
    .order('scheduled_at', { ascending: true, nullsFirst: false })
    .order('updated_at', { ascending: false })
    .limit(150);

  if (error) {
    return { posts: [], schemaReady: false };
  }

  const ids = ((postRows ?? []) as Array<Record<string, unknown>>).map((r) => String(r.id));
  const attemptsByPost = new Map<string, ExperienceSocialPublishAttemptRecord[]>();

  if (ids.length > 0) {
    const { data: attemptRows } = await supabase
      .from('experience_social_publish_attempts')
      .select('*')
      .in('post_id', ids)
      .order('attempted_at', { ascending: false })
      .limit(300);

    for (const row of (attemptRows ?? []) as Array<Record<string, unknown>>) {
      const mapped = mapAttempt(row);
      const list = attemptsByPost.get(mapped.postId) ?? [];
      list.push(mapped);
      attemptsByPost.set(mapped.postId, list);
    }
  }

  return {
    posts: ((postRows ?? []) as Array<Record<string, unknown>>).map((row) =>
      mapSocialPost(row, attemptsByPost.get(String(row.id)) ?? [])
    ),
    schemaReady: true,
  };
}

export async function getSocialPostById(id: string): Promise<ExperienceSocialPostRecord | null> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) return null;

  const { data: row } = await supabase
    .from('experience_social_posts')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (!row) return null;

  const { data: attempts } = await supabase
    .from('experience_social_publish_attempts')
    .select('*')
    .eq('post_id', id)
    .order('attempted_at', { ascending: false })
    .limit(30);

  return mapSocialPost(
    row as Record<string, unknown>,
    ((attempts ?? []) as Array<Record<string, unknown>>).map(mapAttempt)
  );
}

export async function createSocialPost(
  input: z.infer<typeof experienceSocialPostCreateSchema>,
  actorId: string
): Promise<ExperienceSocialPostRecord> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) throw new ExperienceError('Database service unavailable', 503);

  const { data, error } = await supabase
    .from('experience_social_posts')
    .insert({
      slug: input.slug,
      title: input.title,
      content_format: input.contentFormat,
      caption: input.caption,
      video_title: input.videoTitle,
      video_description: input.videoDescription,
      hashtags: input.hashtags,
      cta_label: input.ctaLabel,
      cta_url: input.ctaUrl,
      target_platforms: input.targetPlatforms,
      media_asset_id: input.mediaAssetId ?? null,
      media_urls: input.mediaUrls,
      cover_image_url: input.coverImageUrl ?? null,
      media_kind: input.mediaKind,
      campaign_id: input.campaignId ?? null,
      product_slug: input.productSlug ?? null,
      brand_template_slug: input.brandTemplateSlug ?? null,
      platform_overrides: input.platformOverrides,
      ai_suggestions_used: input.aiSuggestionsUsed,
      scheduled_at: input.scheduledAt ?? null,
      timezone: input.timezone,
      status: 'draft',
      current_version: 1,
      created_by: actorId,
      updated_by: actorId,
    })
    .select('*')
    .single();

  if (error || !data) {
    if (String((error as { code?: unknown })?.code ?? '') === '23505') {
      throw new ExperienceError('A social post with this slug already exists.', 409, 'DUPLICATE_SLUG');
    }
    throw new ExperienceError('Failed to create social post draft', 500);
  }

  const mapped = mapSocialPost(data as Record<string, unknown>);
  await recordSocialVersionAndAudit(supabase, {
    postId: mapped.id,
    versionNumber: 1,
    status: 'draft',
    snapshot: mapped as unknown as Record<string, unknown>,
    changeSummary: 'Created social content draft',
    actorId,
    action: 'create',
    details: { slug: mapped.slug, format: mapped.contentFormat },
  });

  return mapped;
}

export async function updateSocialPost(
  id: string,
  input: z.infer<typeof experienceSocialPostPatchSchema>,
  actorId: string
): Promise<ExperienceSocialPostRecord | null> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) throw new ExperienceError('Database service unavailable', 503);

  const existing = await getSocialPostById(id);
  if (!existing) return null;

  const nextVersion = existing.currentVersion + 1;
  const updates: Record<string, unknown> = {
    current_version: nextVersion,
    updated_by: actorId,
  };

  if (input.title !== undefined) updates.title = input.title;
  if (input.contentFormat !== undefined) updates.content_format = input.contentFormat;
  if (input.caption !== undefined) updates.caption = input.caption;
  if (input.videoTitle !== undefined) updates.video_title = input.videoTitle;
  if (input.videoDescription !== undefined) updates.video_description = input.videoDescription;
  if (input.hashtags !== undefined) updates.hashtags = input.hashtags;
  if (input.ctaLabel !== undefined) updates.cta_label = input.ctaLabel;
  if (input.ctaUrl !== undefined) updates.cta_url = input.ctaUrl;
  if (input.targetPlatforms !== undefined) updates.target_platforms = input.targetPlatforms;
  if (input.mediaAssetId !== undefined) updates.media_asset_id = input.mediaAssetId;
  if (input.mediaUrls !== undefined) updates.media_urls = input.mediaUrls;
  if (input.coverImageUrl !== undefined) updates.cover_image_url = input.coverImageUrl;
  if (input.mediaKind !== undefined) updates.media_kind = input.mediaKind;
  if (input.campaignId !== undefined) updates.campaign_id = input.campaignId;
  if (input.productSlug !== undefined) updates.product_slug = input.productSlug;
  if (input.brandTemplateSlug !== undefined) updates.brand_template_slug = input.brandTemplateSlug;
  if (input.platformOverrides !== undefined) updates.platform_overrides = input.platformOverrides;
  if (input.aiSuggestionsUsed !== undefined) updates.ai_suggestions_used = input.aiSuggestionsUsed;
  if (input.scheduledAt !== undefined) updates.scheduled_at = input.scheduledAt;
  if (input.timezone !== undefined) updates.timezone = input.timezone;

  const { data: updatedRow, error } = await supabase
    .from('experience_social_posts')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !updatedRow) {
    throw new ExperienceError('Failed to save social post draft', 500);
  }

  const mapped = mapSocialPost(updatedRow as Record<string, unknown>, existing.latestAttempts);
  await recordSocialVersionAndAudit(supabase, {
    postId: mapped.id,
    versionNumber: nextVersion,
    status: mapped.status,
    snapshot: mapped as unknown as Record<string, unknown>,
    changeSummary: input.changeSummary || 'Saved social post draft edits',
    actorId,
    action: 'update',
    fromStatus: existing.status,
    details: { version: nextVersion },
  });

  return mapped;
}

export async function duplicateSocialPost(
  id: string,
  actorId: string
): Promise<ExperienceSocialPostRecord | null> {
  const existing = await getSocialPostById(id);
  if (!existing) return null;

  const suffix = Date.now().toString().slice(-5);
  const newSlug = slugifyExperienceSlug(`${existing.slug}-copy-${suffix}`).slice(0, 110);

  return createSocialPost(
    {
      slug: newSlug,
      title: `${existing.title} (Copy)`,
      contentFormat: existing.contentFormat,
      caption: existing.caption,
      videoTitle: existing.videoTitle,
      videoDescription: existing.videoDescription,
      hashtags: existing.hashtags,
      ctaLabel: existing.ctaLabel || 'Shop Now',
      ctaUrl: existing.ctaUrl || '/menu',
      targetPlatforms: existing.targetPlatforms,
      mediaAssetId: existing.mediaAssetId,
      mediaUrls: existing.mediaUrls,
      coverImageUrl: existing.coverImageUrl,
      mediaKind: existing.mediaKind,
      campaignId: existing.campaignId,
      productSlug: existing.productSlug,
      brandTemplateSlug: existing.brandTemplateSlug,
      platformOverrides: existing.platformOverrides as z.infer<
        typeof experienceSocialPostCreateSchema
      >['platformOverrides'],
      aiSuggestionsUsed: existing.aiSuggestionsUsed,
      scheduledAt: null,
      timezone: existing.timezone || 'Africa/Accra',
    },
    actorId
  );
}

export async function createWeeklySocialDraftsFromAi(params: {
  slots: AiSocialCalendarSlot[];
  actorId: string;
  campaignId?: string | null;
  productSlug?: string | null;
}): Promise<ExperienceSocialPostRecord[]> {
  const created: ExperienceSocialPostRecord[] = [];
  const baseDate = new Date();

  for (let i = 0; i < params.slots.length; i += 1) {
    const slot = params.slots[i];
    const targetDay = new Date(baseDate.getTime() + (i + 1) * 24 * 60 * 60 * 1000);
    const [hh, mm] = (slot.suggestedTimeAccra || '09:00').split(':').map(Number);
    targetDay.setUTCHours(Number.isFinite(hh) ? hh : 9, Number.isFinite(mm) ? mm : 0, 0, 0);

    const slug = slugifyExperienceSlug(
      `ai-${slot.platform}-${Date.now().toString().slice(-4)}-${i + 1}`
    );

    const post = await createSocialPost(
      {
        slug,
        title: slot.title.slice(0, 140),
        contentFormat: slot.contentFormat,
        caption: slot.caption,
        videoTitle: slot.title.slice(0, 100),
        videoDescription: slot.caption,
        hashtags: slot.hashtags,
        ctaLabel: slot.ctaLabel || 'Order Chilled',
        ctaUrl: slot.ctaUrl || '/menu',
        targetPlatforms: [slot.platform],
        mediaUrls: ['/images/hero-bottles.png'],
        coverImageUrl: '/images/hero-bottles.png',
        mediaKind:
          slot.contentFormat === 'reel' ||
          slot.contentFormat === 'video_post' ||
          slot.contentFormat === 'short_video'
            ? 'video'
            : 'image',
        campaignId: params.campaignId ?? null,
        productSlug: params.productSlug ?? null,
        platformOverrides: {},
        aiSuggestionsUsed: true,
        scheduledAt: targetDay.toISOString(),
        timezone: 'Africa/Accra',
      },
      params.actorId
    );
    created.push(post);
  }

  return created;
}

export async function transitionSocialPostWorkflow(params: {
  id: string;
  action: SocialPostWorkflowAction;
  actorId: string;
  canApproveOrPublish: boolean;
  isOwnerReauthed: boolean;
  scheduledAt?: string | null;
  timezone?: string;
  platforms?: SocialPlatform[];
  changeSummary?: string;
}): Promise<ExperienceSocialPostRecord> {
  if (params.action === 'duplicate') {
    const copy = await duplicateSocialPost(params.id, params.actorId);
    if (!copy) throw new ExperienceError('Social post not found', 404);
    return copy;
  }

  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) throw new ExperienceError('Database service unavailable', 503);

  const existing = await getSocialPostById(params.id);
  if (!existing) throw new ExperienceError('Social post not found', 404);

  const isPrivileged =
    params.action === 'approve' ||
    params.action === 'schedule' ||
    params.action === 'publish_now' ||
    params.action === 'retry' ||
    params.action === 'archive';

  if (isPrivileged && !params.canApproveOrPublish) {
    throw new ExperienceError(
      'Administrator role with experience.publish permission is required for approval, scheduling, and publishing.',
      403,
      'FORBIDDEN'
    );
  }

  if ((params.action === 'publish_now' || params.action === 'retry') && !params.isOwnerReauthed) {
    throw new ExperienceError(
      'Recent owner identity confirmation is required before publishing to connected social channels.',
      403,
      'REAUTH_REQUIRED'
    );
  }

  const nowIso = new Date().toISOString();
  const nextVersion = existing.currentVersion + 1;

  if (params.action === 'publish_now' || params.action === 'retry') {
    const targetPlatforms =
      params.platforms && params.platforms.length > 0
        ? params.platforms
        : existing.targetPlatforms;

    const approvedAt = existing.approvedAt ?? (params.canApproveOrPublish ? nowIso : null);
    if (!approvedAt) {
      throw new ExperienceError('Social post must be approved before publishing.', 409);
    }

    await supabase
      .from('experience_social_posts')
      .update({
        status: 'publishing',
        approved_by: existing.approvedBy ?? params.actorId,
        approved_at: approvedAt,
        retry_count: existing.retryCount + 1,
        updated_by: params.actorId,
      })
      .eq('id', existing.id);

    const dispatch = await dispatchSocialPostPublish({
      post: { ...existing, approvedAt },
      platforms: targetPlatforms,
      actorId: params.actorId,
    });

    const updates: Record<string, unknown> = {
      status: dispatch.finalStatus,
      current_version: nextVersion,
      updated_by: params.actorId,
      retry_count: existing.retryCount + 1,
    };

    if (dispatch.finalStatus === 'published') {
      updates.published_at = nowIso;
      updates.failed_at = null;
      updates.failure_reason = null;
    } else if (dispatch.finalStatus === 'partially_published') {
      updates.published_at = nowIso;
      updates.failed_at = nowIso;
      updates.failure_reason = dispatch.failureSummary;
    } else {
      updates.failed_at = nowIso;
      updates.failure_reason = dispatch.failureSummary || 'Publishing blocked or rejected by platform API.';
    }

    const { data: finalRow } = await supabase
      .from('experience_social_posts')
      .update(updates)
      .eq('id', existing.id)
      .select('*')
      .single();

    const mapped = mapSocialPost((finalRow ?? existing) as Record<string, unknown>, dispatch.attempts);
    await recordSocialVersionAndAudit(supabase, {
      postId: existing.id,
      versionNumber: nextVersion,
      status: dispatch.finalStatus,
      snapshot: mapped as unknown as Record<string, unknown>,
      changeSummary:
        params.changeSummary ||
        `Dispatch result: ${dispatch.finalStatus} (${targetPlatforms.join(', ')})`,
      actorId: params.actorId,
      action: params.action,
      fromStatus: existing.status,
      details: {
        platforms: targetPlatforms,
        failureSummary: dispatch.failureSummary,
      },
    });

    return mapped;
  }

  let targetStatus: SocialPostWorkflowStatus = existing.status;
  const updates: Record<string, unknown> = {
    current_version: nextVersion,
    updated_by: params.actorId,
  };

  switch (params.action) {
    case 'submit_review':
      targetStatus = 'in_review';
      break;
    case 'request_changes':
      targetStatus = 'draft';
      updates.approved_by = null;
      updates.approved_at = null;
      break;
    case 'approve':
      targetStatus = 'approved';
      updates.approved_by = params.actorId;
      updates.approved_at = nowIso;
      break;
    case 'schedule': {
      targetStatus = 'scheduled';
      const schedIso = params.scheduledAt ?? existing.scheduledAt;
      if (!schedIso) {
        throw new ExperienceError('Scheduled date and time are required.', 400);
      }
      const { accounts } = await listSocialAccountsOperational();
      const validation = validateSocialPostForPlatforms({
        contentFormat: existing.contentFormat,
        caption: existing.caption,
        hashtags: existing.hashtags,
        videoTitle: existing.videoTitle,
        mediaKind: existing.mediaKind,
        mediaUrls: existing.mediaUrls,
        targetPlatforms: existing.targetPlatforms,
        accounts,
        platformOverrides: existing.platformOverrides,
      });
      const formatErrors = validation.issues.filter(
        (i) => i.severity === 'error' && i.code === 'UNSUPPORTED_FORMAT'
      );
      if (formatErrors.length > 0) {
        throw new ExperienceError(formatErrors[0].message, 400);
      }
      updates.scheduled_at = schedIso;
      if (params.timezone) updates.timezone = params.timezone;
      if (!existing.approvedAt) {
        updates.approved_by = params.actorId;
        updates.approved_at = nowIso;
      }
      break;
    }
    case 'archive':
      targetStatus = 'archived';
      break;
  }

  const hasApproval = Boolean(existing.approvedAt || updates.approved_at || params.canApproveOrPublish);
  if (!canTransitionSocialPostStatus(existing.status, targetStatus, hasApproval)) {
    throw new ExperienceError(
      `Invalid social post transition from ${existing.status} to ${targetStatus}`,
      409
    );
  }

  updates.status = targetStatus;
  const { data: updatedRow, error } = await supabase
    .from('experience_social_posts')
    .update(updates)
    .eq('id', existing.id)
    .select('*')
    .single();

  if (error || !updatedRow) {
    throw new ExperienceError('Failed to transition social post workflow', 500);
  }

  const mapped = mapSocialPost(updatedRow as Record<string, unknown>, existing.latestAttempts);
  await recordSocialVersionAndAudit(supabase, {
    postId: existing.id,
    versionNumber: nextVersion,
    status: targetStatus,
    snapshot: mapped as unknown as Record<string, unknown>,
    changeSummary: params.changeSummary || `Transitioned social post to ${targetStatus}`,
    actorId: params.actorId,
    action: params.action,
    fromStatus: existing.status,
  });

  return mapped;
}

export async function dispatchDueScheduledSocialPosts(
  actorId: string
): Promise<{ processed: number; results: Array<{ id: string; status: SocialPostWorkflowStatus }> }> {
  const { posts } = await listSocialPostsOperational();
  const nowMs = Date.now();
  const due = posts.filter(
    (p) =>
      p.status === 'scheduled' &&
      Boolean(p.approvedAt) &&
      Boolean(p.scheduledAt) &&
      Date.parse(p.scheduledAt!) <= nowMs
  );

  const results: Array<{ id: string; status: SocialPostWorkflowStatus }> = [];
  for (const post of due) {
    const updated = await transitionSocialPostWorkflow({
      id: post.id,
      action: 'publish_now',
      actorId,
      canApproveOrPublish: true,
      isOwnerReauthed: true,
      changeSummary: 'Dispatched due scheduled social post',
    });
    results.push({ id: updated.id, status: updated.status });
  }

  return { processed: results.length, results };
}
