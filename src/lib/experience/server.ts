import 'server-only';
import { cache } from 'react';
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { recordSecurityAudit } from '@/lib/security/server-audit';
import {
  DEFAULT_BRAND_COLOR_TOKENS,
  DEFAULT_BRAND_SETTINGS,
  DEFAULT_BRAND_TYPOGRAPHY_TOKENS,
  DEFAULT_BRAND_VOICE_GUIDELINES,
  DEFAULT_COMPONENT_GUIDELINES,
  DEFAULT_COORDINATED_PLACEMENTS,
  DEFAULT_ICONOGRAPHY_MANIFEST,
  DEFAULT_LOGO_SYSTEM,
  DEFAULT_MOTION_ENGINE_SETTINGS,
  DEFAULT_PUBLICITY_SETTINGS,
  DEFAULT_THEME,
  DEFAULT_THEME_SEASONAL_CONFIG,
  getDefaultStorefrontExperience,
} from './defaults';
import { evaluateBrandColorAccessibility } from './brand-system';
import {
  canGovernancePersonaPerform,
  isValidExperienceRolePersona,
  type ExperienceCapability,
} from './permissions';
import { resolveCampaignOrchestration } from './orchestration-engine';
import type { AppRole } from '@/lib/auth/roles';
import type {
  ExperienceAuditRecord,
  ExperienceBrandColorTokens,
  ExperienceBrandPayload,
  ExperienceBrandSettingsRecord,
  ExperienceBrandTypographyTokens,
  ExperienceBrandVoiceGuidelines,
  ExperienceComponentGuidelines,
  ExperienceCampaignAiVariant,
  ExperienceCampaignAudience,
  ExperienceCampaignCoordinatedPlacements,
  ExperienceCampaignRecord,
  ExperienceConflictResolutionMode,
  ExperienceHomepagePublicitySettings,
  ExperienceIconographyManifest,
  ExperienceLogoSystem,
  ExperienceMediaAssetRecord,
  ExperienceMediaVersionEntry,
  MediaAssetUsageRef,
  ExperienceMotionDraftPayload,
  ExperienceMotionEffectsMap,
  ExperienceMotionEngineSettings,
  ExperienceMotionPreset,
  ExperiencePageDraftPayload,
  ExperiencePageRecord,
  ExperienceRecurrenceRule,
  ExperienceReviewStage,
  ExperienceSectionMotionConfig,
  ExperienceSectionRecord,
  ExperienceSectionStatus,
  ExperienceTemplateRecord,
  ExperienceThemeCategory,
  ExperienceThemeDraftPayload,
  ExperienceThemePriorityTier,
  ExperienceThemeRecord,
  ExperienceThemeSeasonalConfig,
  ExperienceThemeTokens,
  ExperienceVersionRecord,
  ExperienceVersionStatus,
  ExperienceWorkflowAction,
  ExperienceWorkflowStatus,
  LandingLayoutPreset,
  StorefrontExperiencePayload,
} from './types';
import { APPROVED_MOTION_PRESETS } from './presets';
import { resolveEffectiveStorefrontTheme } from './theme-priority';
import {
  canTransitionExperienceStatus,
  isExpiredExperienceRecord,
  isHighImpactExperienceMutation,
  isProtectedSystemRoutePath,
  isReadyForScheduledPublication,
  isSectionActiveLive,
  isWithinPublicationWindow,
  normalizeExperienceRoutePath,
  resolveTargetStatusForAction,
  sanitizeExperienceHref,
  sanitizeSectionContentRecord,
  slugifyExperienceSlug,
} from './workflow';
import type {
  experienceBrandPatchSchema,
  experienceCampaignInputSchema,
  experienceCampaignPatchSchema,
  experienceMediaPatchSchema,
  experiencePageCreateSchema,
  experiencePagePatchSchema,
  experienceSectionsBatchSchema,
  experienceTemplateCreateSchema,
  experienceTemplatePatchSchema,
  experienceThemeInputSchema,
  experienceThemePatchSchema,
} from './schemas';
import type { z } from 'zod';

export class ExperienceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = 'EXPERIENCE_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function db(): SupabaseClient | null {
  return createSupabaseAdminClient() as unknown as SupabaseClient | null;
}

function isMissingSchemaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = String((error as { code?: unknown }).code ?? '');
  const message = String((error as { message?: unknown }).message ?? '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    (/experience_/i.test(message) && /does not exist|could not find the table/i.test(message))
  );
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : [];
}

function mapSection(row: Record<string, unknown>): ExperienceSectionRecord {
  const motion = asRecord(row.motion_config);
  const rawStatus = asString(row.status, 'published');
  const status = (
    ['draft', 'preview', 'published', 'scheduled', 'archived'].includes(rawStatus)
      ? rawStatus
      : 'published'
  ) as ExperienceSectionStatus;

  return {
    id: asString(row.id),
    pageId: asString(row.page_id),
    sectionKey: asString(row.section_key),
    sectionType: asString(row.section_type, 'rich_content') as ExperienceSectionRecord['sectionType'],
    title: asString(row.title),
    sortOrder: Number(row.sort_order ?? 0),
    isVisible: Boolean(row.is_visible),
    status,
    scheduledPublishAt: asNullableString(row.scheduled_publish_at),
    expiresAt: asNullableString(row.expires_at),
    archivedAt: asNullableString(row.archived_at),
    content: asRecord(row.content),
    motionConfig: motion as ExperienceSectionMotionConfig,
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

function normalizeDraftSection(raw: unknown, pageId: string, idx: number): ExperienceSectionRecord {
  const obj = asRecord(raw);
  const nowIso = new Date().toISOString();
  const rawStatus = asString(obj.status, 'published');
  const status = (
    ['draft', 'preview', 'published', 'scheduled', 'archived'].includes(rawStatus)
      ? rawStatus
      : 'published'
  ) as ExperienceSectionStatus;

  return {
    id: asString(obj.id) || `draft-${idx + 1}`,
    pageId,
    sectionKey: asString(obj.sectionKey || obj.section_key, `section-${idx + 1}`),
    sectionType: asString(
      obj.sectionType || obj.section_type,
      'rich_content'
    ) as ExperienceSectionRecord['sectionType'],
    title: asString(obj.title, `Section ${idx + 1}`),
    sortOrder: Number(obj.sortOrder ?? idx + 1),
    isVisible: obj.isVisible !== false,
    status,
    scheduledPublishAt: asNullableString(obj.scheduledPublishAt ?? obj.scheduled_publish_at),
    expiresAt: asNullableString(obj.expiresAt ?? obj.expires_at),
    archivedAt: asNullableString(obj.archivedAt ?? obj.archived_at),
    content: asRecord(obj.content),
    motionConfig: asRecord(obj.motionConfig ?? obj.motion_config) as ExperienceSectionMotionConfig,
    createdAt: asString(obj.createdAt, nowIso),
    updatedAt: asString(obj.updatedAt, nowIso),
  };
}

function mapPage(
  row: Record<string, unknown>,
  sections: ExperienceSectionRecord[]
): ExperiencePageRecord {
  const pageId = asString(row.id);
  const layoutPreset = asString(
    row.layout_preset,
    'cinematic-showcase'
  ) as LandingLayoutPreset;
  const rawDraftStatus = asString(row.draft_status, 'none') as ExperiencePageRecord['draftStatus'];
  const rawDraft = row.draft_payload ? asRecord(row.draft_payload) : null;

  const draftPayload: ExperiencePageDraftPayload | null =
    rawDraft && Object.keys(rawDraft).length > 0
      ? {
          title: asString(rawDraft.title, asString(row.title)),
          routePath: asString(rawDraft.routePath, asString(row.route_path, '/')),
          summary: asString(rawDraft.summary, asString(row.summary)),
          seoTitle: asString(rawDraft.seoTitle, asString(row.seo_title)),
          seoDescription: asString(rawDraft.seoDescription, asString(row.seo_description)),
          ogImageUrl: asNullableString(rawDraft.ogImageUrl ?? row.og_image_url),
          canonicalUrl: asNullableString(rawDraft.canonicalUrl ?? row.canonical_url),
          keywords: Array.isArray(rawDraft.keywords)
            ? asStringArray(rawDraft.keywords)
            : asStringArray(row.keywords),
          themeId:
            'themeId' in rawDraft
              ? asNullableString(rawDraft.themeId)
              : asNullableString(row.theme_id),
          layoutPreset: asString(
            rawDraft.layoutPreset,
            layoutPreset
          ) as LandingLayoutPreset,
          requiresHighImpactApproval:
            typeof rawDraft.requiresHighImpactApproval === 'boolean'
              ? rawDraft.requiresHighImpactApproval
              : Boolean(row.requires_high_impact_approval),
          sections: Array.isArray(rawDraft.sections)
            ? rawDraft.sections.map((s, idx) => normalizeDraftSection(s, pageId, idx))
            : sections.slice().sort((a, b) => a.sortOrder - b.sortOrder),
        }
      : null;

  return {
    id: pageId,
    slug: asString(row.slug),
    title: asString(row.title),
    routePath: asString(row.route_path, '/'),
    pageType: asString(row.page_type, 'custom') as ExperiencePageRecord['pageType'],
    layoutPreset,
    summary: asString(row.summary),
    seoTitle: asString(row.seo_title),
    seoDescription: asString(row.seo_description),
    ogImageUrl: asNullableString(row.og_image_url),
    canonicalUrl: asNullableString(row.canonical_url),
    keywords: asStringArray(row.keywords),
    templateId: asNullableString(row.template_id),
    themeId: asNullableString(row.theme_id),
    status: asString(row.status, 'draft') as ExperienceWorkflowStatus,
    requiresHighImpactApproval: Boolean(row.requires_high_impact_approval),
    approvedBy: asNullableString(row.approved_by),
    approvedAt: asNullableString(row.approved_at),
    scheduledPublishAt: asNullableString(row.scheduled_publish_at),
    expiresAt: asNullableString(row.expires_at),
    publishedAt: asNullableString(row.published_at),
    reviewStage: asString(row.review_stage, 'none') as ExperienceReviewStage,
    submittedBy: asNullableString(row.submitted_by),
    submittedAt: asNullableString(row.submitted_at),
    reviewedBy: asNullableString(row.reviewed_by),
    reviewedAt: asNullableString(row.reviewed_at),
    publishedBy: asNullableString(row.published_by),
    approvalNotes: asString(row.approval_notes),
    currentVersion: Number(row.current_version ?? 1),
    createdBy: asNullableString(row.created_by),
    updatedBy: asNullableString(row.updated_by),
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
    sections: sections.slice().sort((a, b) => a.sortOrder - b.sortOrder),
    draftPayload,
    draftStatus: rawDraftStatus,
    draftApprovedBy: asNullableString(row.draft_approved_by),
    draftApprovedAt: asNullableString(row.draft_approved_at),
    draftScheduledPublishAt: asNullableString(row.draft_scheduled_publish_at),
    draftExpiresAt: asNullableString(row.draft_expires_at),
    draftUpdatedAt: asNullableString(row.draft_updated_at),
    hasUnpublishedDraft: Boolean(row.has_unpublished_draft && draftPayload),
  };
}

function mapTheme(row: Record<string, unknown>): ExperienceThemeRecord {
  const tokensRaw = asRecord(row.tokens);
  const motionRaw = asRecord(row.motion_preset);
  const seasonalRaw = asRecord(row.seasonal_config);
  const rawCategory = asString(row.theme_category, row.is_default_brand ? 'brand_default' : 'custom_event');
  const themeCategory = (
    ['brand_default', 'public_holiday', 'festive_holiday', 'commercial_event', 'brand_event', 'custom_event'].includes(
      rawCategory
    )
      ? rawCategory
      : 'custom_event'
  ) as ExperienceThemeCategory;

  const rawTier = asString(row.priority_tier, row.is_default_brand ? 'brand_default' : 'seasonal');
  const priorityTier = (
    ['brand_default', 'seasonal', 'campaign', 'page_override'].includes(rawTier)
      ? rawTier
      : 'seasonal'
  ) as ExperienceThemePriorityTier;

  const seasonalConfig: ExperienceThemeSeasonalConfig = {
    ...DEFAULT_THEME_SEASONAL_CONFIG,
    ...(seasonalRaw as Partial<ExperienceThemeSeasonalConfig>),
    bannerCtaHref: sanitizeExperienceHref(seasonalRaw.bannerCtaHref, '/menu'),
  };

  const draftPayloadRaw = row.draft_payload ? asRecord(row.draft_payload) : null;

  return {
    id: asString(row.id),
    slug: asString(row.slug),
    name: asString(row.name),
    description: asString(row.description),
    themeCategory,
    eventName: asString(row.event_name),
    priorityTier,
    priorityOrder: Number(row.priority_order ?? 100),
    isSeasonal: Boolean(row.is_seasonal),
    seasonTag: asNullableString(row.season_tag),
    timezone: asString(row.timezone, 'Africa/Accra'),
    isDefaultBrand: Boolean(row.is_default_brand) || asString(row.slug) === 'brielle-obsidian-emerald',
    autoActivate: row.auto_activate !== false,
    tokens: {
      ...DEFAULT_THEME.tokens,
      ...(tokensRaw as Partial<ExperienceThemeTokens>),
    },
    motionPreset: {
      ...DEFAULT_THEME.motionPreset,
      ...(motionRaw as Partial<ExperienceMotionPreset>),
    },
    seasonalConfig,
    draftPayload: draftPayloadRaw as ExperienceThemeDraftPayload | null,
    hasUnpublishedDraft: Boolean(row.has_unpublished_draft && draftPayloadRaw),
    draftUpdatedAt: asNullableString(row.draft_updated_at),
    isActive: Boolean(row.is_active),
    status: asString(row.status, 'draft') as ExperienceWorkflowStatus,
    requiresHighImpactApproval: Boolean(row.requires_high_impact_approval),
    approvedBy: asNullableString(row.approved_by),
    approvedAt: asNullableString(row.approved_at),
    scheduledPublishAt: asNullableString(row.scheduled_publish_at),
    expiresAt: asNullableString(row.expires_at),
    publishedAt: asNullableString(row.published_at),
    reviewStage: asString(row.review_stage, 'none') as ExperienceReviewStage,
    submittedBy: asNullableString(row.submitted_by),
    submittedAt: asNullableString(row.submitted_at),
    reviewedBy: asNullableString(row.reviewed_by),
    reviewedAt: asNullableString(row.reviewed_at),
    publishedBy: asNullableString(row.published_by),
    approvalNotes: asString(row.approval_notes),
    currentVersion: Number(row.current_version ?? 1),
    createdBy: asNullableString(row.created_by),
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

function normalizeCoordinatedPlacements(
  raw: unknown
): ExperienceCampaignCoordinatedPlacements {
  const obj = asRecord(raw);
  const hero = asRecord(obj.heroOverride);
  const promo = asRecord(obj.landingPromo);
  const video = asRecord(obj.videoConfig);
  return {
    heroOverride: {
      enabled: Boolean(hero.enabled),
      eyebrow: asString(hero.eyebrow),
      headlineLine1: asString(hero.headlineLine1),
      headlineHighlight: asString(hero.headlineHighlight),
      subtitle: asString(hero.subtitle),
      ctaLabel: asString(hero.ctaLabel),
      ctaHref: sanitizeExperienceHref(
        hero.ctaHref,
        DEFAULT_COORDINATED_PLACEMENTS.heroOverride.ctaHref
      ),
      imageUrl: asNullableString(hero.imageUrl),
      videoUrl: asNullableString(hero.videoUrl),
    },
    landingPromo: {
      enabled: Boolean(promo.enabled),
      badgeText: asString(promo.badgeText),
      headline: asString(promo.headline),
      supportingText: asString(promo.supportingText),
      ctaLabel: asString(promo.ctaLabel),
      ctaHref: sanitizeExperienceHref(
        promo.ctaHref,
        DEFAULT_COORDINATED_PLACEMENTS.landingPromo.ctaHref
      ),
    },
    videoConfig: {
      enabled: Boolean(video.enabled),
      heroDesktopVideoUrl: asNullableString(video.heroDesktopVideoUrl),
      heroMobileVideoUrl: asNullableString(video.heroMobileVideoUrl),
      heroPosterUrl: asNullableString(video.heroPosterUrl),
      motionPresetId: asNullableString(video.motionPresetId),
    },
    linkedPageIds: asStringArray(obj.linkedPageIds),
    linkedBannerIds: asStringArray(obj.linkedBannerIds),
    autoActivateTheme: obj.autoActivateTheme !== false,
  };
}

function mapCampaign(row: Record<string, unknown>): ExperienceCampaignRecord {
  const rawObjective = asString(row.objective, 'brand_awareness');
  const objective = (
    ['brand_awareness', 'sales_conversion', 'product_launch', 'festive_gifting', 'retention'].includes(
      rawObjective
    )
      ? rawObjective
      : 'brand_awareness'
  ) as ExperienceCampaignRecord['objective'];

  const rawAudience = asRecord(row.target_audience);
  const targetAudience: ExperienceCampaignAudience = {
    segments: Array.isArray(rawAudience.segments) ? rawAudience.segments.map(String) : undefined,
    locations: Array.isArray(rawAudience.locations) ? rawAudience.locations.map(String) : undefined,
    ageRange: typeof rawAudience.ageRange === 'string' ? rawAudience.ageRange : undefined,
    interests: Array.isArray(rawAudience.interests) ? rawAudience.interests.map(String) : undefined,
  };

  const aiVariants: ExperienceCampaignAiVariant[] = Array.isArray(row.ai_variants)
    ? (row.ai_variants as Array<Record<string, unknown>>).map((v, idx) => ({
        id: asString(v.id, `var-${idx + 1}`),
        label: asString(v.label, `Variant ${idx + 1}`),
        headline: asString(v.headline),
        subheadline: asString(v.subheadline),
        ctaLabel: asString(v.ctaLabel, 'Learn More'),
        caption: typeof v.caption === 'string' ? v.caption : undefined,
      }))
    : [];

  return {
    id: asString(row.id),
    slug: asString(row.slug),
    kind: asString(row.kind, 'visual_campaign') as ExperienceCampaignRecord['kind'],
    title: asString(row.title),
    objective,
    placement: asString(row.placement, 'home_mid'),
    eyebrow: asString(row.eyebrow),
    headline: asString(row.headline),
    subheadline: asString(row.subheadline),
    body: asString(row.body),
    ctaLabel: asString(row.cta_label),
    ctaHref: sanitizeExperienceHref(row.cta_href, '/menu'),
    landingPath: sanitizeExperienceHref(row.landing_path ?? row.cta_href, '/menu'),
    mediaAssetId: asNullableString(row.media_asset_id),
    imageUrl: asNullableString(row.image_url),
    videoUrl: asNullableString(row.video_url),
    imageAlt: asString(row.image_alt),
    socialChannels: asStringArray(row.social_channels),
    hashtags: asStringArray(row.hashtags),
    publicationChannels: asStringArray(row.publication_channels).length
      ? asStringArray(row.publication_channels)
      : ['website_homepage'],
    targetAudience,
    budgetAmount: Number(row.budget_amount ?? 0),
    budgetCurrency: asString(row.budget_currency, 'GHS'),
    spendingCapAmount: Number(row.spending_cap_amount ?? 0),
    showOnHomepage: row.show_on_homepage !== false,
    featuredProductSlugs: asStringArray(row.featured_product_slugs),
    aiVariants,
    externalCampaignRefs: asRecord(row.external_campaign_refs) as ExperienceCampaignRecord['externalCampaignRefs'],
    themeId: asNullableString(row.theme_id),
    priority: Number(row.priority ?? 10),
    isHighImpact: Boolean(row.is_high_impact),
    status: asString(row.status, 'draft') as ExperienceWorkflowStatus,
    approvedBy: asNullableString(row.approved_by),
    approvedAt: asNullableString(row.approved_at),
    scheduledPublishAt: asNullableString(row.scheduled_publish_at),
    expiresAt: asNullableString(row.expires_at),
    publishedAt: asNullableString(row.published_at),
    pausedAt: asNullableString(row.paused_at),
    completedAt: asNullableString(row.completed_at),
    timezone: asString(row.timezone, 'Africa/Accra'),
    recurrenceRule: asString(row.recurrence_rule, 'none') as ExperienceRecurrenceRule,
    recurrenceInterval: Number(row.recurrence_interval ?? 1),
    recurrenceDays: Array.isArray(row.recurrence_days)
      ? row.recurrence_days.map(Number).filter((n) => Number.isInteger(n))
      : [],
    recurrenceEndAt: asNullableString(row.recurrence_end_at),
    autoActivate: row.auto_activate !== false,
    conflictResolution: asString(
      row.conflict_resolution,
      'priority_wins'
    ) as ExperienceConflictResolutionMode,
    coordinatedPlacements: normalizeCoordinatedPlacements(row.coordinated_placements),
    reviewStage: asString(row.review_stage, 'none') as ExperienceReviewStage,
    submittedBy: asNullableString(row.submitted_by),
    submittedAt: asNullableString(row.submitted_at),
    reviewedBy: asNullableString(row.reviewed_by),
    reviewedAt: asNullableString(row.reviewed_at),
    publishedBy: asNullableString(row.published_by),
    approvalNotes: asString(row.approval_notes),
    currentVersion: Number(row.current_version ?? 1),
    createdBy: asNullableString(row.created_by),
    updatedBy: asNullableString(row.updated_by),
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

function normalizePublicitySettings(raw: unknown): ExperienceHomepagePublicitySettings {
  const obj = asRecord(raw);
  return {
    homepagePublicityEnabled:
      typeof obj.homepagePublicityEnabled === 'boolean'
        ? obj.homepagePublicityEnabled
        : DEFAULT_PUBLICITY_SETTINGS.homepagePublicityEnabled,
    showPromoBanners:
      typeof obj.showPromoBanners === 'boolean'
        ? obj.showPromoBanners
        : DEFAULT_PUBLICITY_SETTINGS.showPromoBanners,
    showCampaignHero:
      typeof obj.showCampaignHero === 'boolean'
        ? obj.showCampaignHero
        : DEFAULT_PUBLICITY_SETTINGS.showCampaignHero,
    showCampaignFeaturedProducts:
      typeof obj.showCampaignFeaturedProducts === 'boolean'
        ? obj.showCampaignFeaturedProducts
        : DEFAULT_PUBLICITY_SETTINGS.showCampaignFeaturedProducts,
    showCampaignCtas:
      typeof obj.showCampaignCtas === 'boolean'
        ? obj.showCampaignCtas
        : DEFAULT_PUBLICITY_SETTINGS.showCampaignCtas,
    activeCampaignIds: Array.isArray(obj.activeCampaignIds)
      ? obj.activeCampaignIds.map(String).filter(Boolean)
      : [],
    dailySpendLimitGhs: Number(obj.dailySpendLimitGhs ?? 0),
    monthlySpendLimitGhs: Number(obj.monthlySpendLimitGhs ?? 0),
    requireOwnerSpendApproval:
      typeof obj.requireOwnerSpendApproval === 'boolean'
        ? obj.requireOwnerSpendApproval
        : DEFAULT_PUBLICITY_SETTINGS.requireOwnerSpendApproval,
    updatedAt: asString(obj.updatedAt, DEFAULT_PUBLICITY_SETTINGS.updatedAt),
  };
}

function mapMedia(row: Record<string, unknown>): ExperienceMediaAssetRecord {
  const metadata = asRecord(row.metadata);
  const rawCategory = asString(row.category, 'general');
  const rawMediaKind = asString(row.media_kind, 'image');
  const category = (
    metadata.logicalCategory === 'document' ? 'document' : rawCategory
  ) as ExperienceMediaAssetRecord['category'];
  const mediaKind = (
    metadata.logicalMediaKind === 'document' ? 'document' : rawMediaKind
  ) as ExperienceMediaAssetRecord['mediaKind'];

  return {
    id: asString(row.id),
    title: asString(row.title),
    altText: asString(row.alt_text),
    category,
    mediaKind,
    storageBucket: asNullableString(row.storage_bucket),
    storagePath: asNullableString(row.storage_path),
    publicUrl: asString(row.public_url),
    mimeType: asString(row.mime_type, 'image/png'),
    width: typeof row.width === 'number' ? row.width : null,
    height: typeof row.height === 'number' ? row.height : null,
    sizeBytes: typeof row.size_bytes === 'number' ? row.size_bytes : null,
    motionPreset: asNullableString(row.motion_preset),
    posterUrl: asNullableString(row.poster_url),
    mobileVideoUrl: asNullableString(row.mobile_video_url),
    webmUrl: asNullableString(row.webm_url),
    durationSec: typeof row.duration_sec === 'number' ? row.duration_sec : null,
    scheduledStartAt: asNullableString(row.scheduled_start_at),
    scheduledEndAt: asNullableString(row.scheduled_end_at),
    compressionNotes: asString(row.compression_notes),
    tags: asStringArray(row.tags),
    metadata,
    isArchived: Boolean(row.is_archived),
    createdBy: asNullableString(row.created_by),
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

function normalizeMotionCore(
  raw: unknown,
  fallbackCore?: ExperienceMotionDraftPayload
): ExperienceMotionDraftPayload {
  const base = fallbackCore ?? {
    presetId: DEFAULT_MOTION_ENGINE_SETTINGS.presetId,
    speed: DEFAULT_MOTION_ENGINE_SETTINGS.speed,
    intensity: DEFAULT_MOTION_ENGINE_SETTINGS.intensity,
    respectReducedMotion: DEFAULT_MOTION_ENGINE_SETTINGS.respectReducedMotion,
    respectLowBandwidthAndBattery:
      DEFAULT_MOTION_ENGINE_SETTINGS.respectLowBandwidthAndBattery,
    mobileFallback: { ...DEFAULT_MOTION_ENGINE_SETTINGS.mobileFallback },
    mediaBindings: { ...DEFAULT_MOTION_ENGINE_SETTINGS.mediaBindings },
    effects: { ...DEFAULT_MOTION_ENGINE_SETTINGS.effects },
  };
  const obj = asRecord(raw);
  const mobile = asRecord(obj.mobileFallback);
  const media = asRecord(obj.mediaBindings);
  const effectsRaw = asRecord(obj.effects);

  const mergedEffects: ExperienceMotionEffectsMap = {
    ...base.effects,
  };
  for (const key of Object.keys(base.effects) as Array<keyof ExperienceMotionEffectsMap>) {
    if (typeof effectsRaw[key] === 'boolean') {
      mergedEffects[key] = effectsRaw[key] as boolean;
    }
  }

  return {
    presetId:
      typeof obj.presetId === 'string' && obj.presetId in APPROVED_MOTION_PRESETS
        ? (obj.presetId as ExperienceMotionEngineSettings['presetId'])
        : base.presetId,
    speed:
      typeof obj.speed === 'string' &&
      ['fast', 'normal', 'slow', 'cinematic'].includes(obj.speed)
        ? (obj.speed as ExperienceMotionEngineSettings['speed'])
        : base.speed,
    intensity:
      typeof obj.intensity === 'string' &&
      ['off', 'subtle', 'balanced', 'expressive'].includes(obj.intensity)
        ? (obj.intensity as ExperienceMotionEngineSettings['intensity'])
        : base.intensity,
    respectReducedMotion:
      typeof obj.respectReducedMotion === 'boolean'
        ? obj.respectReducedMotion
        : base.respectReducedMotion,
    respectLowBandwidthAndBattery:
      typeof obj.respectLowBandwidthAndBattery === 'boolean'
        ? obj.respectLowBandwidthAndBattery
        : base.respectLowBandwidthAndBattery,
    mobileFallback: {
      strategy:
        typeof mobile.strategy === 'string' &&
        ['poster-only', 'mobile-video', 'static-gradient'].includes(mobile.strategy)
          ? (mobile.strategy as ExperienceMotionEngineSettings['mobileFallback']['strategy'])
          : base.mobileFallback.strategy,
      disable3dOnMobile:
        typeof mobile.disable3dOnMobile === 'boolean'
          ? mobile.disable3dOnMobile
          : base.mobileFallback.disable3dOnMobile,
      disableParallaxOnMobile:
        typeof mobile.disableParallaxOnMobile === 'boolean'
          ? mobile.disableParallaxOnMobile
          : base.mobileFallback.disableParallaxOnMobile,
      disableFloatingFruitOnMobile:
        typeof mobile.disableFloatingFruitOnMobile === 'boolean'
          ? mobile.disableFloatingFruitOnMobile
          : base.mobileFallback.disableFloatingFruitOnMobile,
    },
    mediaBindings: {
      heroDesktopVideoUrl:
        'heroDesktopVideoUrl' in media
          ? asNullableString(media.heroDesktopVideoUrl)
          : base.mediaBindings.heroDesktopVideoUrl,
      heroMobileVideoUrl:
        'heroMobileVideoUrl' in media
          ? asNullableString(media.heroMobileVideoUrl)
          : base.mediaBindings.heroMobileVideoUrl,
      heroWebmVideoUrl:
        'heroWebmVideoUrl' in media
          ? asNullableString(media.heroWebmVideoUrl)
          : base.mediaBindings.heroWebmVideoUrl,
      heroPosterUrl: asString(media.heroPosterUrl, base.mediaBindings.heroPosterUrl),
      showcaseDesktopVideoUrl:
        'showcaseDesktopVideoUrl' in media
          ? asNullableString(media.showcaseDesktopVideoUrl)
          : base.mediaBindings.showcaseDesktopVideoUrl,
      showcaseMobileVideoUrl:
        'showcaseMobileVideoUrl' in media
          ? asNullableString(media.showcaseMobileVideoUrl)
          : base.mediaBindings.showcaseMobileVideoUrl,
      showcaseWebmVideoUrl:
        'showcaseWebmVideoUrl' in media
          ? asNullableString(media.showcaseWebmVideoUrl)
          : base.mediaBindings.showcaseWebmVideoUrl,
      showcasePosterUrl: asString(media.showcasePosterUrl, base.mediaBindings.showcasePosterUrl),
    },
    effects: mergedEffects,
  };
}

function normalizeMotionSettings(raw: unknown): ExperienceMotionEngineSettings {
  const obj = asRecord(raw);
  const core = normalizeMotionCore(obj);
  const hasDraftObj = Boolean(obj.draftSettings && typeof obj.draftSettings === 'object');
  const draftSettings = hasDraftObj ? normalizeMotionCore(obj.draftSettings, core) : null;

  return {
    ...core,
    draftSettings,
    hasUnpublishedDraft: Boolean(draftSettings),
    draftUpdatedAt: hasDraftObj ? asNullableString(obj.draftUpdatedAt) : null,
    currentVersion:
      typeof obj.currentVersion === 'number' && obj.currentVersion >= 1
        ? obj.currentVersion
        : 1,
    updatedAt: asString(obj.updatedAt, DEFAULT_MOTION_ENGINE_SETTINGS.updatedAt),
  };
}

function mapBrand(row: Record<string, unknown>): ExperienceBrandSettingsRecord {
  const socialLinksRaw = asRecord(row.social_links);
  const socialLinks: Record<string, string> = {};
  for (const [k, v] of Object.entries(socialLinksRaw)) {
    if (typeof v === 'string') socialLinks[k] = v;
  }

  const legalLinks = Array.isArray(row.legal_links)
    ? row.legal_links
        .map((item) => {
          const obj = asRecord(item);
          const label = asString(obj.label);
          const href = sanitizeExperienceHref(obj.href, '/privacy-policy');
          return label ? { label, href } : null;
        })
        .filter((x): x is { label: string; href: string } => Boolean(x))
    : DEFAULT_BRAND_SETTINGS.legalLinks;

  const draftRaw = row.draft_payload ? asRecord(row.draft_payload) : null;
  const voiceRaw = asRecord(row.brand_voice_guidelines);
  const brandVoiceGuidelines: ExperienceBrandVoiceGuidelines = {
    tone: asString(voiceRaw.tone, DEFAULT_BRAND_VOICE_GUIDELINES.tone),
    pillars:
      Array.isArray(voiceRaw.pillars) && voiceRaw.pillars.length > 0
        ? voiceRaw.pillars.map(String)
        : DEFAULT_BRAND_VOICE_GUIDELINES.pillars,
    dos:
      Array.isArray(voiceRaw.dos) && voiceRaw.dos.length > 0
        ? voiceRaw.dos.map(String)
        : DEFAULT_BRAND_VOICE_GUIDELINES.dos,
    donts:
      Array.isArray(voiceRaw.donts) && voiceRaw.donts.length > 0
        ? voiceRaw.donts.map(String)
        : DEFAULT_BRAND_VOICE_GUIDELINES.donts,
    signatureHashtags:
      Array.isArray(voiceRaw.signatureHashtags) && voiceRaw.signatureHashtags.length > 0
        ? voiceRaw.signatureHashtags.map(String)
        : DEFAULT_BRAND_VOICE_GUIDELINES.signatureHashtags,
    approvedColors:
      Array.isArray(voiceRaw.approvedColors) && voiceRaw.approvedColors.length > 0
        ? voiceRaw.approvedColors.map(String)
        : DEFAULT_BRAND_VOICE_GUIDELINES.approvedColors,
  };

  const logoRaw = asRecord(row.logo_system);
  const logoSystem: ExperienceLogoSystem = {
    primaryLogoUrl: asNullableString(logoRaw.primaryLogoUrl) ?? DEFAULT_LOGO_SYSTEM.primaryLogoUrl,
    secondaryLogoUrl:
      asNullableString(logoRaw.secondaryLogoUrl) ?? DEFAULT_LOGO_SYSTEM.secondaryLogoUrl,
    wordmarkLogoUrl:
      asNullableString(logoRaw.wordmarkLogoUrl) ?? DEFAULT_LOGO_SYSTEM.wordmarkLogoUrl,
    symbolLogoUrl: asNullableString(logoRaw.symbolLogoUrl) ?? DEFAULT_LOGO_SYSTEM.symbolLogoUrl,
    lightLogoUrl:
      asNullableString(logoRaw.lightLogoUrl) ??
      asNullableString(row.logo_light_url) ??
      DEFAULT_LOGO_SYSTEM.lightLogoUrl,
    darkLogoUrl:
      asNullableString(logoRaw.darkLogoUrl) ??
      asNullableString(row.logo_dark_url) ??
      DEFAULT_LOGO_SYSTEM.darkLogoUrl,
    monochromeLogoUrl:
      asNullableString(logoRaw.monochromeLogoUrl) ?? DEFAULT_LOGO_SYSTEM.monochromeLogoUrl,
    promotionalLogoUrl:
      asNullableString(logoRaw.promotionalLogoUrl) ?? DEFAULT_LOGO_SYSTEM.promotionalLogoUrl,
    preserveAspectRatio: logoRaw.preserveAspectRatio !== false,
    leafTone: logoRaw.leafTone === 'neutral' ? 'neutral' : 'lime',
    wordmarkTone: logoRaw.wordmarkTone === 'sans' ? 'sans' : 'editorial',
  };

  const iconRaw = asRecord(row.iconography_manifest);
  const iconographyManifest: ExperienceIconographyManifest = {
    faviconUrl: sanitizeExperienceHref(
      iconRaw.faviconUrl ?? row.favicon_url,
      DEFAULT_ICONOGRAPHY_MANIFEST.faviconUrl
    ),
    browserTabIconUrl: sanitizeExperienceHref(
      iconRaw.browserTabIconUrl ?? row.favicon_url,
      DEFAULT_ICONOGRAPHY_MANIFEST.browserTabIconUrl
    ),
    appleTouchIconUrl: sanitizeExperienceHref(
      iconRaw.appleTouchIconUrl,
      DEFAULT_ICONOGRAPHY_MANIFEST.appleTouchIconUrl
    ),
    pwaIcon192Url: sanitizeExperienceHref(
      iconRaw.pwaIcon192Url,
      DEFAULT_ICONOGRAPHY_MANIFEST.pwaIcon192Url
    ),
    pwaIcon512Url: sanitizeExperienceHref(
      iconRaw.pwaIcon512Url,
      DEFAULT_ICONOGRAPHY_MANIFEST.pwaIcon512Url
    ),
    socialShareImageUrl: sanitizeExperienceHref(
      iconRaw.socialShareImageUrl ?? row.default_og_image_url,
      DEFAULT_ICONOGRAPHY_MANIFEST.socialShareImageUrl
    ),
    defaultOgImageUrl: sanitizeExperienceHref(
      iconRaw.defaultOgImageUrl ?? row.default_og_image_url,
      DEFAULT_ICONOGRAPHY_MANIFEST.defaultOgImageUrl
    ),
    cacheVersion:
      typeof iconRaw.cacheVersion === 'number' && iconRaw.cacheVersion >= 1
        ? iconRaw.cacheVersion
        : 1,
  };

  const colorTokens: ExperienceBrandColorTokens = {
    ...DEFAULT_BRAND_COLOR_TOKENS,
    ...(asRecord(row.color_tokens) as Partial<ExperienceBrandColorTokens>),
  };

  const typographyTokens: ExperienceBrandTypographyTokens = {
    ...DEFAULT_BRAND_TYPOGRAPHY_TOKENS,
    ...(asRecord(row.typography_tokens) as Partial<ExperienceBrandTypographyTokens>),
  };

  const componentGuidelines: ExperienceComponentGuidelines = {
    ...DEFAULT_COMPONENT_GUIDELINES,
    ...(asRecord(row.component_guidelines) as Partial<ExperienceComponentGuidelines>),
  };

  return {
    brandName: asString(row.brand_name, DEFAULT_BRAND_SETTINGS.brandName),
    wordmarkPrefix: asString(row.wordmark_prefix, DEFAULT_BRAND_SETTINGS.wordmarkPrefix),
    wordmarkSub: asString(row.wordmark_sub, DEFAULT_BRAND_SETTINGS.wordmarkSub),
    tagline: asString(row.tagline, DEFAULT_BRAND_SETTINGS.tagline),
    description: asString(row.description, DEFAULT_BRAND_SETTINGS.description),
    logoLightUrl: logoSystem.lightLogoUrl ?? asNullableString(row.logo_light_url),
    logoDarkUrl: logoSystem.darkLogoUrl ?? asNullableString(row.logo_dark_url),
    faviconUrl: iconographyManifest.faviconUrl ?? asNullableString(row.favicon_url),
    defaultTimezone: asString(row.default_timezone, 'Africa/Accra'),
    logoSystem,
    iconographyManifest,
    colorTokens,
    typographyTokens,
    componentGuidelines,
    brandVoiceGuidelines,
    socialLinks,
    legalLinks,
    defaultSeoTitle: asString(row.default_seo_title, DEFAULT_BRAND_SETTINGS.defaultSeoTitle),
    defaultSeoDescription: asString(
      row.default_seo_description,
      DEFAULT_BRAND_SETTINGS.defaultSeoDescription
    ),
    defaultOgImageUrl: asNullableString(row.default_og_image_url),
    draftPayload: draftRaw as Partial<ExperienceBrandPayload> | null,
    status: asString(row.status, 'published') as ExperienceBrandSettingsRecord['status'],
    approvedBy: asNullableString(row.approved_by),
    approvedAt: asNullableString(row.approved_at),
    publishedAt: asNullableString(row.published_at),
    reviewStage: asString(row.review_stage, 'approved') as ExperienceReviewStage,
    submittedBy: asNullableString(row.submitted_by),
    submittedAt: asNullableString(row.submitted_at),
    reviewedBy: asNullableString(row.reviewed_by),
    reviewedAt: asNullableString(row.reviewed_at),
    publishedBy: asNullableString(row.published_by),
    approvalNotes: asString(row.approval_notes),
    currentVersion: Number(row.current_version ?? 1),
    updatedBy: asNullableString(row.updated_by),
    updatedAt: asString(row.updated_at, DEFAULT_BRAND_SETTINGS.updatedAt),
  };
}

function mapTemplate(row: Record<string, unknown>): ExperienceTemplateRecord {
  const blueprint = Array.isArray(row.sections_blueprint)
    ? row.sections_blueprint.map((item) => {
        const obj = asRecord(item);
        return {
          sectionKey: asString(obj.sectionKey || obj.section_key || 'section'),
          sectionType: asString(
            obj.sectionType || obj.section_type || 'rich_content'
          ) as ExperienceSectionRecord['sectionType'],
          title: asString(obj.title || 'Section'),
          isVisible: obj.isVisible !== false,
          content: asRecord(obj.content),
          motionConfig: asRecord(obj.motionConfig) as ExperienceSectionMotionConfig,
        };
      })
    : [];

  return {
    id: asString(row.id),
    slug: asString(row.slug),
    name: asString(row.name),
    category: asString(row.category, 'landing') as ExperienceTemplateRecord['category'],
    description: asString(row.description),
    thumbnailUrl: asNullableString(row.thumbnail_url),
    sectionsBlueprint: blueprint,
    recommendedThemeSlug: asNullableString(row.recommended_theme_slug),
    isSystem: Boolean(row.is_system),
    isArchived: Boolean(row.is_archived ?? false),
    createdBy: asNullableString(row.created_by),
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

function mapVersion(row: Record<string, unknown>): ExperienceVersionRecord {
  return {
    id: asString(row.id),
    entityType: asString(row.entity_type, 'page') as ExperienceVersionRecord['entityType'],
    entityId: asString(row.entity_id),
    versionNumber: Number(row.version_number ?? 1),
    workflowStatus: asString(row.workflow_status, 'draft') as ExperienceVersionStatus,
    snapshot: asRecord(row.snapshot),
    previousSnapshot: row.previous_snapshot ? asRecord(row.previous_snapshot) : null,
    changeSummary: asString(row.change_summary),
    approvedBy: asNullableString(row.approved_by),
    approvedAt: asNullableString(row.approved_at),
    publishedAt: asNullableString(row.published_at),
    createdBy: asNullableString(row.created_by),
    createdAt: asString(row.created_at),
  };
}

/**
 * Enforces BRIELLE's unified Experience Governance Persona & Role-Based Access matrix
 * before mutating any Experience resource. Fails closed on missing/insufficient persona rights.
 */
export async function assertActorExperienceCapability(params: {
  userId: string;
  roles: readonly AppRole[];
  capability: ExperienceCapability;
}): Promise<void> {
  const supabase = db();
  let assignedPersona: ExperienceCapability extends never ? never : ReturnType<typeof isValidExperienceRolePersona> extends boolean ? Parameters<typeof canGovernancePersonaPerform>[0]['assignedPersona'] : null = null;

  if (supabase) {
    const { data } = await supabase
      .from('experience_role_assignments')
      .select('persona')
      .eq('user_id', params.userId)
      .maybeSingle();
    const rawPersona = (data as Record<string, unknown> | null)?.persona;
    if (isValidExperienceRolePersona(rawPersona)) {
      assignedPersona = rawPersona;
    }
  }

  if (
    !canGovernancePersonaPerform({
      roles: params.roles,
      assignedPersona,
      capability: params.capability,
    })
  ) {
    throw new ExperienceError(
      `Your assigned governance role does not permit "${params.capability}".`,
      403,
      'PERSONA_FORBIDDEN'
    );
  }
}

function mapAudit(row: Record<string, unknown>): ExperienceAuditRecord {
  return {
    id: asString(row.id),
    actorId: asNullableString(row.actor_id),
    entityType: asString(row.entity_type, 'page') as ExperienceAuditRecord['entityType'],
    entityId: asString(row.entity_id),
    action: asString(row.action),
    fromStatus: asNullableString(row.from_status),
    toStatus: asNullableString(row.to_status),
    details: asRecord(row.details),
    createdAt: asString(row.created_at),
  };
}

export function invalidateExperienceCaches(routePath?: string | null): void {
  try {
    revalidateTag('experience-storefront', { expire: 0 });
    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/manifest.webmanifest');
    revalidatePath('/menu');
    revalidatePath('/about');
    revalidatePath('/order');
    revalidatePath('/reviews');
    revalidatePath('/contact');
    revalidatePath('/sitemap.xml');
    if (routePath && routePath.startsWith('/')) {
      revalidatePath(routePath);
    }
  } catch {
    // No-op when invoked outside a Next.js request lifecycle (e.g. unit scripts)
  }
}

async function insertAudit(
  supabase: SupabaseClient,
  entry: {
    actorId: string | null;
    entityType: ExperienceAuditRecord['entityType'];
    entityId: string;
    action: string;
    fromStatus?: string | null;
    toStatus?: string | null;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  await supabase.from('experience_audit_log').insert({
    actor_id: entry.actorId,
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    action: entry.action,
    from_status: entry.fromStatus ?? null,
    to_status: entry.toStatus ?? null,
    details: entry.details ?? {},
  });

  await recordSecurityAudit(`experience.${entry.entityType}.${entry.action}`, {
    actorId: entry.actorId,
    details: {
      entityId: entry.entityId,
      fromStatus: entry.fromStatus ?? null,
      toStatus: entry.toStatus ?? null,
      ...(entry.details ?? {}),
    },
  });
}

async function insertVersionSnapshot(
  supabase: SupabaseClient,
  params: {
    entityType: ExperienceVersionRecord['entityType'];
    entityId: string;
    versionNumber: number;
    workflowStatus: ExperienceVersionStatus;
    snapshot: Record<string, unknown>;
    previousSnapshot?: Record<string, unknown> | null;
    changeSummary: string;
    approvedBy?: string | null;
    approvedAt?: string | null;
    publishedAt?: string | null;
    createdBy: string | null;
  }
): Promise<void> {
  let previousState = params.previousSnapshot ?? null;
  if (!previousState && params.versionNumber > 1) {
    const { data: prevVer } = await supabase
      .from('experience_versions')
      .select('snapshot')
      .eq('entity_type', params.entityType)
      .eq('entity_id', params.entityId)
      .order('version_number', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (prevVer && (prevVer as Record<string, unknown>).snapshot) {
      previousState = asRecord((prevVer as Record<string, unknown>).snapshot);
    }
  }

  await supabase.from('experience_versions').insert({
    entity_type: params.entityType,
    entity_id: params.entityId,
    version_number: params.versionNumber,
    workflow_status: params.workflowStatus,
    snapshot: params.snapshot,
    previous_snapshot: previousState,
    change_summary: params.changeSummary,
    approved_by: params.approvedBy ?? null,
    approved_at: params.approvedAt ?? null,
    published_at: params.publishedAt ?? null,
    created_by: params.createdBy,
  });
}

/**
 * Lazily promotes scheduled experience records whose start time has arrived and
 * automatically archives records whose expiry timestamp has elapsed.
 */
export async function syncScheduledExperienceStates(): Promise<boolean> {
  const supabase = db();
  if (!supabase) return false;

  const now = new Date();
  const nowIso = now.toISOString();
  let mutated = false;

  try {
    // 1. Campaigns: auto-publish & auto-expire
    const { data: campRows } = await supabase
      .from('experience_campaigns')
      .select('*')
      .in('status', ['scheduled', 'published']);

    for (const row of (campRows ?? []) as Array<Record<string, unknown>>) {
      const id = asString(row.id);
      const status = asString(row.status);
      const approvedAt = asNullableString(row.approved_at);
      const scheduledPublishAt = asNullableString(row.scheduled_publish_at);
      const expiresAt = asNullableString(row.expires_at);

      if (isExpiredExperienceRecord({ status, expiresAt }, now)) {
        await supabase
          .from('experience_campaigns')
          .update({ status: 'archived' })
          .eq('id', id);
        await insertAudit(supabase, {
          actorId: null,
          entityType: 'campaign',
          entityId: id,
          action: 'auto_expired',
          fromStatus: status,
          toStatus: 'archived',
          details: { slug: asString(row.slug), expiresAt },
        });
        mutated = true;
      } else if (
        row.auto_activate !== false &&
        isReadyForScheduledPublication(
          { status, approvedAt, scheduledPublishAt, expiresAt },
          now
        )
      ) {
        await supabase
          .from('experience_campaigns')
          .update({ status: 'published', published_at: nowIso })
          .eq('id', id);
        await insertAudit(supabase, {
          actorId: null,
          entityType: 'campaign',
          entityId: id,
          action: 'auto_scheduled_publish',
          fromStatus: 'scheduled',
          toStatus: 'published',
          details: { slug: asString(row.slug), scheduledPublishAt },
        });
        mutated = true;
      }
    }

    // 2. Pages: auto-publish & auto-expire
    const { data: pageRows } = await supabase
      .from('experience_pages')
      .select('*')
      .in('status', ['scheduled', 'published']);

    for (const row of (pageRows ?? []) as Array<Record<string, unknown>>) {
      const id = asString(row.id);
      const status = asString(row.status);
      const routePath = asString(row.route_path, '/');
      const approvedAt = asNullableString(row.approved_at);
      const scheduledPublishAt = asNullableString(row.scheduled_publish_at);
      const expiresAt = asNullableString(row.expires_at);

      if (isExpiredExperienceRecord({ status, expiresAt }, now)) {
        await supabase
          .from('experience_pages')
          .update({ status: 'archived' })
          .eq('id', id);
        await insertAudit(supabase, {
          actorId: null,
          entityType: 'page',
          entityId: id,
          action: 'auto_expired',
          fromStatus: status,
          toStatus: 'archived',
          details: { routePath, expiresAt },
        });
        mutated = true;
      } else if (
        row.auto_activate !== false &&
        isReadyForScheduledPublication(
          { status, approvedAt, scheduledPublishAt, expiresAt },
          now
        )
      ) {
        await supabase
          .from('experience_pages')
          .update({ status: 'archived' })
          .eq('route_path', routePath)
          .eq('status', 'published')
          .neq('id', id);

        await supabase
          .from('experience_pages')
          .update({ status: 'published', published_at: nowIso })
          .eq('id', id);

        await insertAudit(supabase, {
          actorId: null,
          entityType: 'page',
          entityId: id,
          action: 'auto_scheduled_publish',
          fromStatus: 'scheduled',
          toStatus: 'published',
          details: { routePath, scheduledPublishAt },
        });
        mutated = true;
      }
    }

    // 3. Themes: auto-publish/expire (seasonal theme expiry falls back to flagship theme)
    const { data: themeRows } = await supabase
      .from('experience_themes')
      .select('*')
      .in('status', ['scheduled', 'published']);

    for (const row of (themeRows ?? []) as Array<Record<string, unknown>>) {
      const id = asString(row.id);
      const status = asString(row.status);
      const approvedAt = asNullableString(row.approved_at);
      const scheduledPublishAt = asNullableString(row.scheduled_publish_at);
      const expiresAt = asNullableString(row.expires_at);

      if (isExpiredExperienceRecord({ status, expiresAt }, now)) {
        const wasActive = Boolean(row.is_active);
        await supabase
          .from('experience_themes')
          .update({ status: 'archived', is_active: false })
          .eq('id', id);

        if (wasActive) {
          await supabase
            .from('experience_themes')
            .update({ is_active: true })
            .eq('slug', 'brielle-obsidian-emerald')
            .eq('status', 'published');
        }

        await insertAudit(supabase, {
          actorId: null,
          entityType: 'theme',
          entityId: id,
          action: 'auto_expired',
          fromStatus: status,
          toStatus: 'archived',
          details: { slug: asString(row.slug), wasActive },
        });
        mutated = true;
      } else if (
        row.auto_activate !== false &&
        isReadyForScheduledPublication(
          { status, approvedAt, scheduledPublishAt, expiresAt },
          now
        )
      ) {
        await supabase.from('experience_themes').update({ is_active: false }).neq('id', id);
        await supabase
          .from('experience_themes')
          .update({ status: 'published', published_at: nowIso, is_active: true })
          .eq('id', id);
        await insertAudit(supabase, {
          actorId: null,
          entityType: 'theme',
          entityId: id,
          action: 'auto_scheduled_publish',
          fromStatus: 'scheduled',
          toStatus: 'published',
          details: { slug: asString(row.slug), scheduledPublishAt },
        });
        mutated = true;
      }
    }

    // 4. Page Sections: section-level scheduled launch & auto-expiry
    const { data: sectionRows } = await supabase
      .from('experience_sections')
      .select('*')
      .in('status', ['scheduled', 'published']);

    for (const secRow of (sectionRows ?? []) as Array<Record<string, unknown>>) {
      const secId = asString(secRow.id);
      const secStatus = asString(secRow.status);
      const secStart = asNullableString(secRow.scheduled_publish_at);
      const secEnd = asNullableString(secRow.expires_at);

      if (isExpiredExperienceRecord({ status: secStatus, expiresAt: secEnd }, now)) {
        await supabase
          .from('experience_sections')
          .update({ status: 'archived', archived_at: nowIso })
          .eq('id', secId);
        await insertAudit(supabase, {
          actorId: null,
          entityType: 'section',
          entityId: secId,
          action: 'auto_expired',
          fromStatus: secStatus,
          toStatus: 'archived',
          details: { sectionKey: asString(secRow.section_key), expiresAt: secEnd },
        });
        mutated = true;
      } else if (
        secStatus === 'scheduled' &&
        secStart &&
        Date.parse(secStart) <= now.getTime() &&
        (!secEnd || Date.parse(secEnd) > now.getTime())
      ) {
        await supabase
          .from('experience_sections')
          .update({ status: 'published' })
          .eq('id', secId);
        await insertAudit(supabase, {
          actorId: null,
          entityType: 'section',
          entityId: secId,
          action: 'auto_scheduled_publish',
          fromStatus: 'scheduled',
          toStatus: 'published',
          details: { sectionKey: asString(secRow.section_key), scheduledPublishAt: secStart },
        });
        mutated = true;
      }
    }

    // 5. Staged Page Drafts: auto-publish scheduled draft updates on live pages
    const { data: stagedRows } = await supabase
      .from('experience_pages')
      .select('*')
      .eq('status', 'published')
      .eq('draft_status', 'scheduled');

    for (const staged of (stagedRows ?? []) as Array<Record<string, unknown>>) {
      const stagedId = asString(staged.id);
      const dApprovedAt = asNullableString(staged.draft_approved_at);
      const dStart = asNullableString(staged.draft_scheduled_publish_at);
      const dEnd = asNullableString(staged.draft_expires_at);
      if (
        dApprovedAt &&
        dStart &&
        Date.parse(dStart) <= now.getTime() &&
        (!dEnd || Date.parse(dEnd) > now.getTime())
      ) {
        const mapped = mapPage(staged, []);
        if (mapped.draftPayload) {
          const nextVer = mapped.currentVersion + 1;
          await commitPageDraftToLive(
            supabase,
            mapped,
            mapped.draftPayload,
            null,
            nowIso,
            nextVer
          );
          await insertAudit(supabase, {
            actorId: null,
            entityType: 'page',
            entityId: stagedId,
            action: 'auto_scheduled_publish_draft',
            fromStatus: 'scheduled',
            toStatus: 'published',
            details: { routePath: mapped.routePath, version: nextVer },
          });
          mutated = true;
        }
      }
    }

    if (mutated) {
      invalidateExperienceCaches();
    }
    return mutated;
  } catch {
    return false;
  }
}

const BACKGROUND_SYNC_INTERVAL_MS = 60_000;
let lastBackgroundSyncAt = 0;
let backgroundSyncInFlight: Promise<boolean> | null = null;

function triggerThrottledScheduleSync(): void {
  const nowMs = Date.now();
  if (backgroundSyncInFlight || nowMs - lastBackgroundSyncAt < BACKGROUND_SYNC_INTERVAL_MS) {
    return;
  }
  lastBackgroundSyncAt = nowMs;
  backgroundSyncInFlight = syncScheduledExperienceStates()
    .catch(() => false)
    .finally(() => {
      backgroundSyncInFlight = null;
    });
}

async function loadStorefrontExperienceUncached(
  routePath = '/'
): Promise<StorefrontExperiencePayload> {
  const supabase = db();
  const fallback = getDefaultStorefrontExperience(routePath);
  if (!supabase) return fallback;

  try {
    const now = new Date();
      const [pageRes, themeRes, brandRes, campaignRes, mediaRes] = await Promise.all([
        supabase
          .from('experience_pages')
          .select('*')
          .eq('route_path', routePath)
          .eq('status', 'published')
          .order('published_at', { ascending: false })
          .limit(5),
        supabase
          .from('experience_themes')
          .select('*')
          .eq('status', 'published')
          .order('is_active', { ascending: false })
          .limit(5),
        supabase
          .from('experience_brand_settings')
          .select('*')
          .eq('id', true)
          .maybeSingle(),
        supabase
          .from('experience_campaigns')
          .select('*')
          .eq('status', 'published')
          .order('priority', { ascending: true }),
        supabase
          .from('experience_media_assets')
          .select('*')
          .eq('is_archived', false)
          .order('updated_at', { ascending: false })
          .limit(40),
      ]);

      if (pageRes.error && isMissingSchemaError(pageRes.error)) {
        return fallback;
      }

      const publishedPages = (pageRes.data ?? [])
        .map((row) => mapPage(row as Record<string, unknown>, []))
        .filter((page) => isWithinPublicationWindow(page, now));

      const matchedPage = publishedPages[0] ?? null;
      let resolvedPage = matchedPage ?? fallback.page;

      if (matchedPage) {
        const { data: sectionRows } = await supabase
          .from('experience_sections')
          .select('*')
          .eq('page_id', matchedPage.id)
          .eq('is_visible', true)
          .order('sort_order', { ascending: true });

        const mappedSections = Array.isArray(sectionRows)
          ? sectionRows
              .map((row) => mapSection(row as Record<string, unknown>))
              .filter((sec) => isSectionActiveLive(sec, now))
          : [];
        resolvedPage = {
          ...matchedPage,
          sections:
            mappedSections.length > 0 || matchedPage.sections.length > 0
              ? mappedSections
              : fallback.page.sections,
          draftPayload: null,
          draftStatus: 'none',
          draftApprovedBy: null,
          draftApprovedAt: null,
          draftScheduledPublishAt: null,
          draftExpiresAt: null,
          draftUpdatedAt: null,
          hasUnpublishedDraft: false,
        };
      }

      const validThemes = (themeRes.data ?? [])
        .map((row) => mapTheme(row as Record<string, unknown>))
        .filter((theme) => isWithinPublicationWindow(theme, now))
        .map((theme) => ({
          ...theme,
          draftPayload: null,
          hasUnpublishedDraft: false,
          draftUpdatedAt: null,
        }));

      const allCampaignsMapped = (campaignRes.data ?? []).map((row) =>
        mapCampaign(row as Record<string, unknown>)
      );

      const resolvedPublicity =
        brandRes.data && 'publicity_settings' in (brandRes.data as Record<string, unknown>)
          ? normalizePublicitySettings((brandRes.data as Record<string, unknown>).publicity_settings)
          : fallback.publicitySettings;

      const orchestrationRes = resolveCampaignOrchestration({
        campaigns: allCampaignsMapped,
        publicitySettings: resolvedPublicity,
        routePath,
        now,
      });

      const resolvedThemeRes = resolveEffectiveStorefrontTheme({
        validPublishedThemes: validThemes,
        pageThemeId: resolvedPage.themeId,
        activeCampaigns: allCampaignsMapped
          .filter((campaign) => isWithinPublicationWindow(campaign, now))
          .filter((campaign) => campaign.coordinatedPlacements?.autoActivateTheme !== false),
        fallbackDefault: fallback.theme,
        now,
      });
      const activeTheme = resolvedThemeRes.winningTheme;

      const brandRow = brandRes.data ? mapBrand(brandRes.data as Record<string, unknown>) : null;
      const resolvedBrand: ExperienceBrandSettingsRecord =
        brandRow && brandRow.publishedAt && brandRow.approvedAt
          ? {
              ...brandRow,
              draftPayload: null,
              approvedBy: null,
              updatedBy: null,
            }
          : fallback.brand;

      const rawMotion =
        brandRes.data && 'motion_settings' in (brandRes.data as Record<string, unknown>)
          ? normalizeMotionSettings((brandRes.data as Record<string, unknown>).motion_settings)
          : fallback.motionSettings;

      // Public storefront must never expose unpublished motion drafts
      const baseMotion: ExperienceMotionEngineSettings = {
        ...rawMotion,
        draftSettings: null,
        hasUnpublishedDraft: false,
        draftUpdatedAt: null,
      };

      const resolvedMotion: ExperienceMotionEngineSettings =
        orchestrationRes.videoConfig && orchestrationRes.videoConfig.enabled
          ? {
              ...baseMotion,
              mediaBindings: {
                ...baseMotion.mediaBindings,
                heroDesktopVideoUrl:
                  orchestrationRes.videoConfig.heroDesktopVideoUrl ||
                  baseMotion.mediaBindings.heroDesktopVideoUrl,
                heroMobileVideoUrl:
                  orchestrationRes.videoConfig.heroMobileVideoUrl ||
                  baseMotion.mediaBindings.heroMobileVideoUrl,
                heroPosterUrl:
                  orchestrationRes.videoConfig.heroPosterUrl ||
                  baseMotion.mediaBindings.heroPosterUrl,
              },
            }
          : baseMotion;

      // Apply orchestrated Hero Override transiently (never mutating saved page sections)
      if (
        routePath === '/' &&
        orchestrationRes.heroOverride &&
        orchestrationRes.heroOverride.enabled
      ) {
        const heroOv = orchestrationRes.heroOverride;
        resolvedPage = {
          ...resolvedPage,
          sections: resolvedPage.sections.map((sec) => {
            if (sec.sectionType !== 'hero') return sec;
            return {
              ...sec,
              content: {
                ...sec.content,
                ...(heroOv.eyebrow ? { eyebrow: heroOv.eyebrow } : {}),
                ...(heroOv.headlineLine1 ? { headingLine1: heroOv.headlineLine1 } : {}),
                ...(heroOv.headlineHighlight
                  ? { headingHighlight: heroOv.headlineHighlight }
                  : {}),
                ...(heroOv.subtitle ? { subtitle: heroOv.subtitle } : {}),
                ...(heroOv.ctaLabel ? { primaryCtaLabel: heroOv.ctaLabel } : {}),
                ...(heroOv.ctaHref ? { primaryCtaHref: heroOv.ctaHref } : {}),
                ...(heroOv.imageUrl ? { primaryMediaUrl: heroOv.imageUrl } : {}),
              },
            };
          }),
        };
      }

      const activeCampaigns = orchestrationRes.rankedCampaigns.map((campaign) => ({
        ...campaign,
        approvedBy: null,
        createdBy: null,
        updatedBy: null,
      }));

      const activeScheduledMedia = (mediaRes.data ?? [])
        .map((row) => mapMedia(row as Record<string, unknown>))
        .filter((asset) => {
          const startsAt = asset.scheduledStartAt ? Date.parse(asset.scheduledStartAt) : null;
          const endsAt = asset.scheduledEndAt ? Date.parse(asset.scheduledEndAt) : null;
          if (!startsAt && !endsAt) return false;
          if (startsAt && startsAt > now.getTime()) return false;
          if (endsAt && endsAt <= now.getTime()) return false;
          return true;
        })
        .map((asset) => ({ ...asset, createdBy: null }));

      return {
        page: {
          ...resolvedPage,
          approvedBy: null,
          createdBy: null,
          updatedBy: null,
        },
        pageFound: Boolean(matchedPage),
        theme: {
          ...activeTheme,
          approvedBy: null,
          createdBy: null,
          draftPayload: null,
          hasUnpublishedDraft: false,
          draftUpdatedAt: null,
        },
        themeResolution: {
          winningTier: resolvedThemeRes.winningTier,
          themeSlug: activeTheme.slug,
          conflictPreventedCount:
            resolvedThemeRes.conflictPreventedCount + orchestrationRes.conflicts.length,
        },
        brand: resolvedBrand,
        motionSettings: resolvedMotion,
        publicitySettings: resolvedPublicity,
        activeScheduledMedia,
        activeCampaigns,
        orchestration: {
          winningCampaignId: orchestrationRes.winningCampaign?.id ?? null,
          heroOverride: orchestrationRes.heroOverride,
          landingPromo: orchestrationRes.landingPromo,
          videoConfig: orchestrationRes.videoConfig,
          featuredProductSlugs: orchestrationRes.featuredProductSlugs,
          conflictCount: orchestrationRes.conflicts.length,
        },
        source: 'database',
      };
    } catch {
      return fallback;
    }
}

const getCachedStorefrontExperience = unstable_cache(
  async (routePath: string) => loadStorefrontExperienceUncached(routePath),
  ['brielle-storefront-experience-v1'],
  {
    revalidate: 30,
    tags: ['experience-storefront'],
  }
);

/**
 * Loads the currently published, schedule-valid Storefront Experience bundle
 * for SSR rendering on `/` and customer routes. Uses Next.js tagged data caching
 * (invalidated immediately on publish/rollback) and non-blocking throttled schedule sync,
 * falling back cleanly to defaults if migration tables are missing or empty.
 */
export const getStorefrontExperience = cache(
  async (routePath = '/'): Promise<StorefrontExperiencePayload> => {
    triggerThrottledScheduleSync();
    try {
      return await getCachedStorefrontExperience(routePath);
    } catch {
      return await loadStorefrontExperienceUncached(routePath);
    }
  }
);

export async function listPublishedCustomPagesForSitemap(): Promise<
  Array<{ routePath: string; updatedAt: string; ogImageUrl: string | null }>
> {
  const supabase = db();
  if (!supabase) return [];
  try {
    const now = new Date();
    const { data, error } = await supabase
      .from('experience_pages')
      .select('route_path,updated_at,published_at,approved_at,scheduled_publish_at,expires_at,og_image_url,status,page_type')
      .eq('page_type', 'custom')
      .eq('status', 'published');
    if (error || !data) return [];

    return (data as Array<Record<string, unknown>>)
      .map((row) => ({
        routePath: asString(row.route_path),
        updatedAt: asString(row.updated_at || row.published_at || new Date().toISOString()),
        ogImageUrl: asNullableString(row.og_image_url),
        status: asString(row.status),
        approvedAt: asNullableString(row.approved_at),
        publishedAt: asNullableString(row.published_at),
        scheduledPublishAt: asNullableString(row.scheduled_publish_at),
        expiresAt: asNullableString(row.expires_at),
      }))
      .filter(
        (item) =>
          item.routePath.startsWith('/collections/') &&
          !isProtectedSystemRoutePath(item.routePath) &&
          isWithinPublicationWindow(item, now)
      )
      .map(({ routePath, updatedAt, ogImageUrl }) => ({
        routePath,
        updatedAt,
        ogImageUrl,
      }));
  } catch {
    return [];
  }
}

export async function listExperiencePages(): Promise<{
  pages: ExperiencePageRecord[];
  schemaReady: boolean;
}> {
  const supabase = db();
  if (!supabase) return { pages: [], schemaReady: false };

  await syncScheduledExperienceStates();

  const { data: pageRows, error } = await supabase
    .from('experience_pages')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    if (isMissingSchemaError(error)) return { pages: [], schemaReady: false };
    throw new ExperienceError('Failed to load experience pages', 500);
  }

  const ids = (pageRows ?? []).map((r) => asString((r as Record<string, unknown>).id));
  let sectionsByPage = new Map<string, ExperienceSectionRecord[]>();

  if (ids.length > 0) {
    const { data: secRows } = await supabase
      .from('experience_sections')
      .select('*')
      .in('page_id', ids)
      .order('sort_order', { ascending: true });

    sectionsByPage = new Map<string, ExperienceSectionRecord[]>();
    for (const sec of (secRows ?? []) as Array<Record<string, unknown>>) {
      const mapped = mapSection(sec);
      const list = sectionsByPage.get(mapped.pageId) ?? [];
      list.push(mapped);
      sectionsByPage.set(mapped.pageId, list);
    }
  }

  const pages = (pageRows ?? []).map((row) => {
    const rec = row as Record<string, unknown>;
    return mapPage(rec, sectionsByPage.get(asString(rec.id)) ?? []);
  });

  return { pages, schemaReady: true };
}

export async function getExperiencePageById(id: string): Promise<ExperiencePageRecord | null> {
  const supabase = db();
  if (!supabase) return null;

  const { data: pageRow, error } = await supabase
    .from('experience_pages')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error || !pageRow) return null;

  const { data: secRows } = await supabase
    .from('experience_sections')
    .select('*')
    .eq('page_id', id)
    .order('sort_order', { ascending: true });

  return mapPage(
    pageRow as Record<string, unknown>,
    (secRows ?? []).map((r) => mapSection(r as Record<string, unknown>))
  );
}

export async function createExperiencePage(
  input: z.infer<typeof experiencePageCreateSchema>,
  actorId: string
): Promise<ExperiencePageRecord> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const normalizedRoute = normalizeExperienceRoutePath(input.routePath);
  if (isProtectedSystemRoutePath(normalizedRoute)) {
    throw new ExperienceError(
      'Protected system, checkout, authentication, admin, payment, and legal routes cannot be managed by the CMS.',
      403,
      'PROTECTED_ROUTE'
    );
  }

  let starterSections: Array<{
    sectionKey: string;
    sectionType: ExperienceSectionRecord['sectionType'];
    title: string;
    sortOrder: number;
    isVisible: boolean;
    content: Record<string, unknown>;
    motionConfig: Record<string, unknown>;
  }> = [
    {
      sectionKey: 'hero',
      sectionType: 'hero',
      title: 'Page Hero Banner',
      sortOrder: 1,
      isVisible: true,
      content: {
        eyebrow: 'BRIELLE JUICI PRESS',
        headingLine1: input.title,
        headingHighlight: 'Cold-Pressed Freshness',
        subtitle: input.summary || '100% cold-pressed fruit crafted daily in Accra.',
        primaryCtaLabel: 'Explore Menu',
        primaryCtaHref: '/menu',
        primaryMediaUrl: '/images/hero-bottles.png',
        primaryMediaAlt: input.title,
      },
      motionConfig: { entrancePreset: 'cinematic', respectReducedMotion: true },
    },
    {
      sectionKey: 'closing_cta',
      sectionType: 'closing_cta',
      title: 'Closing Action Band',
      sortOrder: 2,
      isVisible: true,
      content: {
        eyebrow: 'Pressed Daily',
        heading: 'Order chilled bottles today',
        headingHighlight: '',
        subtitle: 'Zero added sugar. Zero added water.',
        primaryCtaLabel: 'Order Now',
        primaryCtaHref: '/menu',
      },
      motionConfig: { entrancePreset: 'subtle', respectReducedMotion: true },
    },
  ];

  if (input.templateId) {
    const { data: tpl } = await supabase
      .from('experience_templates')
      .select('*')
      .eq('id', input.templateId)
      .maybeSingle();

    if (tpl) {
      const mappedTpl = mapTemplate(tpl as Record<string, unknown>);
      if (mappedTpl.sectionsBlueprint.length > 0) {
        starterSections = mappedTpl.sectionsBlueprint.map((item, idx) => ({
          sectionKey: item.sectionKey,
          sectionType: item.sectionType,
          title: item.title,
          sortOrder: idx + 1,
          isVisible: item.isVisible,
          content: item.content ?? {},
          motionConfig: (item.motionConfig as Record<string, unknown>) ?? {
            entrancePreset: 'subtle',
            respectReducedMotion: true,
          },
        }));
      }
    }
  }

  const { data: inserted, error } = await supabase
    .from('experience_pages')
    .insert({
      slug: input.slug,
      title: input.title,
      route_path: normalizedRoute,
      page_type: input.pageType,
      layout_preset: input.layoutPreset,
      summary: input.summary,
      seo_title: input.seoTitle || input.title,
      seo_description: input.seoDescription || input.summary,
      og_image_url: input.ogImageUrl ?? null,
      canonical_url: input.canonicalUrl ?? null,
      keywords: input.keywords,
      template_id: input.templateId ?? null,
      theme_id: input.themeId ?? null,
      status: 'draft',
      requires_high_impact_approval: input.requiresHighImpactApproval,
      created_by: actorId,
      updated_by: actorId,
      current_version: 1,
    })
    .select('*')
    .single();

  if (error || !inserted) {
    if (String((error as { code?: unknown })?.code ?? '') === '23505') {
      throw new ExperienceError('A page with this slug already exists.', 409, 'DUPLICATE_SLUG');
    }
    throw new ExperienceError('Failed to create experience page', 500);
  }

  const pageId = asString((inserted as Record<string, unknown>).id);
  const { data: createdSections } = await supabase
    .from('experience_sections')
    .insert(
      starterSections.map((s) => ({
        page_id: pageId,
        section_key: s.sectionKey,
        section_type: s.sectionType,
        title: s.title,
        sort_order: s.sortOrder,
        is_visible: s.isVisible,
        content: sanitizeSectionContentRecord(s.content),
        motion_config: s.motionConfig,
      }))
    )
    .select('*');

  const mappedPage = mapPage(
    inserted as Record<string, unknown>,
    (createdSections ?? []).map((r) => mapSection(r as Record<string, unknown>))
  );

  await insertVersionSnapshot(supabase, {
    entityType: 'page',
    entityId: pageId,
    versionNumber: 1,
    workflowStatus: 'draft',
    snapshot: mappedPage as unknown as Record<string, unknown>,
    changeSummary: 'Created draft page',
    createdBy: actorId,
  });

  await insertAudit(supabase, {
    actorId,
    entityType: 'page',
    entityId: pageId,
    action: 'create',
    toStatus: 'draft',
    details: { slug: input.slug, routePath: input.routePath },
  });

  return mappedPage;
}

function buildDraftPayloadFromPage(page: ExperiencePageRecord): ExperiencePageDraftPayload {
  if (page.hasUnpublishedDraft && page.draftPayload) {
    return {
      ...page.draftPayload,
      sections: page.draftPayload.sections
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder),
    };
  }
  return {
    title: page.title,
    routePath: page.routePath,
    summary: page.summary,
    seoTitle: page.seoTitle,
    seoDescription: page.seoDescription,
    ogImageUrl: page.ogImageUrl,
    canonicalUrl: page.canonicalUrl,
    keywords: page.keywords,
    themeId: page.themeId,
    layoutPreset: page.layoutPreset,
    requiresHighImpactApproval: page.requiresHighImpactApproval,
    sections: page.sections.slice().sort((a, b) => a.sortOrder - b.sortOrder),
  };
}

async function commitPageDraftToLive(
  supabase: SupabaseClient,
  existing: ExperiencePageRecord,
  draft: ExperiencePageDraftPayload,
  actorId: string | null,
  nowIso: string,
  nextVersion: number
): Promise<ExperiencePageRecord | null> {
  const existingIdsRes = await supabase
    .from('experience_sections')
    .select('id,section_key')
    .eq('page_id', existing.id);

  const existingByKey = new Map<string, string>();
  for (const r of (existingIdsRes.data ?? []) as Array<Record<string, unknown>>) {
    existingByKey.set(asString(r.section_key), asString(r.id));
  }

  const keepKeys = new Set(draft.sections.map((s) => s.sectionKey));
  const removeIds = Array.from(existingByKey.entries())
    .filter(([key]) => !keepKeys.has(key))
    .map(([, id]) => id);

  if (removeIds.length > 0) {
    await supabase.from('experience_sections').delete().in('id', removeIds);
  }

  if (draft.sections.length > 0) {
    const upsertRows = draft.sections.map((sec, idx) => {
      const existingId = existingByKey.get(sec.sectionKey);
      return {
        ...(existingId ? { id: existingId } : {}),
        page_id: existing.id,
        section_key: sec.sectionKey,
        section_type: sec.sectionType,
        title: sec.title,
        sort_order: idx + 1,
        is_visible: sec.isVisible,
        status: sec.status || 'published',
        scheduled_publish_at: sec.scheduledPublishAt ?? null,
        expires_at: sec.expiresAt ?? null,
        archived_at:
          sec.status === 'archived' ? sec.archivedAt ?? nowIso : null,
        content: sec.content,
        motion_config: sec.motionConfig ?? {},
      };
    });

    const { error: secErr } = await supabase
      .from('experience_sections')
      .upsert(upsertRows, { onConflict: 'page_id,section_key' });
    if (secErr) {
      throw new ExperienceError('Failed to publish page sections', 500);
    }
  }

  const { error: pageErr } = await supabase
    .from('experience_pages')
    .update({
      title: draft.title,
      route_path: draft.routePath,
      summary: draft.summary,
      seo_title: draft.seoTitle,
      seo_description: draft.seoDescription,
      og_image_url: draft.ogImageUrl,
      canonical_url: draft.canonicalUrl,
      keywords: draft.keywords,
      theme_id: draft.themeId,
      layout_preset: draft.layoutPreset,
      requires_high_impact_approval: draft.requiresHighImpactApproval,
      status: 'published',
      approved_by: actorId ?? existing.approvedBy ?? existing.draftApprovedBy,
      approved_at: existing.draftApprovedAt ?? existing.approvedAt ?? nowIso,
      published_at: nowIso,
      current_version: nextVersion,
      updated_by: actorId ?? existing.updatedBy,
      draft_payload: null,
      draft_status: 'none',
      draft_approved_by: null,
      draft_approved_at: null,
      draft_scheduled_publish_at: null,
      draft_expires_at: null,
      draft_updated_at: null,
      has_unpublished_draft: false,
    })
    .eq('id', existing.id);

  if (pageErr) {
    throw new ExperienceError('Failed to commit draft to live page', 500);
  }

  return getExperiencePageById(existing.id);
}

export async function updateExperiencePageMeta(
  id: string,
  input: z.infer<typeof experiencePagePatchSchema>,
  actorId: string
): Promise<ExperiencePageRecord | null> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const existing = await getExperiencePageById(id);
  if (!existing) return null;

  const validatedRoutePath = input.routePath
    ? normalizeExperienceRoutePath(input.routePath)
    : undefined;
  if (validatedRoutePath) {
    if (isProtectedSystemRoutePath(validatedRoutePath)) {
      throw new ExperienceError(
        'Protected system, checkout, authentication, admin, payment, and legal routes cannot be managed by the CMS.',
        403,
        'PROTECTED_ROUTE'
      );
    }
    if (existing.routePath === '/' && validatedRoutePath !== '/') {
      throw new ExperienceError(
        'The primary landing/homepage route (/) is locked and cannot be moved.',
        400,
        'CORE_ROUTE_LOCKED'
      );
    }
  }

  const nowIso = new Date().toISOString();
  const nextVersion = existing.currentVersion + 1;

  // For already-published pages, stage edits strictly inside draft_payload so live storefront stays untouched
  if (existing.status === 'published') {
    const baseDraft = buildDraftPayloadFromPage(existing);
    const nextDraft: ExperiencePageDraftPayload = {
      ...baseDraft,
      title: input.title ?? baseDraft.title,
      routePath: validatedRoutePath ?? baseDraft.routePath,
      summary: input.summary ?? baseDraft.summary,
      seoTitle: input.seoTitle ?? baseDraft.seoTitle,
      seoDescription: input.seoDescription ?? baseDraft.seoDescription,
      ogImageUrl: input.ogImageUrl !== undefined ? input.ogImageUrl : baseDraft.ogImageUrl,
      canonicalUrl:
        input.canonicalUrl !== undefined ? input.canonicalUrl : baseDraft.canonicalUrl,
      keywords: input.keywords ?? baseDraft.keywords,
      themeId: input.themeId !== undefined ? input.themeId : baseDraft.themeId,
      layoutPreset: input.layoutPreset ?? baseDraft.layoutPreset,
      requiresHighImpactApproval:
        input.requiresHighImpactApproval ?? baseDraft.requiresHighImpactApproval,
    };

    const { error } = await supabase
      .from('experience_pages')
      .update({
        draft_payload: nextDraft,
        draft_status: 'draft',
        draft_approved_by: null,
        draft_approved_at: null,
        draft_updated_at: nowIso,
        has_unpublished_draft: true,
        current_version: nextVersion,
        updated_by: actorId,
      })
      .eq('id', id);

    if (error) {
      throw new ExperienceError('Failed to save isolated page draft', 500);
    }

    const updatedPage = await getExperiencePageById(id);
    if (updatedPage) {
      await insertVersionSnapshot(supabase, {
        entityType: 'page',
        entityId: id,
        versionNumber: nextVersion,
        workflowStatus: 'draft',
        snapshot: { ...updatedPage, ...nextDraft, status: 'draft' },
        changeSummary:
          input.changeSummary || 'Saved unpublished draft configuration & layout preset',
        createdBy: actorId,
      });
      await insertAudit(supabase, {
        actorId,
        entityType: 'page',
        entityId: id,
        action: 'save_draft_meta',
        fromStatus: existing.draftStatus,
        toStatus: 'draft',
        details: { slug: existing.slug, version: nextVersion },
      });
    }
    return updatedPage;
  }

  const updates: Record<string, unknown> = {
    updated_by: actorId,
  };
  if (input.title !== undefined) updates.title = input.title;
  if (validatedRoutePath !== undefined) updates.route_path = validatedRoutePath;
  if (input.layoutPreset !== undefined) updates.layout_preset = input.layoutPreset;
  if (input.summary !== undefined) updates.summary = input.summary;
  if (input.seoTitle !== undefined) updates.seo_title = input.seoTitle;
  if (input.seoDescription !== undefined) updates.seo_description = input.seoDescription;
  if (input.ogImageUrl !== undefined) updates.og_image_url = input.ogImageUrl;
  if (input.canonicalUrl !== undefined) updates.canonical_url = input.canonicalUrl;
  if (input.keywords !== undefined) updates.keywords = input.keywords;
  if (input.themeId !== undefined) updates.theme_id = input.themeId;
  if (input.requiresHighImpactApproval !== undefined) {
    updates.requires_high_impact_approval = input.requiresHighImpactApproval;
  }
  if (input.scheduledPublishAt !== undefined) updates.scheduled_publish_at = input.scheduledPublishAt;
  if (input.expiresAt !== undefined) updates.expires_at = input.expiresAt;

  updates.current_version = nextVersion;

  const { data: updatedRow, error } = await supabase
    .from('experience_pages')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !updatedRow) {
    throw new ExperienceError('Failed to save page settings', 500);
  }

  const nextPage = mapPage(updatedRow as Record<string, unknown>, existing.sections);
  await insertVersionSnapshot(supabase, {
    entityType: 'page',
    entityId: id,
    versionNumber: nextVersion,
    workflowStatus: nextPage.status,
    snapshot: nextPage as unknown as Record<string, unknown>,
    changeSummary: input.changeSummary || 'Updated page configuration & SEO metadata',
    createdBy: actorId,
  });

  await insertAudit(supabase, {
    actorId,
    entityType: 'page',
    entityId: id,
    action: 'update',
    fromStatus: existing.status,
    toStatus: nextPage.status,
    details: { slug: nextPage.slug, version: nextVersion },
  });

  return nextPage;
}

export async function saveExperiencePageSections(
  pageId: string,
  input: z.infer<typeof experienceSectionsBatchSchema>,
  actorId: string
): Promise<ExperiencePageRecord | null> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const existing = await getExperiencePageById(pageId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const nextVersion = existing.currentVersion + 1;

  const normalizedSections: ExperienceSectionRecord[] = input.sections.map((section, idx) => ({
    id: section.id ?? `draft-${idx + 1}`,
    pageId,
    sectionKey: section.sectionKey,
    sectionType: section.sectionType,
    title: section.title,
    sortOrder: idx + 1,
    isVisible: section.isVisible,
    status: section.status ?? 'published',
    scheduledPublishAt: section.scheduledPublishAt ?? null,
    expiresAt: section.expiresAt ?? null,
    archivedAt:
      section.status === 'archived' ? section.archivedAt ?? nowIso : null,
    content: sanitizeSectionContentRecord(section.content),
    motionConfig: section.motionConfig ?? {},
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  if (existing.status === 'published') {
    const baseDraft = buildDraftPayloadFromPage(existing);
    const nextDraft: ExperiencePageDraftPayload = {
      ...baseDraft,
      sections: normalizedSections,
    };

    const { error } = await supabase
      .from('experience_pages')
      .update({
        draft_payload: nextDraft,
        draft_status: 'draft',
        draft_approved_by: null,
        draft_approved_at: null,
        draft_updated_at: nowIso,
        has_unpublished_draft: true,
        current_version: nextVersion,
        updated_by: actorId,
      })
      .eq('id', pageId);

    if (error) {
      throw new ExperienceError('Failed to save isolated section draft', 500);
    }

    const updatedPage = await getExperiencePageById(pageId);
    if (updatedPage) {
      await insertVersionSnapshot(supabase, {
        entityType: 'page',
        entityId: pageId,
        versionNumber: nextVersion,
        workflowStatus: 'draft',
        snapshot: { ...updatedPage, ...nextDraft, status: 'draft' },
        changeSummary: input.changeSummary || 'Saved isolated section layout & motion draft',
        createdBy: actorId,
      });
      await insertAudit(supabase, {
        actorId,
        entityType: 'section',
        entityId: pageId,
        action: 'save_draft_sections',
        fromStatus: existing.draftStatus,
        toStatus: 'draft',
        details: { sectionCount: normalizedSections.length, version: nextVersion },
      });
    }
    return updatedPage;
  }

  // Delete removed sections cleanly & upsert incoming ordered list on non-published pages
  const keepKeys = new Set(input.sections.map((s) => s.sectionKey));
  const keysToDelete = existing.sections
    .filter((s) => !keepKeys.has(s.sectionKey))
    .map((s) => s.id);

  if (keysToDelete.length > 0) {
    await supabase.from('experience_sections').delete().in('id', keysToDelete);
  }

  const rowsToUpsert = normalizedSections.map((section) => ({
    ...(section.id && !section.id.startsWith('draft-') ? { id: section.id } : {}),
    page_id: pageId,
    section_key: section.sectionKey,
    section_type: section.sectionType,
    title: section.title,
    sort_order: section.sortOrder,
    is_visible: section.isVisible,
    status: section.status,
    scheduled_publish_at: section.scheduledPublishAt,
    expires_at: section.expiresAt,
    archived_at: section.archivedAt,
    content: section.content,
    motion_config: section.motionConfig,
  }));

  const { error: upsertError } = await supabase
    .from('experience_sections')
    .upsert(rowsToUpsert, { onConflict: 'page_id,section_key' });

  if (upsertError) {
    throw new ExperienceError('Failed to save page section layout', 500);
  }

  await supabase
    .from('experience_pages')
    .update({ current_version: nextVersion, updated_by: actorId })
    .eq('id', pageId);

  const updatedPage = await getExperiencePageById(pageId);
  if (updatedPage) {
    await insertVersionSnapshot(supabase, {
      entityType: 'page',
      entityId: pageId,
      versionNumber: nextVersion,
      workflowStatus: updatedPage.status,
      snapshot: updatedPage as unknown as Record<string, unknown>,
      changeSummary: input.changeSummary || 'Updated and reordered page sections',
      createdBy: actorId,
    });
    await insertAudit(supabase, {
      actorId,
      entityType: 'section',
      entityId: pageId,
      action: 'save_sections',
      fromStatus: existing.status,
      toStatus: updatedPage.status,
      details: { sectionCount: updatedPage.sections.length, version: nextVersion },
    });
  }

  return updatedPage;
}

export async function listExperienceThemes(): Promise<{
  themes: ExperienceThemeRecord[];
  schemaReady: boolean;
}> {
  const supabase = db();
  if (!supabase) return { themes: [], schemaReady: false };

  await syncScheduledExperienceStates();

  const { data, error } = await supabase
    .from('experience_themes')
    .select('*')
    .order('is_active', { ascending: false })
    .order('updated_at', { ascending: false });

  if (error) {
    if (isMissingSchemaError(error)) return { themes: [], schemaReady: false };
    throw new ExperienceError('Failed to load themes', 500);
  }

  return {
    themes: (data ?? []).map((row) => mapTheme(row as Record<string, unknown>)),
    schemaReady: true,
  };
}

export async function createExperienceTheme(
  input: z.infer<typeof experienceThemeInputSchema>,
  actorId: string
): Promise<ExperienceThemeRecord> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const { data, error } = await supabase
    .from('experience_themes')
    .insert({
      slug: input.slug,
      name: input.name,
      description: input.description,
      theme_category: input.themeCategory,
      event_name: input.eventName,
      priority_tier: input.priorityTier,
      priority_order: input.priorityOrder,
      is_seasonal: input.isSeasonal,
      season_tag: input.seasonTag ?? null,
      timezone: input.timezone,
      auto_activate: input.autoActivate,
      tokens: input.tokens,
      motion_preset: input.motionPreset,
      seasonal_config: input.seasonalConfig ?? DEFAULT_THEME_SEASONAL_CONFIG,
      is_active: false,
      status: 'draft',
      requires_high_impact_approval: true,
      created_by: actorId,
      current_version: 1,
    })
    .select('*')
    .single();

  if (error || !data) {
    if (String((error as { code?: unknown })?.code ?? '') === '23505') {
      throw new ExperienceError('A theme with this slug already exists.', 409, 'DUPLICATE_SLUG');
    }
    throw new ExperienceError('Failed to create theme', 500);
  }

  const mapped = mapTheme(data as Record<string, unknown>);
  await insertVersionSnapshot(supabase, {
    entityType: 'theme',
    entityId: mapped.id,
    versionNumber: 1,
    workflowStatus: 'draft',
    snapshot: mapped as unknown as Record<string, unknown>,
    changeSummary: 'Created draft theme preset',
    createdBy: actorId,
  });

  await insertAudit(supabase, {
    actorId,
    entityType: 'theme',
    entityId: mapped.id,
    action: 'create',
    toStatus: 'draft',
    details: { slug: mapped.slug },
  });

  return mapped;
}

export async function updateExperienceTheme(
  id: string,
  input: z.infer<typeof experienceThemePatchSchema>,
  actorId: string
): Promise<ExperienceThemeRecord | null> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const { data: existingRow } = await supabase
    .from('experience_themes')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (!existingRow) return null;
  const existing = mapTheme(existingRow as Record<string, unknown>);
  const nextVersion = existing.currentVersion + 1;

  if (input.duplicateTheme) {
    const suffix = Date.now().toString().slice(-5);
    const clonedSlug = slugifyExperienceSlug(`${existing.slug}-reuse-${suffix}`).slice(0, 110);
    return createExperienceTheme(
      {
        slug: clonedSlug,
        name: `${existing.name} (Copy)`,
        description: existing.description,
        themeCategory:
          existing.themeCategory === 'brand_default'
            ? 'brand_event'
            : existing.themeCategory,
        eventName: existing.eventName,
        priorityTier: existing.priorityTier === 'brand_default' ? 'seasonal' : existing.priorityTier,
        priorityOrder: existing.priorityOrder,
        isSeasonal: true,
        seasonTag: existing.seasonTag,
        timezone: existing.timezone,
        autoActivate: existing.autoActivate,
        tokens: existing.tokens,
        motionPreset: existing.motionPreset,
        seasonalConfig: existing.seasonalConfig,
      },
      actorId
    );
  }

  if (input.restoreDefaultTheme) {
    await supabase.from('experience_themes').update({ is_active: false }).neq('slug', 'brielle-obsidian-emerald');
    const { data: defaultRow } = await supabase
      .from('experience_themes')
      .update({
        is_active: true,
        status: 'published',
        approved_by: actorId,
        approved_at: new Date().toISOString(),
        published_at: new Date().toISOString(),
      })
      .eq('slug', 'brielle-obsidian-emerald')
      .select('*')
      .single();

    await insertAudit(supabase, {
      actorId,
      entityType: 'theme',
      entityId: defaultRow ? String(defaultRow.id) : id,
      action: 'restore_default_brand',
      fromStatus: existing.status,
      toStatus: 'published',
      details: { restoredSlug: 'brielle-obsidian-emerald' },
    });
    invalidateExperienceCaches();
    return defaultRow ? mapTheme(defaultRow as Record<string, unknown>) : existing;
  }

  if (input.deactivateTheme) {
    if (existing.isDefaultBrand) {
      throw new ExperienceError(
        'Cannot deactivate the flagship BRIELLE default brand theme without activating another approved theme.',
        409,
        'DEFAULT_PROTECTED'
      );
    }
    const { data: deactivatedRow } = await supabase
      .from('experience_themes')
      .update({ is_active: false, current_version: nextVersion })
      .eq('id', id)
      .select('*')
      .single();

    await supabase
      .from('experience_themes')
      .update({ is_active: true })
      .eq('slug', 'brielle-obsidian-emerald')
      .eq('status', 'published');

    const mappedDeactivated = mapTheme((deactivatedRow ?? existingRow) as Record<string, unknown>);
    await insertAudit(supabase, {
      actorId,
      entityType: 'theme',
      entityId: id,
      action: 'deactivate',
      fromStatus: existing.status,
      toStatus: existing.status,
      details: { fallbackRestored: 'brielle-obsidian-emerald' },
    });
    invalidateExperienceCaches();
    return mappedDeactivated;
  }

  if (input.discardDraft) {
    const { data: discardedRow } = await supabase
      .from('experience_themes')
      .update({
        draft_payload: null,
        has_unpublished_draft: false,
        draft_updated_at: null,
      })
      .eq('id', id)
      .select('*')
      .single();
    return mapTheme((discardedRow ?? existingRow) as Record<string, unknown>);
  }

  if (input.activateTheme) {
    if (existing.status !== 'published' || !existing.approvedAt) {
      throw new ExperienceError(
        'Theme must be approved and published before setting it live.',
        409,
        'APPROVAL_REQUIRED'
      );
    }
    await supabase.from('experience_themes').update({ is_active: false }).neq('id', id);
  }

  const updates: Record<string, unknown> = {
    current_version: nextVersion,
  };

  if (existing.status === 'published' && !input.activateTheme) {
    const baseDraft: ExperienceThemeDraftPayload = existing.draftPayload ?? {
      name: existing.name,
      description: existing.description,
      themeCategory: existing.themeCategory,
      eventName: existing.eventName,
      priorityTier: existing.priorityTier,
      priorityOrder: existing.priorityOrder,
      isSeasonal: existing.isSeasonal,
      seasonTag: existing.seasonTag,
      timezone: existing.timezone,
      autoActivate: existing.autoActivate,
      tokens: existing.tokens,
      motionPreset: existing.motionPreset,
      seasonalConfig: existing.seasonalConfig,
    };

    const nextDraft: ExperienceThemeDraftPayload = {
      name: input.name ?? baseDraft.name,
      description: input.description ?? baseDraft.description,
      themeCategory: input.themeCategory ?? baseDraft.themeCategory,
      eventName: input.eventName ?? baseDraft.eventName,
      priorityTier: input.priorityTier ?? baseDraft.priorityTier,
      priorityOrder: input.priorityOrder ?? baseDraft.priorityOrder,
      isSeasonal: input.isSeasonal ?? baseDraft.isSeasonal,
      seasonTag: input.seasonTag !== undefined ? input.seasonTag : baseDraft.seasonTag,
      timezone: input.timezone ?? baseDraft.timezone,
      autoActivate: input.autoActivate ?? baseDraft.autoActivate,
      tokens: input.tokens ?? baseDraft.tokens,
      motionPreset: input.motionPreset ?? baseDraft.motionPreset,
      seasonalConfig: input.seasonalConfig
        ? {
            ...baseDraft.seasonalConfig,
            ...input.seasonalConfig,
            heroImageUrl:
              input.seasonalConfig.heroImageUrl !== undefined
                ? input.seasonalConfig.heroImageUrl
                : baseDraft.seasonalConfig.heroImageUrl,
            heroVideoUrl:
              input.seasonalConfig.heroVideoUrl !== undefined
                ? input.seasonalConfig.heroVideoUrl
                : baseDraft.seasonalConfig.heroVideoUrl,
            heroVideoPosterUrl:
              input.seasonalConfig.heroVideoPosterUrl !== undefined
                ? input.seasonalConfig.heroVideoPosterUrl
                : baseDraft.seasonalConfig.heroVideoPosterUrl,
          }
        : baseDraft.seasonalConfig,
    };

    updates.draft_payload = nextDraft;
    updates.has_unpublished_draft = true;
    updates.draft_updated_at = new Date().toISOString();
  } else {
    if (input.name !== undefined) updates.name = input.name;
    if (input.description !== undefined) updates.description = input.description;
    if (input.themeCategory !== undefined) updates.theme_category = input.themeCategory;
    if (input.eventName !== undefined) updates.event_name = input.eventName;
    if (input.priorityTier !== undefined) updates.priority_tier = input.priorityTier;
    if (input.priorityOrder !== undefined) updates.priority_order = input.priorityOrder;
    if (input.isSeasonal !== undefined) updates.is_seasonal = input.isSeasonal;
    if (input.seasonTag !== undefined) updates.season_tag = input.seasonTag;
    if (input.timezone !== undefined) updates.timezone = input.timezone;
    if (input.autoActivate !== undefined) updates.auto_activate = input.autoActivate;
    if (input.tokens !== undefined) updates.tokens = input.tokens;
    if (input.motionPreset !== undefined) updates.motion_preset = input.motionPreset;
    if (input.seasonalConfig !== undefined) updates.seasonal_config = input.seasonalConfig;
    if (input.activateTheme !== undefined) updates.is_active = input.activateTheme;
  }

  const { data: updatedRow, error } = await supabase
    .from('experience_themes')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !updatedRow) {
    throw new ExperienceError('Failed to update theme', 500);
  }

  const mapped = mapTheme(updatedRow as Record<string, unknown>);
  await insertVersionSnapshot(supabase, {
    entityType: 'theme',
    entityId: mapped.id,
    versionNumber: nextVersion,
    workflowStatus: mapped.status,
    snapshot: mapped as unknown as Record<string, unknown>,
    changeSummary: input.changeSummary || (input.activateTheme ? 'Activated live theme' : 'Updated theme tokens'),
    createdBy: actorId,
  });

  await insertAudit(supabase, {
    actorId,
    entityType: 'theme',
    entityId: mapped.id,
    action: input.activateTheme ? 'activate' : 'update',
    fromStatus: existing.status,
    toStatus: mapped.status,
    details: { slug: mapped.slug, version: nextVersion },
  });

  if (mapped.isActive || input.activateTheme) {
    invalidateExperienceCaches();
  }

  return mapped;
}

export async function listExperienceCampaigns(
  kind?: ExperienceCampaignRecord['kind']
): Promise<{ campaigns: ExperienceCampaignRecord[]; schemaReady: boolean }> {
  const supabase = db();
  if (!supabase) return { campaigns: [], schemaReady: false };

  await syncScheduledExperienceStates();

  let query = supabase
    .from('experience_campaigns')
    .select('*')
    .order('priority', { ascending: true })
    .order('updated_at', { ascending: false });

  if (kind) {
    query = query.eq('kind', kind);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingSchemaError(error)) return { campaigns: [], schemaReady: false };
    throw new ExperienceError('Failed to load experience campaigns', 500);
  }

  return {
    campaigns: (data ?? []).map((row) => mapCampaign(row as Record<string, unknown>)),
    schemaReady: true,
  };
}

export async function createExperienceCampaign(
  input: z.infer<typeof experienceCampaignInputSchema>,
  actorId: string
): Promise<ExperienceCampaignRecord> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const { data, error } = await supabase
    .from('experience_campaigns')
    .insert({
      slug: input.slug,
      kind: input.kind,
      title: input.title,
      objective: input.objective,
      placement: input.placement,
      eyebrow: input.eyebrow,
      headline: input.headline,
      subheadline: input.subheadline,
      body: input.body,
      cta_label: input.ctaLabel,
      cta_href: input.ctaHref,
      landing_path: input.landingPath,
      media_asset_id: input.mediaAssetId ?? null,
      image_url: input.imageUrl ?? null,
      video_url: input.videoUrl ?? null,
      image_alt: input.imageAlt,
      social_channels: input.socialChannels,
      hashtags: input.hashtags,
      publication_channels: input.publicationChannels,
      target_audience: input.targetAudience,
      budget_amount: input.budgetAmount,
      budget_currency: input.budgetCurrency,
      spending_cap_amount: input.spendingCapAmount,
      show_on_homepage: input.showOnHomepage,
      featured_product_slugs: input.featuredProductSlugs,
      ai_variants: input.aiVariants,
      theme_id: input.themeId ?? null,
      priority: input.priority,
      is_high_impact: input.isHighImpact,
      scheduled_publish_at: input.scheduledPublishAt ?? null,
      expires_at: input.expiresAt ?? null,
      timezone: input.timezone ?? 'Africa/Accra',
      recurrence_rule: input.recurrenceRule ?? 'none',
      recurrence_interval: input.recurrenceInterval ?? 1,
      recurrence_days: input.recurrenceDays ?? [],
      recurrence_end_at: input.recurrenceEndAt ?? null,
      auto_activate: input.autoActivate !== false,
      conflict_resolution: input.conflictResolution ?? 'priority_wins',
      coordinated_placements: normalizeCoordinatedPlacements(input.coordinatedPlacements),
      status: 'draft',
      review_stage: 'none',
      created_by: actorId,
      updated_by: actorId,
      current_version: 1,
    })
    .select('*')
    .single();

  if (error || !data) {
    if (String((error as { code?: unknown })?.code ?? '') === '23505') {
      throw new ExperienceError('A campaign with this slug already exists.', 409, 'DUPLICATE_SLUG');
    }
    throw new ExperienceError('Failed to create campaign', 500);
  }

  const mapped = mapCampaign(data as Record<string, unknown>);
  await insertVersionSnapshot(supabase, {
    entityType: 'campaign',
    entityId: mapped.id,
    versionNumber: 1,
    workflowStatus: 'draft',
    snapshot: mapped as unknown as Record<string, unknown>,
    changeSummary: `Created ${mapped.kind}`,
    createdBy: actorId,
  });

  await insertAudit(supabase, {
    actorId,
    entityType: 'campaign',
    entityId: mapped.id,
    action: 'create',
    toStatus: 'draft',
    details: { slug: mapped.slug, kind: mapped.kind },
  });

  return mapped;
}

export async function updateExperienceCampaign(
  id: string,
  input: z.infer<typeof experienceCampaignPatchSchema>,
  actorId: string
): Promise<ExperienceCampaignRecord | null> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const { data: existingRow } = await supabase
    .from('experience_campaigns')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (!existingRow) return null;
  const existing = mapCampaign(existingRow as Record<string, unknown>);
  const nextVersion = existing.currentVersion + 1;

  const updates: Record<string, unknown> = {
    updated_by: actorId,
    current_version: nextVersion,
  };
  if (input.title !== undefined) updates.title = input.title;
  if (input.objective !== undefined) updates.objective = input.objective;
  if (input.placement !== undefined) updates.placement = input.placement;
  if (input.eyebrow !== undefined) updates.eyebrow = input.eyebrow;
  if (input.headline !== undefined) updates.headline = input.headline;
  if (input.subheadline !== undefined) updates.subheadline = input.subheadline;
  if (input.body !== undefined) updates.body = input.body;
  if (input.ctaLabel !== undefined) updates.cta_label = input.ctaLabel;
  if (input.ctaHref !== undefined) updates.cta_href = input.ctaHref;
  if (input.landingPath !== undefined) updates.landing_path = input.landingPath;
  if (input.mediaAssetId !== undefined) updates.media_asset_id = input.mediaAssetId;
  if (input.imageUrl !== undefined) updates.image_url = input.imageUrl;
  if (input.videoUrl !== undefined) updates.video_url = input.videoUrl;
  if (input.imageAlt !== undefined) updates.image_alt = input.imageAlt;
  if (input.socialChannels !== undefined) updates.social_channels = input.socialChannels;
  if (input.hashtags !== undefined) updates.hashtags = input.hashtags;
  if (input.publicationChannels !== undefined) updates.publication_channels = input.publicationChannels;
  if (input.targetAudience !== undefined) updates.target_audience = input.targetAudience;
  if (input.budgetAmount !== undefined) updates.budget_amount = input.budgetAmount;
  if (input.budgetCurrency !== undefined) updates.budget_currency = input.budgetCurrency;
  if (input.spendingCapAmount !== undefined) updates.spending_cap_amount = input.spendingCapAmount;
  if (input.showOnHomepage !== undefined) updates.show_on_homepage = input.showOnHomepage;
  if (input.featuredProductSlugs !== undefined) updates.featured_product_slugs = input.featuredProductSlugs;
  if (input.aiVariants !== undefined) updates.ai_variants = input.aiVariants;
  if (input.themeId !== undefined) updates.theme_id = input.themeId;
  if (input.priority !== undefined) updates.priority = input.priority;
  if (input.isHighImpact !== undefined) updates.is_high_impact = input.isHighImpact;
  if (input.scheduledPublishAt !== undefined) updates.scheduled_publish_at = input.scheduledPublishAt;
  if (input.expiresAt !== undefined) updates.expires_at = input.expiresAt;
  if (input.timezone !== undefined) updates.timezone = input.timezone;
  if (input.recurrenceRule !== undefined) updates.recurrence_rule = input.recurrenceRule;
  if (input.recurrenceInterval !== undefined) updates.recurrence_interval = input.recurrenceInterval;
  if (input.recurrenceDays !== undefined) updates.recurrence_days = input.recurrenceDays;
  if (input.recurrenceEndAt !== undefined) updates.recurrence_end_at = input.recurrenceEndAt;
  if (input.autoActivate !== undefined) updates.auto_activate = input.autoActivate;
  if (input.conflictResolution !== undefined) updates.conflict_resolution = input.conflictResolution;
  if (input.coordinatedPlacements !== undefined) {
    updates.coordinated_placements = normalizeCoordinatedPlacements({
      ...existing.coordinatedPlacements,
      ...input.coordinatedPlacements,
    });
  }

  const { data: updatedRow, error } = await supabase
    .from('experience_campaigns')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !updatedRow) {
    throw new ExperienceError('Failed to update campaign', 500);
  }

  const mapped = mapCampaign(updatedRow as Record<string, unknown>);
  await insertVersionSnapshot(supabase, {
    entityType: 'campaign',
    entityId: mapped.id,
    versionNumber: nextVersion,
    workflowStatus: mapped.status,
    snapshot: mapped as unknown as Record<string, unknown>,
    changeSummary: input.changeSummary || `Updated ${mapped.kind}`,
    createdBy: actorId,
  });

  await insertAudit(supabase, {
    actorId,
    entityType: 'campaign',
    entityId: mapped.id,
    action: 'update',
    fromStatus: existing.status,
    toStatus: mapped.status,
    details: { slug: mapped.slug, version: nextVersion },
  });

  if (mapped.status === 'published') {
    invalidateExperienceCaches();
  }

  return mapped;
}

export async function getBrandSettingsOperational(): Promise<{
  brand: ExperienceBrandSettingsRecord;
  schemaReady: boolean;
}> {
  const supabase = db();
  if (!supabase) return { brand: DEFAULT_BRAND_SETTINGS, schemaReady: false };

  const { data, error } = await supabase
    .from('experience_brand_settings')
    .select('*')
    .eq('id', true)
    .maybeSingle();

  if (error) {
    if (isMissingSchemaError(error)) return { brand: DEFAULT_BRAND_SETTINGS, schemaReady: false };
    throw new ExperienceError('Failed to load brand settings', 500);
  }

  return {
    brand: data ? mapBrand(data as Record<string, unknown>) : DEFAULT_BRAND_SETTINGS,
    schemaReady: Boolean(data),
  };
}

export async function saveBrandDraft(
  input: z.infer<typeof experienceBrandPatchSchema>,
  actorId: string
): Promise<ExperienceBrandSettingsRecord> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const { brand: current } = await getBrandSettingsOperational();
  const nextVersion = current.currentVersion + 1;

  if (input.colorTokens) {
    const contrastCheck = evaluateBrandColorAccessibility(input.colorTokens);
    if (!contrastCheck.passesMinimumContrast) {
      throw new ExperienceError(
        contrastCheck.blockingIssues[0] ?? 'Brand color tokens fail WCAG AA legibility',
        400,
        'CONTRAST_VIOLATION'
      );
    }
  }

  const nextLogoSystem: ExperienceLogoSystem = input.logoSystem
    ? {
        ...(current.logoSystem ?? DEFAULT_LOGO_SYSTEM),
        ...input.logoSystem,
      }
    : (current.logoSystem ?? DEFAULT_LOGO_SYSTEM);

  const nextIconography: ExperienceIconographyManifest = input.iconographyManifest
    ? {
        ...(current.iconographyManifest ?? DEFAULT_ICONOGRAPHY_MANIFEST),
        ...input.iconographyManifest,
      }
    : (current.iconographyManifest ?? DEFAULT_ICONOGRAPHY_MANIFEST);

  const draftPayload: ExperienceBrandPayload = {
    brandName: input.brandName,
    wordmarkPrefix: input.wordmarkPrefix,
    wordmarkSub: input.wordmarkSub,
    tagline: input.tagline,
    description: input.description,
    logoLightUrl: input.logoLightUrl ?? nextLogoSystem.lightLogoUrl ?? current.logoLightUrl,
    logoDarkUrl: input.logoDarkUrl ?? nextLogoSystem.darkLogoUrl ?? current.logoDarkUrl,
    faviconUrl: input.faviconUrl ?? nextIconography.faviconUrl ?? current.faviconUrl,
    defaultTimezone: input.defaultTimezone ?? current.defaultTimezone ?? 'Africa/Accra',
    logoSystem: nextLogoSystem,
    iconographyManifest: nextIconography,
    colorTokens: input.colorTokens ?? current.colorTokens ?? DEFAULT_BRAND_COLOR_TOKENS,
    typographyTokens: input.typographyTokens
      ? {
          ...(current.typographyTokens ?? DEFAULT_BRAND_TYPOGRAPHY_TOKENS),
          ...input.typographyTokens,
          customFontUrl: input.typographyTokens.customFontUrl || null,
        }
      : (current.typographyTokens ?? DEFAULT_BRAND_TYPOGRAPHY_TOKENS),
    componentGuidelines:
      input.componentGuidelines ?? current.componentGuidelines ?? DEFAULT_COMPONENT_GUIDELINES,
    brandVoiceGuidelines: input.brandVoiceGuidelines ?? current.brandVoiceGuidelines,
    socialLinks: input.socialLinks ?? current.socialLinks,
    legalLinks: input.legalLinks ?? current.legalLinks,
    defaultSeoTitle: input.defaultSeoTitle,
    defaultSeoDescription: input.defaultSeoDescription,
    defaultOgImageUrl:
      input.defaultOgImageUrl ?? nextIconography.defaultOgImageUrl ?? current.defaultOgImageUrl,
  };

  const { data, error } = await supabase
    .from('experience_brand_settings')
    .update({
      draft_payload: draftPayload,
      status: current.status === 'published' ? 'draft' : current.status,
      current_version: nextVersion,
      updated_by: actorId,
    })
    .eq('id', true)
    .select('*')
    .single();

  if (error || !data) {
    throw new ExperienceError('Failed to save brand draft', 500);
  }

  const mapped = mapBrand(data as Record<string, unknown>);
  await insertVersionSnapshot(supabase, {
    entityType: 'brand',
    entityId: 'global-brand',
    versionNumber: nextVersion,
    workflowStatus: mapped.status,
    snapshot: { ...mapped, draftPayload } as unknown as Record<string, unknown>,
    changeSummary: input.changeSummary || 'Saved global brand draft (pending high-impact approval)',
    createdBy: actorId,
  });

  await insertAudit(supabase, {
    actorId,
    entityType: 'brand',
    entityId: 'global-brand',
    action: 'save_draft',
    fromStatus: current.status,
    toStatus: mapped.status,
    details: { version: nextVersion },
  });

  return mapped;
}

export async function listExperienceMediaAssets(options?: {
  includeArchived?: boolean;
}): Promise<{
  assets: ExperienceMediaAssetRecord[];
  schemaReady: boolean;
}> {
  const supabase = db();
  if (!supabase) return { assets: [], schemaReady: false };

  let query = supabase
    .from('experience_media_assets')
    .select('*')
    .order('created_at', { ascending: false });

  if (!options?.includeArchived) {
    query = query.eq('is_archived', false);
  }

  const { data, error } = await query;

  if (error) {
    if (isMissingSchemaError(error)) return { assets: [], schemaReady: false };
    throw new ExperienceError('Failed to load media library', 500);
  }

  return {
    assets: (data ?? []).map((row) => mapMedia(row as Record<string, unknown>)),
    schemaReady: true,
  };
}

export async function findDuplicateMediaAsset(params: {
  sha256?: string | null;
  storagePath?: string | null;
  publicUrl?: string | null;
}): Promise<ExperienceMediaAssetRecord | null> {
  const supabase = db();
  if (!supabase) return null;

  if (params.sha256) {
    const { data: byHash } = await supabase
      .from('experience_media_assets')
      .select('*')
      .eq('is_archived', false)
      .eq('metadata->>sha256', params.sha256)
      .limit(1)
      .maybeSingle();
    if (byHash) return mapMedia(byHash as Record<string, unknown>);
  }

  if (params.storagePath) {
    const { data: byPath } = await supabase
      .from('experience_media_assets')
      .select('*')
      .eq('is_archived', false)
      .eq('storage_path', params.storagePath)
      .limit(1)
      .maybeSingle();
    if (byPath) return mapMedia(byPath as Record<string, unknown>);
  }

  if (params.publicUrl) {
    const { data: byUrl } = await supabase
      .from('experience_media_assets')
      .select('*')
      .eq('is_archived', false)
      .eq('public_url', params.publicUrl)
      .limit(1)
      .maybeSingle();
    if (byUrl) return mapMedia(byUrl as Record<string, unknown>);
  }

  return null;
}

export async function createExperienceMediaAsset(
  params: {
    title: string;
    altText: string;
    category: ExperienceMediaAssetRecord['category'];
    mediaKind: ExperienceMediaAssetRecord['mediaKind'];
    storageBucket: string | null;
    storagePath: string | null;
    publicUrl: string;
    mimeType: string;
    sizeBytes: number | null;
    motionPreset?: string | null;
    posterUrl?: string | null;
    mobileVideoUrl?: string | null;
    webmUrl?: string | null;
    durationSec?: number | null;
    scheduledStartAt?: string | null;
    scheduledEndAt?: string | null;
    compressionNotes?: string;
    tags?: string[];
    metadata?: Record<string, unknown>;
  },
  actorId: string
): Promise<ExperienceMediaAssetRecord> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const insertPayload = {
    title: params.title,
    alt_text: params.altText,
    category: params.category,
    media_kind: params.mediaKind,
    storage_bucket: params.storageBucket,
    storage_path: params.storagePath,
    public_url: params.publicUrl,
    mime_type: params.mimeType,
    size_bytes: params.sizeBytes,
    motion_preset: params.motionPreset ?? null,
    poster_url: params.posterUrl ?? null,
    mobile_video_url: params.mobileVideoUrl ?? null,
    webm_url: params.webmUrl ?? null,
    duration_sec: params.durationSec ?? null,
    scheduled_start_at: params.scheduledStartAt ?? null,
    scheduled_end_at: params.scheduledEndAt ?? null,
    compression_notes: params.compressionNotes ?? '',
    tags: params.tags ?? [],
    metadata: params.metadata ?? {},
    created_by: actorId,
  };

  let { data, error } = await supabase
    .from('experience_media_assets')
    .insert(insertPayload)
    .select('*')
    .single();

  if (
    error &&
    String((error as { code?: unknown })?.code ?? '') === '23514' &&
    (params.category === 'document' || params.mediaKind === 'document')
  ) {
    const fallbackRes = await supabase
      .from('experience_media_assets')
      .insert({
        ...insertPayload,
        category: params.category === 'document' ? 'brand' : params.category,
        media_kind: params.mediaKind === 'document' ? 'vector' : params.mediaKind,
        metadata: {
          ...(params.metadata ?? {}),
          ...(params.category === 'document' ? { logicalCategory: 'document' } : {}),
          ...(params.mediaKind === 'document' ? { logicalMediaKind: 'document' } : {}),
        },
      })
      .select('*')
      .single();
    data = fallbackRes.data;
    error = fallbackRes.error;
  }

  if (error || !data) {
    throw new ExperienceError('Failed to register media asset', 500);
  }

  const mapped = mapMedia(data as Record<string, unknown>);
  await insertAudit(supabase, {
    actorId,
    entityType: 'media',
    entityId: mapped.id,
    action: 'upload',
    details: { title: mapped.title, category: mapped.category, mimeType: mapped.mimeType },
  });

  if (mapped.scheduledStartAt || mapped.scheduledEndAt) {
    invalidateExperienceCaches();
  }

  return mapped;
}

export async function findMediaAssetUsageMap(
  assets: ExperienceMediaAssetRecord[]
): Promise<Record<string, MediaAssetUsageRef[]>> {
  const result: Record<string, MediaAssetUsageRef[]> = {};
  for (const a of assets) result[a.id] = [];

  const supabase = db();
  if (!supabase || assets.length === 0) return result;

  const [pagesRes, secRes, campRes, themeRes, brandRes, socialRes] = await Promise.all([
    supabase.from('experience_pages').select('id,title,status,og_image_url'),
    supabase.from('experience_sections').select('id,page_id,title,status,content'),
    supabase
      .from('experience_campaigns')
      .select('id,title,status,media_asset_id,image_url,video_url'),
    supabase.from('experience_themes').select('id,name,status,is_active,seasonal_config'),
    supabase
      .from('experience_brand_settings')
      .select('status,logo_light_url,logo_dark_url,favicon_url,default_og_image_url,logo_system,iconography_manifest')
      .eq('id', true)
      .maybeSingle(),
    supabase
      .from('experience_social_posts')
      .select('id,title,status,media_asset_id,media_urls,cover_image_url'),
  ]);

  const byUrl = new Map<string, string>();
  for (const a of assets) {
    byUrl.set(a.publicUrl, a.id);
  }
  const addRef = (assetId: string | undefined | null, ref: MediaAssetUsageRef) => {
    if (!assetId || !result[assetId]) return;
    if (
      !result[assetId].some(
        (existing) =>
          existing.entityId === ref.entityId && existing.fieldLabel === ref.fieldLabel
      )
    ) {
      result[assetId].push(ref);
    }
  };

  for (const page of (pagesRes.data ?? []) as Array<Record<string, unknown>>) {
    const og = asNullableString(page.og_image_url);
    if (og && byUrl.has(og)) {
      addRef(byUrl.get(og), {
        entityType: 'page',
        entityId: asString(page.id),
        title: asString(page.title),
        status: asString(page.status),
        fieldLabel: 'Page OG Image',
      });
    }
  }

  for (const sec of (secRes.data ?? []) as Array<Record<string, unknown>>) {
    const contentStr = JSON.stringify(sec.content ?? {});
    for (const [url, assetId] of byUrl.entries()) {
      if (url && contentStr.includes(url)) {
        addRef(assetId, {
          entityType: 'page',
          entityId: asString(sec.page_id || sec.id),
          title: `Section: ${asString(sec.title)}`,
          status: asString(sec.status),
          fieldLabel: 'Section Content',
        });
      }
    }
  }

  for (const camp of (campRes.data ?? []) as Array<Record<string, unknown>>) {
    const mid = asNullableString(camp.media_asset_id);
    const img = asNullableString(camp.image_url);
    const vid = asNullableString(camp.video_url);
    const ref: MediaAssetUsageRef = {
      entityType: 'campaign',
      entityId: asString(camp.id),
      title: asString(camp.title),
      status: asString(camp.status),
      fieldLabel: 'Campaign Media',
    };
    if (mid) addRef(mid, ref);
    if (img && byUrl.has(img)) addRef(byUrl.get(img), ref);
    if (vid && byUrl.has(vid)) addRef(byUrl.get(vid), ref);
  }

  for (const th of (themeRes.data ?? []) as Array<Record<string, unknown>>) {
    const scStr = JSON.stringify(th.seasonal_config ?? {});
    for (const [url, assetId] of byUrl.entries()) {
      if (url && scStr.includes(url)) {
        addRef(assetId, {
          entityType: 'theme',
          entityId: asString(th.id),
          title: asString(th.name),
          status: th.is_active ? 'published' : asString(th.status),
          fieldLabel: 'Seasonal Theme Media',
        });
      }
    }
  }

  if (brandRes.data) {
    const b = brandRes.data as Record<string, unknown>;
    const brandStr = JSON.stringify(b);
    for (const [url, assetId] of byUrl.entries()) {
      if (url && brandStr.includes(url)) {
        addRef(assetId, {
          entityType: 'brand',
          entityId: 'global-brand',
          title: 'Global Brand Identity & Icons',
          status: asString(b.status, 'published'),
          fieldLabel: 'Logo / App Icon / Brand Studio',
        });
      }
    }
  }

  for (const sp of (socialRes.data ?? []) as Array<Record<string, unknown>>) {
    const mid = asNullableString(sp.media_asset_id);
    const cover = asNullableString(sp.cover_image_url);
    const urls = Array.isArray(sp.media_urls) ? sp.media_urls.map(String) : [];
    const ref: MediaAssetUsageRef = {
      entityType: 'social_post',
      entityId: asString(sp.id),
      title: asString(sp.title),
      status: asString(sp.status),
      fieldLabel: 'Social Media Post',
    };
    if (mid) addRef(mid, ref);
    if (cover && byUrl.has(cover)) addRef(byUrl.get(cover), ref);
    for (const u of urls) {
      if (byUrl.has(u)) addRef(byUrl.get(u), ref);
    }
  }

  return result;
}

export async function replaceExperienceMediaAssetFile(
  id: string,
  params: {
    publicUrl: string;
    mimeType: string;
    sizeBytes: number | null;
    storageBucket: string | null;
    storagePath: string | null;
    mediaKind: ExperienceMediaAssetRecord['mediaKind'];
    sha256?: string | null;
    originalFilename?: string | null;
    note?: string;
  },
  actorId: string
): Promise<ExperienceMediaAssetRecord | null> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const { data: existingRow } = await supabase
    .from('experience_media_assets')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (!existingRow) return null;
  const prev = mapMedia(existingRow as Record<string, unknown>);
  const prevHistory = Array.isArray(prev.metadata?.versionHistory)
    ? (prev.metadata.versionHistory as ExperienceMediaVersionEntry[])
    : [];
  const nextVersionNumber =
    prevHistory.reduce((max, item) => Math.max(max, Number(item.versionNumber ?? 0)), 0) + 1;

  const archivedVersion: ExperienceMediaVersionEntry = {
    versionNumber: nextVersionNumber,
    publicUrl: prev.publicUrl,
    mimeType: prev.mimeType,
    sizeBytes: prev.sizeBytes,
    storageBucket: prev.storageBucket,
    storagePath: prev.storagePath,
    mediaKind: prev.mediaKind,
    replacedAt: new Date().toISOString(),
    replacedBy: actorId,
    note: params.note ?? 'Replaced via Asset Library',
  };

  const nextMetadata: Record<string, unknown> = {
    ...prev.metadata,
    versionHistory: [archivedVersion, ...prevHistory].slice(0, 20),
    ...(params.sha256 ? { sha256: params.sha256 } : {}),
    ...(params.originalFilename ? { originalFilename: params.originalFilename } : {}),
    ...(params.mediaKind === 'document'
      ? { logicalMediaKind: 'document' }
      : { logicalMediaKind: undefined }),
  };

  let { data, error } = await supabase
    .from('experience_media_assets')
    .update({
      public_url: params.publicUrl,
      mime_type: params.mimeType,
      size_bytes: params.sizeBytes,
      storage_bucket: params.storageBucket,
      storage_path: params.storagePath,
      media_kind: params.mediaKind,
      metadata: nextMetadata,
    })
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (
    error &&
    String((error as { code?: unknown })?.code ?? '') === '23514' &&
    params.mediaKind === 'document'
  ) {
    const fallbackRes = await supabase
      .from('experience_media_assets')
      .update({
        public_url: params.publicUrl,
        mime_type: params.mimeType,
        size_bytes: params.sizeBytes,
        storage_bucket: params.storageBucket,
        storage_path: params.storagePath,
        media_kind: 'vector',
        metadata: {
          ...nextMetadata,
          logicalMediaKind: 'document',
        },
      })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    data = fallbackRes.data;
    error = fallbackRes.error;
  }

  if (error || !data) return null;

  await insertAudit(supabase, {
    actorId,
    entityType: 'media',
    entityId: id,
    action: 'replace_file',
    details: {
      previousPublicUrl: prev.publicUrl,
      publicUrl: params.publicUrl,
      mimeType: params.mimeType,
      versionNumber: nextVersionNumber,
    },
  });

  invalidateExperienceCaches();
  return mapMedia(data as Record<string, unknown>);
}

export async function updateExperienceMediaAsset(
  id: string,
  input: z.infer<typeof experienceMediaPatchSchema>,
  actorId: string
): Promise<ExperienceMediaAssetRecord | null> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const { data: targetRow } = await supabase
    .from('experience_media_assets')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (!targetRow) return null;
  const mappedTarget = mapMedia(targetRow as Record<string, unknown>);

  if (input.isArchived) {
    const usageMap = await findMediaAssetUsageMap([mappedTarget]);
    const refs = usageMap[id] ?? [];
    const blockingRef = refs.find(
      (r) => r.status === 'published' || r.entityType === 'brand'
    );
    if (blockingRef) {
      throw new ExperienceError(
        `Cannot archive or delete this asset while it is used by live ${blockingRef.entityType} "${blockingRef.title}". Replace its file or unlink it first.`,
        409,
        'ASSET_IN_USE'
      );
    }
  }

  if (input.restoreVersionNumber !== undefined) {
    const history = Array.isArray(mappedTarget.metadata?.versionHistory)
      ? (mappedTarget.metadata.versionHistory as ExperienceMediaVersionEntry[])
      : [];
    const targetVersion = history.find(
      (v) => Number(v.versionNumber) === input.restoreVersionNumber
    );
    if (!targetVersion) {
      throw new ExperienceError(
        `File version v${input.restoreVersionNumber} was not found for this asset.`,
        404,
        'VERSION_NOT_FOUND'
      );
    }
    return replaceExperienceMediaAssetFile(
      id,
      {
        publicUrl: targetVersion.publicUrl,
        mimeType: targetVersion.mimeType,
        sizeBytes: targetVersion.sizeBytes,
        storageBucket: targetVersion.storageBucket,
        storagePath: targetVersion.storagePath,
        mediaKind: targetVersion.mediaKind,
        note: `Restored from file v${targetVersion.versionNumber}`,
      },
      actorId
    );
  }

  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.altText !== undefined) updates.alt_text = input.altText;
  if (input.category !== undefined) updates.category = input.category;
  if (input.motionPreset !== undefined) updates.motion_preset = input.motionPreset;
  if (input.posterUrl !== undefined) updates.poster_url = input.posterUrl;
  if (input.mobileVideoUrl !== undefined) updates.mobile_video_url = input.mobileVideoUrl;
  if (input.webmUrl !== undefined) updates.webm_url = input.webmUrl;
  if (input.durationSec !== undefined) updates.duration_sec = input.durationSec;
  if (input.scheduledStartAt !== undefined) updates.scheduled_start_at = input.scheduledStartAt;
  if (input.scheduledEndAt !== undefined) updates.scheduled_end_at = input.scheduledEndAt;
  if (input.compressionNotes !== undefined) updates.compression_notes = input.compressionNotes;
  if (input.tags !== undefined) updates.tags = input.tags;
  if (input.isArchived !== undefined) updates.is_archived = input.isArchived;

  let { data, error } = await supabase
    .from('experience_media_assets')
    .update(updates)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (
    error &&
    String((error as { code?: unknown })?.code ?? '') === '23514' &&
    input.category === 'document'
  ) {
    const fallbackRes = await supabase
      .from('experience_media_assets')
      .update({
        ...updates,
        category: 'brand',
        metadata: {
          ...mappedTarget.metadata,
          logicalCategory: 'document',
        },
      })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    data = fallbackRes.data;
    error = fallbackRes.error;
  }

  if (error || !data) return null;

  await insertAudit(supabase, {
    actorId,
    entityType: 'media',
    entityId: id,
    action: 'update',
    details: updates,
  });

  invalidateExperienceCaches();
  return mapMedia(data as Record<string, unknown>);
}

export async function getMotionEngineOperational(): Promise<{
  settings: ExperienceMotionEngineSettings;
  schemaReady: boolean;
}> {
  const supabase = db();
  if (!supabase) {
    return { settings: DEFAULT_MOTION_ENGINE_SETTINGS, schemaReady: false };
  }

  const { data, error } = await supabase
    .from('experience_brand_settings')
    .select('motion_settings')
    .eq('id', true)
    .maybeSingle();

  if (error) {
    if (isMissingSchemaError(error)) {
      return { settings: DEFAULT_MOTION_ENGINE_SETTINGS, schemaReady: false };
    }
    throw new ExperienceError('Failed to load motion engine settings', 500);
  }

  const rec = (data ?? {}) as Record<string, unknown>;
  const hasColumn = 'motion_settings' in rec;
  return {
    settings: hasColumn
      ? normalizeMotionSettings(rec.motion_settings)
      : DEFAULT_MOTION_ENGINE_SETTINGS,
    schemaReady: hasColumn,
  };
}

export async function updateMotionEngineSettings(
  patch: {
    presetId?: ExperienceMotionEngineSettings['presetId'];
    speed?: ExperienceMotionEngineSettings['speed'];
    intensity?: ExperienceMotionEngineSettings['intensity'];
    respectReducedMotion?: boolean;
    respectLowBandwidthAndBattery?: boolean;
    mobileFallback?: Partial<ExperienceMotionEngineSettings['mobileFallback']>;
    mediaBindings?: {
      heroDesktopVideoUrl?: string | null;
      heroMobileVideoUrl?: string | null;
      heroWebmVideoUrl?: string | null;
      heroPosterUrl?: string | null;
      showcaseDesktopVideoUrl?: string | null;
      showcaseMobileVideoUrl?: string | null;
      showcaseWebmVideoUrl?: string | null;
      showcasePosterUrl?: string | null;
    };
    effects?: Partial<ExperienceMotionEffectsMap>;
    action?: 'save_draft' | 'publish' | 'discard_draft' | 'rollback' | 'restore_defaults';
    targetVersionNumber?: number;
    resetToDefaults?: boolean;
    changeSummary?: string;
  },
  actorId: string
): Promise<ExperienceMotionEngineSettings> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const { settings: current, schemaReady } = await getMotionEngineOperational();
  if (!schemaReady) {
    throw new ExperienceError(
      'Motion settings column is missing — apply migration 0030 first.',
      503,
      'SCHEMA_NOT_READY'
    );
  }

  const nowIso = new Date().toISOString();
  const nextVersion = current.currentVersion + 1;
  const action = patch.resetToDefaults ? 'restore_defaults' : patch.action ?? 'publish';

  const baseForPatch = current.draftSettings ?? normalizeMotionCore(current);
  const patchedCore: ExperienceMotionDraftPayload = {
    presetId: patch.presetId ?? baseForPatch.presetId,
    speed: patch.speed ?? baseForPatch.speed,
    intensity: patch.intensity ?? baseForPatch.intensity,
    respectReducedMotion: patch.respectReducedMotion ?? baseForPatch.respectReducedMotion,
    respectLowBandwidthAndBattery:
      patch.respectLowBandwidthAndBattery ?? baseForPatch.respectLowBandwidthAndBattery,
    mobileFallback: {
      ...baseForPatch.mobileFallback,
      ...(patch.mobileFallback ?? {}),
    },
    mediaBindings: {
      heroDesktopVideoUrl:
        patch.mediaBindings?.heroDesktopVideoUrl !== undefined
          ? patch.mediaBindings.heroDesktopVideoUrl || null
          : baseForPatch.mediaBindings.heroDesktopVideoUrl,
      heroMobileVideoUrl:
        patch.mediaBindings?.heroMobileVideoUrl !== undefined
          ? patch.mediaBindings.heroMobileVideoUrl || null
          : baseForPatch.mediaBindings.heroMobileVideoUrl,
      heroWebmVideoUrl:
        patch.mediaBindings?.heroWebmVideoUrl !== undefined
          ? patch.mediaBindings.heroWebmVideoUrl || null
          : baseForPatch.mediaBindings.heroWebmVideoUrl,
      heroPosterUrl:
        patch.mediaBindings?.heroPosterUrl !== undefined
          ? patch.mediaBindings.heroPosterUrl ||
            DEFAULT_MOTION_ENGINE_SETTINGS.mediaBindings.heroPosterUrl
          : baseForPatch.mediaBindings.heroPosterUrl,
      showcaseDesktopVideoUrl:
        patch.mediaBindings?.showcaseDesktopVideoUrl !== undefined
          ? patch.mediaBindings.showcaseDesktopVideoUrl || null
          : baseForPatch.mediaBindings.showcaseDesktopVideoUrl,
      showcaseMobileVideoUrl:
        patch.mediaBindings?.showcaseMobileVideoUrl !== undefined
          ? patch.mediaBindings.showcaseMobileVideoUrl || null
          : baseForPatch.mediaBindings.showcaseMobileVideoUrl,
      showcaseWebmVideoUrl:
        patch.mediaBindings?.showcaseWebmVideoUrl !== undefined
          ? patch.mediaBindings.showcaseWebmVideoUrl || null
          : baseForPatch.mediaBindings.showcaseWebmVideoUrl,
      showcasePosterUrl:
        patch.mediaBindings?.showcasePosterUrl !== undefined
          ? patch.mediaBindings.showcasePosterUrl ||
            DEFAULT_MOTION_ENGINE_SETTINGS.mediaBindings.showcasePosterUrl
          : baseForPatch.mediaBindings.showcasePosterUrl,
    },
    effects: {
      ...baseForPatch.effects,
      ...(patch.effects ?? {}),
    },
  };

  let next: ExperienceMotionEngineSettings;
  let versionStatus: ExperienceVersionStatus = 'published';
  let summary = patch.changeSummary || `Published motion preset (${patchedCore.presetId})`;
  let auditAction = 'publish';

  if (action === 'restore_defaults') {
    const defaultCore = normalizeMotionCore(DEFAULT_MOTION_ENGINE_SETTINGS);
    next = {
      ...defaultCore,
      draftSettings: null,
      hasUnpublishedDraft: false,
      draftUpdatedAt: null,
      currentVersion: nextVersion,
      updatedAt: nowIso,
    };
    summary = patch.changeSummary || 'Restored default BRIELLE Signature motion settings';
    auditAction = 'restore_defaults';
  } else if (action === 'save_draft') {
    const liveCore = normalizeMotionCore(current);
    next = {
      ...liveCore,
      draftSettings: patchedCore,
      hasUnpublishedDraft: true,
      draftUpdatedAt: nowIso,
      currentVersion: nextVersion,
      updatedAt: current.updatedAt,
    };
    versionStatus = 'draft';
    summary = patch.changeSummary || `Saved motion draft (${patchedCore.presetId})`;
    auditAction = 'save_draft';
  } else if (action === 'discard_draft') {
    const liveCore = normalizeMotionCore(current);
    next = {
      ...liveCore,
      draftSettings: null,
      hasUnpublishedDraft: false,
      draftUpdatedAt: null,
      currentVersion: nextVersion,
      updatedAt: current.updatedAt,
    };
    versionStatus = 'archived';
    summary = patch.changeSummary || 'Discarded unpublished motion draft';
    auditAction = 'discard_draft';
  } else if (action === 'rollback') {
    if (!patch.targetVersionNumber) {
      throw new ExperienceError('Target version number is required for rollback', 400);
    }
    const { data: verRow } = await supabase
      .from('experience_versions')
      .select('snapshot')
      .eq('entity_type', 'motion')
      .eq('entity_id', 'global-motion-engine')
      .eq('version_number', patch.targetVersionNumber)
      .maybeSingle();

    if (!verRow) {
      throw new ExperienceError(
        `Motion version v${patch.targetVersionNumber} not found`,
        404,
        'VERSION_NOT_FOUND'
      );
    }
    const snap = asRecord((verRow as { snapshot?: unknown }).snapshot);
    const restoredCore = normalizeMotionCore(snap.draftSettings ?? snap);
    next = {
      ...restoredCore,
      draftSettings: null,
      hasUnpublishedDraft: false,
      draftUpdatedAt: null,
      currentVersion: nextVersion,
      updatedAt: nowIso,
    };
    summary = patch.changeSummary || `Rolled back motion engine to v${patch.targetVersionNumber}`;
    auditAction = 'rollback';
  } else {
    next = {
      ...patchedCore,
      draftSettings: null,
      hasUnpublishedDraft: false,
      draftUpdatedAt: null,
      currentVersion: nextVersion,
      updatedAt: nowIso,
    };
  }

  const { error } = await supabase
    .from('experience_brand_settings')
    .update({
      motion_settings: next,
      updated_by: actorId,
    })
    .eq('id', true);

  if (error) {
    throw new ExperienceError('Failed to save motion engine settings', 500);
  }

  await insertVersionSnapshot(supabase, {
    entityType: 'motion',
    entityId: 'global-motion-engine',
    versionNumber: nextVersion,
    workflowStatus: versionStatus,
    snapshot: next as unknown as Record<string, unknown>,
    changeSummary: summary,
    createdBy: actorId,
  });

  await insertAudit(supabase, {
    actorId,
    entityType: 'motion',
    entityId: 'global-motion-engine',
    action: auditAction,
    details: {
      presetId: patchedCore.presetId,
      speed: patchedCore.speed,
      intensity: patchedCore.intensity,
      version: nextVersion,
      hasDraft: Boolean(next.draftSettings),
    },
  });

  if (action !== 'save_draft' && action !== 'discard_draft') {
    invalidateExperienceCaches('/');
    invalidateExperienceCaches('/menu');
    invalidateExperienceCaches('/about');
    invalidateExperienceCaches('/contact');
    invalidateExperienceCaches('/reviews');
  }
  return next;
}

export async function getHomepagePublicityOperational(): Promise<{
  publicity: ExperienceHomepagePublicitySettings;
  schemaReady: boolean;
}> {
  const supabase = db();
  if (!supabase) {
    return { publicity: DEFAULT_PUBLICITY_SETTINGS, schemaReady: false };
  }

  const { data, error } = await supabase
    .from('experience_brand_settings')
    .select('publicity_settings')
    .eq('id', true)
    .maybeSingle();

  if (error) {
    if (isMissingSchemaError(error)) {
      return { publicity: DEFAULT_PUBLICITY_SETTINGS, schemaReady: false };
    }
    throw new ExperienceError('Failed to load homepage publicity settings', 500);
  }

  const rec = (data ?? {}) as Record<string, unknown>;
  const hasColumn = 'publicity_settings' in rec;
  return {
    publicity: hasColumn
      ? normalizePublicitySettings(rec.publicity_settings)
      : DEFAULT_PUBLICITY_SETTINGS,
    schemaReady: hasColumn,
  };
}

export async function updateHomepagePublicitySettings(
  patch: Partial<ExperienceHomepagePublicitySettings> & { changeSummary?: string },
  actorId: string
): Promise<ExperienceHomepagePublicitySettings> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const { publicity: current, schemaReady } = await getHomepagePublicityOperational();
  if (!schemaReady) {
    throw new ExperienceError(
      'Publicity settings column missing — apply migration 0031 first.',
      503,
      'SCHEMA_NOT_READY'
    );
  }

  const nowIso = new Date().toISOString();
  const next: ExperienceHomepagePublicitySettings = {
    homepagePublicityEnabled:
      patch.homepagePublicityEnabled ?? current.homepagePublicityEnabled,
    showPromoBanners: patch.showPromoBanners ?? current.showPromoBanners,
    showCampaignHero: patch.showCampaignHero ?? current.showCampaignHero,
    showCampaignFeaturedProducts:
      patch.showCampaignFeaturedProducts ?? current.showCampaignFeaturedProducts,
    showCampaignCtas: patch.showCampaignCtas ?? current.showCampaignCtas,
    activeCampaignIds: patch.activeCampaignIds ?? current.activeCampaignIds,
    dailySpendLimitGhs: patch.dailySpendLimitGhs ?? current.dailySpendLimitGhs,
    monthlySpendLimitGhs: patch.monthlySpendLimitGhs ?? current.monthlySpendLimitGhs,
    requireOwnerSpendApproval:
      patch.requireOwnerSpendApproval ?? current.requireOwnerSpendApproval,
    updatedAt: nowIso,
  };

  const { error } = await supabase
    .from('experience_brand_settings')
    .update({
      publicity_settings: next,
      updated_by: actorId,
    })
    .eq('id', true);

  if (error) {
    throw new ExperienceError('Failed to save homepage publicity settings', 500);
  }

  await insertAudit(supabase, {
    actorId,
    entityType: 'publicity',
    entityId: 'homepage-publicity',
    action: 'update_publicity',
    details: {
      homepagePublicityEnabled: next.homepagePublicityEnabled,
      dailySpendLimitGhs: next.dailySpendLimitGhs,
      monthlySpendLimitGhs: next.monthlySpendLimitGhs,
      changeSummary: patch.changeSummary || null,
    },
  });

  invalidateExperienceCaches('/');
  invalidateExperienceCaches('/menu');
  return next;
}

export async function recordWebsiteCampaignTelemetry(params: {
  campaignId: string;
  eventType: 'impression' | 'click';
  placement: string;
}): Promise<boolean> {
  const supabase = db();
  if (!supabase) return false;

  const { data: camp } = await supabase
    .from('experience_campaigns')
    .select('id,status,approved_at,published_at,scheduled_publish_at,expires_at')
    .eq('id', params.campaignId)
    .maybeSingle();

  if (!camp) return false;
  const rec = camp as Record<string, unknown>;
  if (
    !isWithinPublicationWindow({
      status: asString(rec.status),
      approvedAt: asNullableString(rec.approved_at),
      publishedAt: asNullableString(rec.published_at),
      scheduledPublishAt: asNullableString(rec.scheduled_publish_at),
      expiresAt: asNullableString(rec.expires_at),
    })
  ) {
    return false;
  }

  const today = new Date().toISOString().slice(0, 10);
  const { data: existing } = await supabase
    .from('experience_ad_metrics')
    .select('id,impressions,clicks')
    .eq('campaign_id', params.campaignId)
    .eq('channel', params.placement)
    .eq('source', 'website_telemetry')
    .eq('recorded_date', today)
    .maybeSingle();

  if (existing) {
    const cur = existing as Record<string, unknown>;
    await supabase
      .from('experience_ad_metrics')
      .update({
        impressions:
          Number(cur.impressions ?? 0) + (params.eventType === 'impression' ? 1 : 0),
        clicks: Number(cur.clicks ?? 0) + (params.eventType === 'click' ? 1 : 0),
      })
      .eq('id', asString(cur.id));
  } else {
    await supabase.from('experience_ad_metrics').insert({
      campaign_id: params.campaignId,
      channel: params.placement,
      source: 'website_telemetry',
      reach: null,
      impressions: params.eventType === 'impression' ? 1 : 0,
      clicks: params.eventType === 'click' ? 1 : 0,
      conversions: null,
      spend_amount: 0,
      spend_currency: 'GHS',
      recorded_date: today,
      is_connected_verified: true,
    });
  }

  return true;
}

export async function listExperienceTemplates(): Promise<{
  templates: ExperienceTemplateRecord[];
  schemaReady: boolean;
}> {
  const supabase = db();
  if (!supabase) return { templates: [], schemaReady: false };

  const { data, error } = await supabase
    .from('experience_templates')
    .select('*')
    .order('is_system', { ascending: false })
    .order('updated_at', { ascending: false });

  if (error) {
    if (isMissingSchemaError(error)) return { templates: [], schemaReady: false };
    throw new ExperienceError('Failed to load templates', 500);
  }

  return {
    templates: (data ?? []).map((row) => mapTemplate(row as Record<string, unknown>)),
    schemaReady: true,
  };
}

export async function createExperienceTemplate(
  input: z.infer<typeof experienceTemplateCreateSchema>,
  actorId: string
): Promise<ExperienceTemplateRecord> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  let sourceBlueprint: unknown[] = input.sectionsBlueprint;
  let sourceDescription = input.description;
  let sourceThemeSlug = input.recommendedThemeSlug ?? null;

  if (input.duplicateFromId) {
    const { data: src } = await supabase
      .from('experience_templates')
      .select('*')
      .eq('id', input.duplicateFromId)
      .maybeSingle();
    if (src) {
      const mappedSrc = mapTemplate(src as Record<string, unknown>);
      sourceBlueprint = mappedSrc.sectionsBlueprint;
      sourceDescription = sourceDescription || mappedSrc.description;
      sourceThemeSlug = sourceThemeSlug ?? mappedSrc.recommendedThemeSlug;
    }
  }

  const { data, error } = await supabase
    .from('experience_templates')
    .insert({
      slug: input.slug,
      name: input.name,
      category: input.category,
      description: sourceDescription,
      thumbnail_url: input.thumbnailUrl ?? null,
      recommended_theme_slug: sourceThemeSlug,
      sections_blueprint: sourceBlueprint,
      is_system: false,
      created_by: actorId,
    })
    .select('*')
    .single();

  if (error || !data) {
    const code = String((error as { code?: unknown })?.code ?? '');
    if (code === '23505') {
      throw new ExperienceError('A template with this slug already exists.', 409, 'DUPLICATE_SLUG');
    }
    if (code === '23514') {
      throw new ExperienceError(
        'Apply migration 0038_brand_management_extensions.sql to save templates in this category.',
        400,
        'SCHEMA_MIGRATION_REQUIRED'
      );
    }
    throw new ExperienceError('Failed to create template', 500);
  }

  const mapped = mapTemplate(data as Record<string, unknown>);
  await insertAudit(supabase, {
    actorId,
    entityType: 'template',
    entityId: mapped.id,
    action: input.duplicateFromId ? 'duplicate' : 'create',
    details: { slug: mapped.slug, category: mapped.category },
  });

  return mapped;
}

export async function updateExperienceTemplate(
  id: string,
  input: z.infer<typeof experienceTemplatePatchSchema>,
  actorId: string
): Promise<ExperienceTemplateRecord | null> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const updates: Record<string, unknown> = {};
  if (input.name !== undefined) updates.name = input.name;
  if (input.category !== undefined) updates.category = input.category;
  if (input.description !== undefined) updates.description = input.description;
  if (input.thumbnailUrl !== undefined) updates.thumbnail_url = input.thumbnailUrl;
  if (input.recommendedThemeSlug !== undefined) {
    updates.recommended_theme_slug = input.recommendedThemeSlug;
  }
  if (input.isArchived !== undefined) {
    updates.is_archived = input.isArchived;
  }
  if (input.sectionsBlueprint !== undefined) {
    updates.sections_blueprint = input.sectionsBlueprint;
  }

  const { data, error } = await supabase
    .from('experience_templates')
    .update(updates)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) {
    const code = String((error as { code?: unknown })?.code ?? '');
    if (code === '42703' || code === '23514') {
      throw new ExperienceError(
        'Apply migration 0038_brand_management_extensions.sql to archive or categorize this template.',
        400,
        'SCHEMA_MIGRATION_REQUIRED'
      );
    }
    throw new ExperienceError('Failed to update template', 500);
  }
  if (!data) return null;

  await insertAudit(supabase, {
    actorId,
    entityType: 'template',
    entityId: id,
    action: 'update',
    details: { fields: Object.keys(updates) },
  });

  return mapTemplate(data as Record<string, unknown>);
}

export async function deleteExperienceTemplate(
  id: string,
  actorId: string
): Promise<boolean> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const { data: existing } = await supabase
    .from('experience_templates')
    .select('id,is_system,name')
    .eq('id', id)
    .maybeSingle();

  if (!existing) return false;
  if (Boolean((existing as { is_system?: unknown }).is_system)) {
    throw new ExperienceError(
      'System starter blueprints are read-only protected; duplicate them to customize.',
      409,
      'SYSTEM_PROTECTED'
    );
  }

  const { error } = await supabase.from('experience_templates').delete().eq('id', id);
  if (error) throw new ExperienceError('Failed to delete custom template', 500);

  await insertAudit(supabase, {
    actorId,
    entityType: 'template',
    entityId: id,
    action: 'delete',
    details: { name: asString((existing as Record<string, unknown>).name) },
  });

  return true;
}

export async function listVersionsForEntity(
  entityType: ExperienceVersionRecord['entityType'],
  entityId: string
): Promise<ExperienceVersionRecord[]> {
  const supabase = db();
  if (!supabase) return [];

  const { data } = await supabase
    .from('experience_versions')
    .select('*')
    .eq('entity_type', entityType)
    .eq('entity_id', entityId)
    .order('version_number', { ascending: false })
    .limit(25);

  return (data ?? []).map((row) => mapVersion(row as Record<string, unknown>));
}

export async function listRecentAuditLogs(limit = 30): Promise<ExperienceAuditRecord[]> {
  const supabase = db();
  if (!supabase) return [];

  const { data } = await supabase
    .from('experience_audit_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  return (data ?? []).map((row) => mapAudit(row as Record<string, unknown>));
}

export async function getExperienceOverview() {
  const [pagesRes, themesRes, campaignsRes, mediaRes, templatesRes, brandRes, logs] =
    await Promise.all([
      listExperiencePages(),
      listExperienceThemes(),
      listExperienceCampaigns(),
      listExperienceMediaAssets(),
      listExperienceTemplates(),
      getBrandSettingsOperational(),
      listRecentAuditLogs(25),
    ]);

  const schemaReady =
    pagesRes.schemaReady &&
    themesRes.schemaReady &&
    campaignsRes.schemaReady &&
    mediaRes.schemaReady &&
    templatesRes.schemaReady &&
    brandRes.schemaReady;

  return {
    schemaReady,
    pages: pagesRes.pages,
    themes: themesRes.themes,
    campaigns: campaignsRes.campaigns,
    mediaCount: mediaRes.assets.length,
    templatesCount: templatesRes.templates.length,
    brand: brandRes.brand,
    recentAuditLogs: logs,
  };
}

/**
 * Transitions a page, theme, campaign, or global brand entity across
 * DRAFT -> PREVIEW -> APPROVAL -> SCHEDULED -> PUBLISHED -> ARCHIVED
 * or performs a versioned ROLLBACK.
 */
export async function transitionExperienceWorkflow(params: {
  entityType: 'page' | 'theme' | 'campaign' | 'brand';
  entityId: string;
  action: ExperienceWorkflowAction;
  actorId: string;
  canApproveOrPublish: boolean;
  isOwnerReauthed: boolean;
  scheduledPublishAt?: string | null;
  expiresAt?: string | null;
  changeSummary?: string;
  approvalNotes?: string;
  targetVersionNumber?: number;
}): Promise<{
  entityType: string;
  entityId: string;
  status: ExperienceWorkflowStatus;
  highImpact: boolean;
}> {
  const supabase = db();
  if (!supabase) throw new ExperienceError('Database service is unavailable', 503);

  const nowIso = new Date().toISOString();

  if (
    (params.action === 'approve' ||
      params.action === 'schedule' ||
      params.action === 'publish' ||
      params.action === 'rollback') &&
    !params.canApproveOrPublish
  ) {
    throw new ExperienceError(
      'Administrator role with experience.publish permission is required for approval and publishing.',
      403,
      'FORBIDDEN'
    );
  }

  // Handle singleton Global Brand entity
  if (params.entityType === 'brand') {
    const highImpact = isHighImpactExperienceMutation({
      entityType: 'brand',
      action: params.action,
    });
    if (highImpact && !params.isOwnerReauthed) {
      throw new ExperienceError(
        'Fresh owner identity confirmation is required before publishing global branding changes.',
        403,
        'REAUTH_REQUIRED'
      );
    }

    const { brand } = await getBrandSettingsOperational();

    if (params.action === 'rollback') {
      if (!params.targetVersionNumber) {
        throw new ExperienceError('Target version number is required for rollback', 400);
      }
      const { data: versionRow } = await supabase
        .from('experience_versions')
        .select('*')
        .eq('entity_type', 'brand')
        .eq('entity_id', 'global-brand')
        .eq('version_number', params.targetVersionNumber)
        .maybeSingle();

      if (!versionRow) throw new ExperienceError('Version snapshot not found', 404);
      const rawSnap = asRecord(versionRow.snapshot);
      const snapDraft = asRecord(rawSnap.draftPayload);
      const snap =
        Object.keys(snapDraft).length > 0 ? { ...rawSnap, ...snapDraft } : rawSnap;
      const nextVersion = brand.currentVersion + 1;

      await supabase
        .from('experience_brand_settings')
        .update({
          brand_name: asString(snap.brandName, brand.brandName),
          wordmark_prefix: asString(snap.wordmarkPrefix, brand.wordmarkPrefix),
          wordmark_sub: asString(snap.wordmarkSub, brand.wordmarkSub),
          tagline: asString(snap.tagline, brand.tagline),
          description: asString(snap.description, brand.description),
          logo_light_url: asNullableString(snap.logoLightUrl),
          logo_dark_url: asNullableString(snap.logoDarkUrl),
          favicon_url: asNullableString(snap.faviconUrl),
          default_timezone: asString(snap.defaultTimezone, brand.defaultTimezone ?? 'Africa/Accra'),
          logo_system:
            asRecord(snap.logoSystem).primaryLogoUrl !== undefined
              ? asRecord(snap.logoSystem)
              : brand.logoSystem ?? DEFAULT_LOGO_SYSTEM,
          iconography_manifest:
            asRecord(snap.iconographyManifest).faviconUrl !== undefined
              ? asRecord(snap.iconographyManifest)
              : brand.iconographyManifest ?? DEFAULT_ICONOGRAPHY_MANIFEST,
          color_tokens:
            asRecord(snap.colorTokens).primaryBrand !== undefined
              ? asRecord(snap.colorTokens)
              : brand.colorTokens ?? DEFAULT_BRAND_COLOR_TOKENS,
          typography_tokens:
            asRecord(snap.typographyTokens).primaryFont !== undefined
              ? asRecord(snap.typographyTokens)
              : brand.typographyTokens ?? DEFAULT_BRAND_TYPOGRAPHY_TOKENS,
          component_guidelines:
            asRecord(snap.componentGuidelines).buttonRadius !== undefined
              ? asRecord(snap.componentGuidelines)
              : brand.componentGuidelines ?? DEFAULT_COMPONENT_GUIDELINES,
          brand_voice_guidelines:
            asRecord(snap.brandVoiceGuidelines).tone
              ? asRecord(snap.brandVoiceGuidelines)
              : brand.brandVoiceGuidelines ?? DEFAULT_BRAND_VOICE_GUIDELINES,
          social_links: asRecord(snap.socialLinks),
          legal_links: Array.isArray(snap.legalLinks) ? snap.legalLinks : brand.legalLinks,
          default_seo_title: asString(snap.defaultSeoTitle, brand.defaultSeoTitle),
          default_seo_description: asString(snap.defaultSeoDescription, brand.defaultSeoDescription),
          default_og_image_url: asNullableString(snap.defaultOgImageUrl),
          draft_payload: null,
          status: 'published',
          approved_by: params.actorId,
          approved_at: nowIso,
          published_at: nowIso,
          current_version: nextVersion,
          updated_by: params.actorId,
        })
        .eq('id', true);

      await insertVersionSnapshot(supabase, {
        entityType: 'brand',
        entityId: 'global-brand',
        versionNumber: nextVersion,
        workflowStatus: 'published',
        snapshot: snap,
        changeSummary:
          params.changeSummary || `Rolled back global branding to v${params.targetVersionNumber}`,
        createdBy: params.actorId,
      });

      await insertAudit(supabase, {
        actorId: params.actorId,
        entityType: 'brand',
        entityId: 'global-brand',
        action: 'rollback',
        fromStatus: brand.status,
        toStatus: 'published',
        details: { targetVersionNumber: params.targetVersionNumber, version: nextVersion },
      });

      invalidateExperienceCaches();
      return { entityType: 'brand', entityId: 'global-brand', status: 'published', highImpact: true };
    }

    const nextStatusRaw = resolveTargetStatusForAction(params.action);
    if (nextStatusRaw === 'scheduled' || nextStatusRaw === 'archived') {
      throw new ExperienceError('Global Brand settings use Draft -> Preview -> Approved -> Published.', 400);
    }

    const nextVersion = brand.currentVersion + 1;
    const updates: Record<string, unknown> = {
      status: nextStatusRaw,
      current_version: nextVersion,
      updated_by: params.actorId,
    };

    if (params.action === 'submit_preview') {
      updates.review_stage = 'submitted';
      updates.submitted_by = params.actorId;
      updates.submitted_at = nowIso;
    } else if (params.action === 'mark_reviewed') {
      updates.review_stage = 'reviewed';
      updates.reviewed_by = params.actorId;
      updates.reviewed_at = nowIso;
      if (params.approvalNotes) updates.approval_notes = params.approvalNotes;
    } else if (params.action === 'request_changes') {
      updates.review_stage = 'changes_requested';
      if (params.approvalNotes) updates.approval_notes = params.approvalNotes;
    } else if (params.action === 'approve') {
      updates.review_stage = 'approved';
      updates.approved_by = params.actorId;
      updates.approved_at = nowIso;
      if (params.approvalNotes) updates.approval_notes = params.approvalNotes;
    } else if (params.action === 'publish') {
      updates.published_by = params.actorId;
    }

    if (params.action === 'publish') {
      if (!brand.approvedAt && brand.status !== 'approved') {
        throw new ExperienceError('Global branding changes must be approved before publishing.', 409);
      }
      const d = brand.draftPayload;
      if (d) {
        if (d.brandName) updates.brand_name = d.brandName;
        if (d.wordmarkPrefix) updates.wordmark_prefix = d.wordmarkPrefix;
        if (d.wordmarkSub) updates.wordmark_sub = d.wordmarkSub;
        if (d.tagline) updates.tagline = d.tagline;
        if (d.description) updates.description = d.description;
        if (d.logoLightUrl !== undefined) updates.logo_light_url = d.logoLightUrl;
        if (d.logoDarkUrl !== undefined) updates.logo_dark_url = d.logoDarkUrl;
        if (d.faviconUrl !== undefined) updates.favicon_url = d.faviconUrl;
        if (d.defaultTimezone) updates.default_timezone = d.defaultTimezone;
        if (d.logoSystem !== undefined) updates.logo_system = d.logoSystem;
        if (d.iconographyManifest !== undefined) {
          updates.iconography_manifest = d.iconographyManifest;
        }
        if (d.colorTokens !== undefined) updates.color_tokens = d.colorTokens;
        if (d.typographyTokens !== undefined) updates.typography_tokens = d.typographyTokens;
        if (d.componentGuidelines !== undefined) {
          updates.component_guidelines = d.componentGuidelines;
        }
        if (d.brandVoiceGuidelines !== undefined) {
          updates.brand_voice_guidelines = d.brandVoiceGuidelines;
        }
        if (d.socialLinks !== undefined) updates.social_links = d.socialLinks;
        if (d.legalLinks !== undefined) updates.legal_links = d.legalLinks;
        if (d.defaultSeoTitle) updates.default_seo_title = d.defaultSeoTitle;
        if (d.defaultSeoDescription) updates.default_seo_description = d.defaultSeoDescription;
        if (d.defaultOgImageUrl !== undefined) updates.default_og_image_url = d.defaultOgImageUrl;
      }
      updates.draft_payload = null;
      updates.approved_by = brand.approvedBy ?? params.actorId;
      updates.approved_at = brand.approvedAt ?? nowIso;
      updates.published_at = nowIso;
    }

    const { error } = await supabase
      .from('experience_brand_settings')
      .update(updates)
      .eq('id', true);

    if (error) throw new ExperienceError('Failed to transition global brand settings', 500);

    await insertVersionSnapshot(supabase, {
      entityType: 'brand',
      entityId: 'global-brand',
      versionNumber: nextVersion,
      workflowStatus: nextStatusRaw,
      snapshot: { ...brand, ...updates },
      changeSummary: params.changeSummary || `Brand workflow action: ${params.action}`,
      createdBy: params.actorId,
    });

    await insertAudit(supabase, {
      actorId: params.actorId,
      entityType: 'brand',
      entityId: 'global-brand',
      action: params.action,
      fromStatus: brand.status,
      toStatus: nextStatusRaw,
      details: { version: nextVersion },
    });

    if (nextStatusRaw === 'published') invalidateExperienceCaches();

    return {
      entityType: 'brand',
      entityId: 'global-brand',
      status: nextStatusRaw,
      highImpact,
    };
  }

  // Handle Page, Theme, or Campaign workflow transitions
  const tableName =
    params.entityType === 'page'
      ? 'experience_pages'
      : params.entityType === 'theme'
        ? 'experience_themes'
        : 'experience_campaigns';

  const { data: row } = await supabase.from(tableName).select('*').eq('id', params.entityId).maybeSingle();
  if (!row) throw new ExperienceError('Record not found', 404, 'NOT_FOUND');

  const raw = row as Record<string, unknown>;
  const currentStatus = asString(raw.status, 'draft') as ExperienceWorkflowStatus;
  const routePath = params.entityType === 'page' ? asString(raw.route_path, '/') : null;
  const requiresHighImpactApproval = Boolean(
    raw.requires_high_impact_approval ?? raw.is_high_impact
  );
  const kind = params.entityType === 'campaign' ? asString(raw.kind) : null;

  const highImpact = isHighImpactExperienceMutation({
    entityType: params.entityType,
    action: params.action,
    routePath,
    requiresHighImpactApproval,
    isHighImpact: Boolean(raw.is_high_impact),
    kind,
  });

  if (highImpact && !params.isOwnerReauthed) {
    throw new ExperienceError(
      'This high-impact action requires fresh owner password or authenticator verification.',
      403,
      'REAUTH_REQUIRED'
    );
  }

  if (params.action === 'rollback') {
    if (!params.targetVersionNumber) {
      throw new ExperienceError('Target version number is required for rollback', 400);
    }
    const { data: verRow } = await supabase
      .from('experience_versions')
      .select('*')
      .eq('entity_type', params.entityType)
      .eq('entity_id', params.entityId)
      .eq('version_number', params.targetVersionNumber)
      .maybeSingle();

    if (!verRow) throw new ExperienceError('Version snapshot not found', 404);
    const snap = asRecord(verRow.snapshot);
    const nextVersion = Number(raw.current_version ?? 1) + 1;

    if (params.entityType === 'page') {
      const targetPublish = verRow.workflow_status === 'published';
      if (targetPublish && routePath) {
        await supabase
          .from('experience_pages')
          .update({ status: 'archived' })
          .eq('route_path', routePath)
          .eq('status', 'published')
          .neq('id', params.entityId);
      }

      await supabase
        .from('experience_pages')
        .update({
          title: asString(snap.title, asString(raw.title)),
          summary: asString(snap.summary),
          layout_preset: asString(snap.layoutPreset, asString(raw.layout_preset, 'cinematic-showcase')),
          seo_title: asString(snap.seoTitle),
          seo_description: asString(snap.seoDescription),
          og_image_url: asNullableString(snap.ogImageUrl),
          canonical_url: asNullableString(snap.canonicalUrl),
          keywords: Array.isArray(snap.keywords) ? snap.keywords : [],
          theme_id: snap.themeId !== undefined ? asNullableString(snap.themeId) : asNullableString(raw.theme_id),
          requires_high_impact_approval:
            snap.requiresHighImpactApproval !== undefined
              ? Boolean(snap.requiresHighImpactApproval)
              : Boolean(raw.requires_high_impact_approval),
          status: targetPublish ? 'published' : 'draft',
          approved_by: targetPublish ? params.actorId : null,
          approved_at: targetPublish ? nowIso : null,
          published_at: targetPublish ? nowIso : null,
          published_by: targetPublish ? params.actorId : null,
          draft_payload: null,
          draft_status: 'none',
          has_unpublished_draft: false,
          current_version: nextVersion,
          updated_by: params.actorId,
        })
        .eq('id', params.entityId);

      const snapSections = Array.isArray(snap.sections) ? snap.sections : [];
      if (snapSections.length > 0) {
        await supabase.from('experience_sections').delete().eq('page_id', params.entityId);
        await supabase.from('experience_sections').insert(
          snapSections.map((s, idx) => {
            const sec = asRecord(s);
            const secStatus = asString(sec.status, 'published');
            const normalizedSecStatus = ['draft', 'preview', 'published', 'scheduled', 'archived'].includes(secStatus)
              ? secStatus
              : 'published';
            return {
              page_id: params.entityId,
              section_key: asString(sec.sectionKey, `sec-${idx + 1}`),
              section_type: asString(sec.sectionType, 'rich_content'),
              title: asString(sec.title, `Section ${idx + 1}`),
              sort_order: idx + 1,
              is_visible: sec.isVisible !== false,
              status: normalizedSecStatus,
              scheduled_publish_at: asNullableString(sec.scheduledPublishAt),
              expires_at: asNullableString(sec.expiresAt),
              archived_at:
                normalizedSecStatus === 'archived'
                  ? asNullableString(sec.archivedAt) ?? nowIso
                  : null,
              content: sanitizeSectionContentRecord(asRecord(sec.content)),
              motion_config: asRecord(sec.motionConfig),
            };
          })
        );
      }

      const restored = await getExperiencePageById(params.entityId);
      await insertVersionSnapshot(supabase, {
        entityType: 'page',
        entityId: params.entityId,
        versionNumber: nextVersion,
        workflowStatus: targetPublish ? 'published' : 'draft',
        snapshot: (restored ?? snap) as unknown as Record<string, unknown>,
        previousSnapshot: raw,
        approvedBy: targetPublish ? params.actorId : null,
        approvedAt: targetPublish ? nowIso : null,
        publishedAt: targetPublish ? nowIso : null,
        changeSummary:
          params.changeSummary || `Rolled back to version v${params.targetVersionNumber}`,
        createdBy: params.actorId,
      });

      await insertAudit(supabase, {
        actorId: params.actorId,
        entityType: 'page',
        entityId: params.entityId,
        action: 'rollback',
        fromStatus: currentStatus,
        toStatus: targetPublish ? 'published' : 'draft',
        details: { targetVersionNumber: params.targetVersionNumber, version: nextVersion },
      });

      invalidateExperienceCaches(routePath);
      return {
        entityType: 'page',
        entityId: params.entityId,
        status: targetPublish ? 'published' : 'draft',
        highImpact,
      };
    }

    if (params.entityType === 'theme') {
      const targetPublish = verRow.workflow_status === 'published';
      if (targetPublish) {
        await supabase.from('experience_themes').update({ is_active: false }).neq('id', params.entityId);
      }
      await supabase
        .from('experience_themes')
        .update({
          name: asString(snap.name, asString(raw.name)),
          description: asString(snap.description),
          theme_category: asString(snap.themeCategory, asString(raw.theme_category, 'custom_event')),
          event_name: asString(snap.eventName, asString(raw.event_name)),
          priority_tier: asString(snap.priorityTier, asString(raw.priority_tier, 'seasonal')),
          priority_order: Number(snap.priorityOrder ?? raw.priority_order ?? 100),
          timezone: asString(snap.timezone, asString(raw.timezone, 'Africa/Accra')),
          auto_activate: snap.autoActivate !== undefined ? Boolean(snap.autoActivate) : raw.auto_activate !== false,
          tokens: asRecord(snap.tokens),
          motion_preset: asRecord(snap.motionPreset),
          seasonal_config: asRecord(snap.seasonalConfig),
          draft_payload: null,
          has_unpublished_draft: false,
          draft_updated_at: null,
          is_active: targetPublish ? true : Boolean(raw.is_active),
          status: targetPublish ? 'published' : 'draft',
          approved_by: targetPublish ? params.actorId : null,
          approved_at: targetPublish ? nowIso : null,
          published_at: targetPublish ? nowIso : null,
          current_version: nextVersion,
        })
        .eq('id', params.entityId);

      await insertVersionSnapshot(supabase, {
        entityType: 'theme',
        entityId: params.entityId,
        versionNumber: nextVersion,
        workflowStatus: targetPublish ? 'published' : 'draft',
        snapshot: snap,
        changeSummary: params.changeSummary || `Rolled back theme to v${params.targetVersionNumber}`,
        createdBy: params.actorId,
      });
      await insertAudit(supabase, {
        actorId: params.actorId,
        entityType: 'theme',
        entityId: params.entityId,
        action: 'rollback',
        fromStatus: currentStatus,
        toStatus: targetPublish ? 'published' : 'draft',
        details: { targetVersionNumber: params.targetVersionNumber, version: nextVersion },
      });
      invalidateExperienceCaches();
      return {
        entityType: 'theme',
        entityId: params.entityId,
        status: targetPublish ? 'published' : 'draft',
        highImpact,
      };
    }

    // Campaign rollback
    const targetPublish = verRow.workflow_status === 'published';
    await supabase
      .from('experience_campaigns')
      .update({
        title: asString(snap.title, asString(raw.title)),
        placement: asString(snap.placement, asString(raw.placement)),
        eyebrow: asString(snap.eyebrow),
        headline: asString(snap.headline, asString(raw.headline)),
        subheadline: asString(snap.subheadline),
        body: asString(snap.body),
        cta_label: asString(snap.ctaLabel),
        cta_href: sanitizeExperienceHref(snap.ctaHref, '/menu'),
        image_url: asNullableString(snap.imageUrl),
        image_alt: asString(snap.imageAlt),
        social_channels: Array.isArray(snap.socialChannels) ? snap.socialChannels : [],
        hashtags: Array.isArray(snap.hashtags) ? snap.hashtags : [],
        status: targetPublish ? 'published' : 'draft',
        approved_by: targetPublish ? params.actorId : null,
        approved_at: targetPublish ? nowIso : null,
        published_at: targetPublish ? nowIso : null,
        current_version: nextVersion,
        updated_by: params.actorId,
      })
      .eq('id', params.entityId);

    await insertVersionSnapshot(supabase, {
      entityType: 'campaign',
      entityId: params.entityId,
      versionNumber: nextVersion,
      workflowStatus: targetPublish ? 'published' : 'draft',
      snapshot: snap,
      changeSummary: params.changeSummary || `Rolled back campaign to v${params.targetVersionNumber}`,
      createdBy: params.actorId,
    });
    await insertAudit(supabase, {
      actorId: params.actorId,
      entityType: 'campaign',
      entityId: params.entityId,
      action: 'rollback',
      fromStatus: currentStatus,
      toStatus: targetPublish ? 'published' : 'draft',
      details: { targetVersionNumber: params.targetVersionNumber, version: nextVersion },
    });
    invalidateExperienceCaches();
    return {
      entityType: 'campaign',
      entityId: params.entityId,
      status: targetPublish ? 'published' : 'draft',
      highImpact,
    };
  }

  // Handle isolated staged draft transitions on already-published pages
  if (
    params.entityType === 'page' &&
    currentStatus === 'published' &&
    (Boolean(raw.has_unpublished_draft) || Boolean(raw.draft_payload) || params.action === 'discard_draft') &&
    params.action !== 'archive'
  ) {
    const existingPage = await getExperiencePageById(params.entityId);
    if (!existingPage) throw new ExperienceError('Page not found', 404);

    if (params.action === 'discard_draft') {
      await supabase
        .from('experience_pages')
        .update({
          draft_payload: null,
          draft_status: 'none',
          draft_approved_by: null,
          draft_approved_at: null,
          draft_scheduled_publish_at: null,
          draft_expires_at: null,
          draft_updated_at: null,
          has_unpublished_draft: false,
          updated_by: params.actorId,
        })
        .eq('id', params.entityId);

      await insertAudit(supabase, {
        actorId: params.actorId,
        entityType: 'page',
        entityId: params.entityId,
        action: 'discard_draft',
        fromStatus: existingPage.draftStatus,
        toStatus: 'published',
      });
      return {
        entityType: 'page',
        entityId: params.entityId,
        status: 'published',
        highImpact: false,
      };
    }

    const currentDraftStatus: ExperienceWorkflowStatus =
      existingPage.draftStatus === 'none' ? 'draft' : existingPage.draftStatus;
    const targetDraftStatus = resolveTargetStatusForAction(params.action);
    const draftWillBeApproved =
      params.action === 'approve'
        ? true
        : targetDraftStatus === 'draft' || targetDraftStatus === 'preview'
          ? false
          : Boolean(existingPage.draftApprovedAt);

    if (!canTransitionExperienceStatus(currentDraftStatus, targetDraftStatus, draftWillBeApproved)) {
      throw new ExperienceError(
        `Draft changes must pass Preview & Approval before ${params.action}.`,
        409,
        'INVALID_WORKFLOW_TRANSITION'
      );
    }

    const nextVersion = existingPage.currentVersion + 1;
    const draftPayload = buildDraftPayloadFromPage(existingPage);

    if (targetDraftStatus === 'published') {
      const published = await commitPageDraftToLive(
        supabase,
        existingPage,
        draftPayload,
        params.actorId,
        nowIso,
        nextVersion
      );
      await insertVersionSnapshot(supabase, {
        entityType: 'page',
        entityId: params.entityId,
        versionNumber: nextVersion,
        workflowStatus: 'published',
        snapshot: (published ?? draftPayload) as unknown as Record<string, unknown>,
        approvedBy: existingPage.draftApprovedBy ?? params.actorId,
        approvedAt: existingPage.draftApprovedAt ?? nowIso,
        publishedAt: nowIso,
        changeSummary: params.changeSummary || 'Published staged page draft live',
        createdBy: params.actorId,
      });
      await insertAudit(supabase, {
        actorId: params.actorId,
        entityType: 'page',
        entityId: params.entityId,
        action: 'publish_draft',
        fromStatus: currentDraftStatus,
        toStatus: 'published',
        details: { version: nextVersion, highImpact },
      });
      invalidateExperienceCaches(draftPayload.routePath);
      return {
        entityType: 'page',
        entityId: params.entityId,
        status: 'published',
        highImpact,
      };
    }

    if (
      targetDraftStatus === 'scheduled' &&
      !params.scheduledPublishAt &&
      !existingPage.draftScheduledPublishAt
    ) {
      throw new ExperienceError(
        'Please select a scheduled launch date and time.',
        400,
        'SCHEDULE_TIME_REQUIRED'
      );
    }

    const draftUpdates: Record<string, unknown> = {
      draft_status: targetDraftStatus,
      draft_updated_at: nowIso,
      updated_by: params.actorId,
    };
    if (params.action === 'approve') {
      draftUpdates.draft_approved_by = params.actorId;
      draftUpdates.draft_approved_at = nowIso;
    } else if (targetDraftStatus === 'draft') {
      draftUpdates.draft_approved_by = null;
      draftUpdates.draft_approved_at = null;
    }
    if (params.scheduledPublishAt !== undefined) {
      draftUpdates.draft_scheduled_publish_at = params.scheduledPublishAt;
    }
    if (params.expiresAt !== undefined) {
      draftUpdates.draft_expires_at = params.expiresAt;
    }

    await supabase.from('experience_pages').update(draftUpdates).eq('id', params.entityId);
    await insertAudit(supabase, {
      actorId: params.actorId,
      entityType: 'page',
      entityId: params.entityId,
      action: `draft_${params.action}`,
      fromStatus: currentDraftStatus,
      toStatus: targetDraftStatus,
      details: { highImpact },
    });

    return {
      entityType: 'page',
      entityId: params.entityId,
      status: targetDraftStatus,
      highImpact,
    };
  }

  // Forward / review / approve / schedule / publish / archive transition
  const targetStatus = resolveTargetStatusForAction(params.action);
  const existingApprovedAt = asNullableString(raw.approved_at);
  const willBeApproved =
    params.action === 'approve'
      ? true
      : targetStatus === 'draft' || targetStatus === 'preview'
        ? false
        : Boolean(existingApprovedAt);

  if (!canTransitionExperienceStatus(currentStatus, targetStatus, willBeApproved)) {
    throw new ExperienceError(
      `Cannot move ${params.entityType} from "${currentStatus}" to "${targetStatus}" without completing Preview & Approval first.`,
      409,
      'INVALID_WORKFLOW_TRANSITION'
    );
  }

  if (targetStatus === 'scheduled' && !params.scheduledPublishAt && !raw.scheduled_publish_at) {
    throw new ExperienceError(
      'Please select a scheduled publication date and time.',
      400,
      'SCHEDULE_TIME_REQUIRED'
    );
  }

  const nextVersion = Number(raw.current_version ?? 1) + 1;
  const updates: Record<string, unknown> = {
    status: targetStatus,
    current_version: nextVersion,
  };
  if (params.entityType !== 'theme') {
    updates.updated_by = params.actorId;
  }

  if (params.action === 'submit_preview') {
    updates.review_stage = 'submitted';
    updates.submitted_by = params.actorId;
    updates.submitted_at = nowIso;
  } else if (params.action === 'mark_reviewed') {
    updates.review_stage = 'reviewed';
    updates.reviewed_by = params.actorId;
    updates.reviewed_at = nowIso;
    if (params.approvalNotes) updates.approval_notes = params.approvalNotes;
  } else if (params.action === 'request_changes') {
    updates.review_stage = 'changes_requested';
    updates.approved_by = null;
    updates.approved_at = null;
    updates.published_at = null;
    if (params.approvalNotes) updates.approval_notes = params.approvalNotes;
  } else if (params.action === 'approve') {
    updates.review_stage = 'approved';
    updates.approved_by = params.actorId;
    updates.approved_at = nowIso;
    if (params.approvalNotes) updates.approval_notes = params.approvalNotes;
  } else if (targetStatus === 'draft') {
    updates.review_stage = 'none';
    updates.approved_by = null;
    updates.approved_at = null;
    updates.published_at = null;
  }

  if (params.scheduledPublishAt !== undefined) {
    updates.scheduled_publish_at = params.scheduledPublishAt;
  }
  if (params.expiresAt !== undefined) {
    updates.expires_at = params.expiresAt;
  }

  if (targetStatus === 'published') {
    updates.published_at = nowIso;
    updates.published_by = params.actorId;

    if (params.entityType === 'campaign' && raw.theme_id) {
      const cp = normalizeCoordinatedPlacements(raw.coordinated_placements);
      if (cp.autoActivateTheme) {
        await supabase.from('experience_themes').update({ is_active: false }).neq('id', raw.theme_id);
        await supabase
          .from('experience_themes')
          .update({
            status: 'published',
            is_active: true,
            approved_by: params.actorId,
            approved_at: nowIso,
            published_at: nowIso,
          })
          .eq('id', raw.theme_id);
      }
    }

    if (params.entityType === 'page' && routePath) {
      await supabase
        .from('experience_pages')
        .update({ status: 'archived' })
        .eq('route_path', routePath)
        .eq('status', 'published')
        .neq('id', params.entityId);
    }
    if (params.entityType === 'theme') {
      if (Boolean(raw.has_unpublished_draft) && raw.draft_payload) {
        const dp = asRecord(raw.draft_payload);
        if (dp.name) updates.name = dp.name;
        if (dp.description !== undefined) updates.description = dp.description;
        if (dp.themeCategory) updates.theme_category = dp.themeCategory;
        if (dp.eventName !== undefined) updates.event_name = dp.eventName;
        if (dp.priorityTier) updates.priority_tier = dp.priorityTier;
        if (dp.priorityOrder !== undefined) updates.priority_order = dp.priorityOrder;
        if (dp.isSeasonal !== undefined) updates.is_seasonal = dp.isSeasonal;
        if (dp.seasonTag !== undefined) updates.season_tag = dp.seasonTag;
        if (dp.timezone) updates.timezone = dp.timezone;
        if (dp.autoActivate !== undefined) updates.auto_activate = dp.autoActivate;
        if (dp.tokens) updates.tokens = dp.tokens;
        if (dp.motionPreset) updates.motion_preset = dp.motionPreset;
        if (dp.seasonalConfig) updates.seasonal_config = dp.seasonalConfig;
      }
      updates.draft_payload = null;
      updates.has_unpublished_draft = false;
      updates.draft_updated_at = null;
      await supabase.from('experience_themes').update({ is_active: false }).neq('id', params.entityId);
      updates.is_active = true;
    }
  } else if (targetStatus === 'paused') {
    updates.paused_at = nowIso;
  } else if (targetStatus === 'completed') {
    updates.completed_at = nowIso;
  } else if (targetStatus === 'archived' && params.entityType === 'theme') {
    if (Boolean(raw.is_default_brand) || asString(raw.slug) === 'brielle-obsidian-emerald') {
      throw new ExperienceError(
        'Cannot archive the flagship BRIELLE default brand theme.',
        409,
        'DEFAULT_PROTECTED'
      );
    }
    updates.is_active = false;
  }

  const { data: updatedRow, error } = await supabase
    .from(tableName)
    .update(updates)
    .eq('id', params.entityId)
    .select('*')
    .single();

  if (error || !updatedRow) {
    throw new ExperienceError('Failed to transition workflow status', 500);
  }

  let snapshotObj: Record<string, unknown> = updatedRow as Record<string, unknown>;
  if (params.entityType === 'page') {
    const fullPage = await getExperiencePageById(params.entityId);
    if (fullPage) snapshotObj = fullPage as unknown as Record<string, unknown>;
  } else if (params.entityType === 'theme') {
    snapshotObj = mapTheme(updatedRow as Record<string, unknown>) as unknown as Record<string, unknown>;
  } else {
    snapshotObj = mapCampaign(updatedRow as Record<string, unknown>) as unknown as Record<string, unknown>;
  }

  await insertVersionSnapshot(supabase, {
    entityType: params.entityType,
    entityId: params.entityId,
    versionNumber: nextVersion,
    workflowStatus: targetStatus,
    snapshot: snapshotObj,
    previousSnapshot: raw,
    approvedBy: asNullableString((updatedRow as Record<string, unknown>).approved_by),
    approvedAt: asNullableString((updatedRow as Record<string, unknown>).approved_at),
    publishedAt: asNullableString((updatedRow as Record<string, unknown>).published_at),
    changeSummary: params.changeSummary || `Transitioned ${currentStatus} -> ${targetStatus}`,
    createdBy: params.actorId,
  });

  await insertAudit(supabase, {
    actorId: params.actorId,
    entityType: params.entityType,
    entityId: params.entityId,
    action: params.action,
    fromStatus: currentStatus,
    toStatus: targetStatus,
    details: { version: nextVersion, highImpact },
  });

  if (
    targetStatus === 'published' ||
    targetStatus === 'paused' ||
    targetStatus === 'completed' ||
    currentStatus === 'published'
  ) {
    invalidateExperienceCaches(routePath);
  }

  return {
    entityType: params.entityType,
    entityId: params.entityId,
    status: targetStatus,
    highImpact,
  };
}
