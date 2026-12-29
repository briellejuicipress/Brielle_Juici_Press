import type {
  ExperienceWorkflowAction,
  ExperienceWorkflowStatus,
} from './types.ts';

const ALLOWED_TRANSITIONS: Record<ExperienceWorkflowStatus, readonly ExperienceWorkflowStatus[]> = {
  draft: ['preview', 'archived'],
  preview: ['draft', 'approved', 'archived'],
  approved: ['draft', 'preview', 'scheduled', 'published', 'archived'],
  scheduled: ['draft', 'approved', 'published', 'completed', 'archived'],
  published: ['draft', 'approved', 'paused', 'completed', 'archived'],
  paused: ['draft', 'approved', 'published', 'completed', 'archived'],
  completed: ['draft', 'archived'],
  archived: ['draft'],
};

/**
 * Evaluates whether an experience entity may move from `from` to `to` under
 * BRIELLE's DRAFT -> PREVIEW -> APPROVAL -> SCHEDULED -> PUBLISHED -> ARCHIVED pipeline.
 */
export function canTransitionExperienceStatus(
  from: ExperienceWorkflowStatus,
  to: ExperienceWorkflowStatus,
  hasApproval: boolean
): boolean {
  if (from === to) return true;
  if (!ALLOWED_TRANSITIONS[from]?.includes(to)) {
    return false;
  }
  if ((to === 'scheduled' || to === 'published') && !hasApproval) {
    return false;
  }
  return true;
}

/**
 * Resolves the target status for a workflow action.
 */
export function resolveTargetStatusForAction(
  action: ExperienceWorkflowAction
): ExperienceWorkflowStatus {
  switch (action) {
    case 'submit_preview':
    case 'mark_reviewed':
      return 'preview';
    case 'request_changes':
    case 'discard_draft':
      return 'draft';
    case 'approve':
      return 'approved';
    case 'schedule':
      return 'scheduled';
    case 'publish':
      return 'published';
    case 'pause':
      return 'paused';
    case 'complete':
      return 'completed';
    case 'archive':
      return 'archived';
    case 'rollback':
      return 'draft';
  }
}

/**
 * Returns true only when an entity is published, approved, and inside its
 * active publication schedule window [scheduledPublishAt, expiresAt).
 */
export function isWithinPublicationWindow(
  record: {
    status: string;
    approvedAt: string | null;
    publishedAt: string | null;
    scheduledPublishAt: string | null;
    expiresAt: string | null;
  },
  now: Date = new Date()
): boolean {
  if (record.status !== 'published') return false;
  if (!record.approvedAt || !record.publishedAt) return false;

  const nowMs = now.getTime();
  if (record.scheduledPublishAt) {
    const startMs = Date.parse(record.scheduledPublishAt);
    if (Number.isNaN(startMs) || startMs > nowMs) return false;
  }
  if (record.expiresAt) {
    const endMs = Date.parse(record.expiresAt);
    if (Number.isNaN(endMs) || endMs <= nowMs) return false;
  }

  return true;
}

/**
 * Evaluates whether an individual page section should be rendered live on storefront.
 */
export function isSectionActiveLive(
  section: {
    isVisible: boolean;
    status: string;
    scheduledPublishAt?: string | null;
    expiresAt?: string | null;
  },
  now: Date = new Date()
): boolean {
  if (!section.isVisible) return false;
  if (section.status !== 'published') return false;
  const nowMs = now.getTime();
  if (section.scheduledPublishAt) {
    const startMs = Date.parse(section.scheduledPublishAt);
    if (Number.isNaN(startMs) || startMs > nowMs) return false;
  }
  if (section.expiresAt) {
    const endMs = Date.parse(section.expiresAt);
    if (Number.isNaN(endMs) || endMs <= nowMs) return false;
  }
  return true;
}

/**
 * Determines whether a scheduled record is ready to auto-publish now.
 */
export function isReadyForScheduledPublication(
  record: {
    status: string;
    approvedAt: string | null;
    scheduledPublishAt: string | null;
    expiresAt: string | null;
  },
  now: Date = new Date()
): boolean {
  if (record.status !== 'scheduled' || !record.approvedAt || !record.scheduledPublishAt) {
    return false;
  }
  const startMs = Date.parse(record.scheduledPublishAt);
  if (Number.isNaN(startMs) || startMs > now.getTime()) return false;
  if (record.expiresAt) {
    const endMs = Date.parse(record.expiresAt);
    if (!Number.isNaN(endMs) && endMs <= now.getTime()) return false;
  }
  return true;
}

/**
 * Determines whether a scheduled or published record has crossed its expiry timestamp.
 */
export function isExpiredExperienceRecord(
  record: {
    status: string;
    expiresAt: string | null;
  },
  now: Date = new Date()
): boolean {
  if (!record.expiresAt) return false;
  if (record.status !== 'published' && record.status !== 'scheduled') return false;
  const endMs = Date.parse(record.expiresAt);
  return !Number.isNaN(endMs) && endMs <= now.getTime();
}

/**
 * High-impact operations require owner identity AND fresh re-authentication:
 * global branding updates, theme activations, landing page publishes, and major campaigns.
 */
export function isHighImpactExperienceMutation(params: {
  entityType: 'page' | 'theme' | 'campaign' | 'brand' | 'media' | 'template';
  action: string;
  routePath?: string | null;
  requiresHighImpactApproval?: boolean;
  isHighImpact?: boolean;
  kind?: string | null;
}): boolean {
  const sensitiveAction =
    params.action === 'publish' ||
    params.action === 'schedule' ||
    params.action === 'pause' ||
    params.action === 'complete' ||
    params.action === 'rollback' ||
    params.action === 'activate' ||
    params.action === 'delete';

  if (!sensitiveAction) return false;

  if (params.entityType === 'brand' || params.entityType === 'theme') {
    return true;
  }
  if (params.requiresHighImpactApproval || params.isHighImpact) {
    return true;
  }
  if (params.entityType === 'page' && params.routePath === '/') {
    return true;
  }
  if (params.entityType === 'campaign' && params.kind === 'visual_campaign') {
    return true;
  }
  return false;
}

export function slugifyExperienceSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function isValidExperienceSlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function isSafeExperienceHref(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return /^https:\/\//i.test(trimmed);
}

export function sanitizeExperienceHref(
  value: unknown,
  fallback = '/menu'
): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return isSafeExperienceHref(trimmed) ? trimmed : fallback;
}

export function isSafeExperienceMediaUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return /^https:\/\//i.test(trimmed);
}

export const PROTECTED_EXPERIENCE_ROUTE_PREFIXES = [
  '/admin',
  '/api',
  '/auth',
  '/login',
  '/account',
  '/checkout',
  '/orders',
  '/payment',
  '/payments',
  '/privacy',
  '/privacy-policy',
  '/terms',
  '/terms-of-service',
  '/robots.txt',
  '/sitemap.xml',
  '/llms.txt',
  '/manifest.webmanifest',
  '/opengraph-image',
  '/logo.png',
  '/favicon.ico',
] as const;

export function normalizeExperienceRoutePath(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '/';
  if (trimmed === '/') return '/';
  return trimmed.replace(/\/+$/, '');
}

/**
 * Blocks arbitrary CMS overrides on authentication, checkout, admin, payment,
 * legal compliance, API, and system metadata routes.
 */
export function isProtectedSystemRoutePath(routePath: string): boolean {
  const normalized = normalizeExperienceRoutePath(routePath).toLowerCase();
  if (!normalized.startsWith('/')) return true;
  return PROTECTED_EXPERIENCE_ROUTE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

const UNSAFE_MARKUP_PATTERNS: readonly RegExp[] = [
  /<\s*\/?\s*(script|iframe|object|embed|style|link|meta|base|form)\b/i,
  /\bon[a-z]+\s*=/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /data\s*:\s*text\/html/i,
  /\bsrcdoc\s*=/i,
];

/**
 * Detects executable script tags, inline JS handlers, unsafe protocols, or
 * dangerous embed tags anywhere inside a string, array, or nested object.
 */
export function containsUnsafeExecutableMarkup(value: unknown): boolean {
  if (typeof value === 'string') {
    return UNSAFE_MARKUP_PATTERNS.some((pattern) => pattern.test(value));
  }
  if (Array.isArray(value)) {
    return value.some((item) => containsUnsafeExecutableMarkup(item));
  }
  if (value && typeof value === 'object') {
    return Object.values(value).some((nested) => containsUnsafeExecutableMarkup(nested));
  }
  return false;
}

const HREF_KEYS = new Set([
  'href',
  'ctaHref',
  'primaryCtaHref',
  'secondaryCtaHref',
  'bannerCtaHref',
  'landingPath',
]);

const MEDIA_URL_KEYS = new Set([
  'url',
  'primaryMediaUrl',
  'backgroundVideoUrl',
  'videoUrl',
  'mobileVideoUrl',
  'webmUrl',
  'posterUrl',
  'brandLogoAssetUrl',
]);

function stripHtmlTags(input: string): string {
  return input.replace(/<[^>]*>/g, '').trimEnd();
}

function sanitizeSectionValue(key: string, value: unknown): unknown {
  if (typeof value === 'string') {
    const cleaned = stripHtmlTags(value);
    if (HREF_KEYS.has(key)) {
      return cleaned ? sanitizeExperienceHref(cleaned, '/menu') : '';
    }
    if (MEDIA_URL_KEYS.has(key)) {
      if (!cleaned) return '';
      return isSafeExperienceMediaUrl(cleaned) ? cleaned : '/images/hero-bottles.png';
    }
    return cleaned;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeSectionValue(key, item));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [childKey, childVal] of Object.entries(value as Record<string, unknown>)) {
      out[childKey] = sanitizeSectionValue(childKey, childVal);
    }
    return out;
  }
  return value;
}

/**
 * Strips any HTML tag fragments and enforces safe relative/https URLs across
 * CMS section JSON payloads before storage or rendering.
 */
export function sanitizeSectionContentRecord(
  content: Record<string, unknown>
): Record<string, unknown> {
  return sanitizeSectionValue('', content) as Record<string, unknown>;
}
