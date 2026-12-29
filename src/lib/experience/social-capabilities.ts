import type {
  ExperienceSocialAccountDto,
  SocialPlatform,
  SocialPlatformCapability,
  SocialPostFormat,
  SocialPostWorkflowStatus,
} from './types.ts';

/**
 * Official Social Media API capabilities, rate/tier constraints, and unsupported format rules.
 * Grounded in current official API behavior so the UI never over-promises universal auto-publishing.
 */
export const SOCIAL_PLATFORM_CAPABILITIES: Record<SocialPlatform, SocialPlatformCapability> = {
  instagram: {
    platform: 'instagram',
    displayName: 'Instagram Professional',
    apiName: 'Meta Instagram Graph API',
    supportedFormats: [
      'image_post',
      'video_post',
      'reel',
      'story',
      'product_announcement',
      'promotional_campaign',
      'educational_content',
      'seasonal_content',
    ],
    unsupportedFormats: [],
    maxCaptionLength: 2200,
    supportsScheduledApiPublish: false,
    supportsStoriesApi: true,
    supportsDirectAutoPublish: true,
    requiresMediaAsset: true,
    supportsMetricsSync: true,
    requiredEnvVars: ['SOCIAL_META_APP_ID', 'SOCIAL_META_APP_SECRET'],
    requiredScopes: [
      'instagram_basic',
      'instagram_content_publish',
      'instagram_manage_insights',
      'pages_show_list',
    ],
    restrictionsSummary:
      'Requires an Instagram Business or Creator account linked to a Meta Page. Personal accounts cannot publish via API; Stories auto-publishing via Content Publishing API requires a Business (not Creator) account and does not support interactive link stickers via API.',
    publishingCaveats: [
      'Instagram Graph API publishes containers immediately at scheduled server dispatch rather than native IG queue storage.',
      'Clickable Story link stickers must be added natively inside the Instagram app if needed.',
      'Insights require instagram_manage_insights and at least 100+ followers for demographic metrics.',
    ],
  },
  facebook: {
    platform: 'facebook',
    displayName: 'Facebook Page',
    apiName: 'Meta Pages Graph API v20+',
    supportedFormats: [
      'image_post',
      'video_post',
      'reel',
      'product_announcement',
      'promotional_campaign',
      'educational_content',
      'seasonal_content',
    ],
    unsupportedFormats: ['story'],
    maxCaptionLength: 63206,
    supportsScheduledApiPublish: true,
    supportsStoriesApi: false,
    supportsDirectAutoPublish: true,
    requiresMediaAsset: false,
    supportsMetricsSync: true,
    requiredEnvVars: ['SOCIAL_META_APP_ID', 'SOCIAL_META_APP_SECRET'],
    requiredScopes: ['pages_manage_posts', 'pages_read_engagement', 'pages_show_list'],
    restrictionsSummary:
      'Publishes only to managed Facebook Pages, never to personal profiles. Facebook Page Stories API requires dedicated Meta Page Story partnership permissions unavailable to standard apps.',
    publishingCaveats: [
      'Requires selecting an authorized BRIELLE Facebook Page during OAuth.',
      'Page-level Stories and third-party Groups cannot be auto-published via standard Graph permissions.',
    ],
  },
  tiktok: {
    platform: 'tiktok',
    displayName: 'TikTok Business / Creator',
    apiName: 'TikTok Content Posting API v2',
    supportedFormats: [
      'video_post',
      'short_video',
      'reel',
      'product_announcement',
      'promotional_campaign',
      'educational_content',
      'seasonal_content',
    ],
    unsupportedFormats: ['story'],
    maxCaptionLength: 2200,
    supportsScheduledApiPublish: false,
    supportsStoriesApi: false,
    supportsDirectAutoPublish: true,
    requiresMediaAsset: true,
    supportsMetricsSync: true,
    requiredEnvVars: ['SOCIAL_TIKTOK_CLIENT_KEY', 'SOCIAL_TIKTOK_CLIENT_SECRET'],
    requiredScopes: ['user.info.basic', 'video.upload', 'video.publish', 'video.list'],
    restrictionsSummary:
      'Direct public video publishing (video.publish) requires TikTok App Audit review. Unaudited apps are limited strictly to Creator Inbox drafts or SELF_ONLY privacy until audit approval.',
    publishingCaveats: [
      'Native scheduled publishing timestamps are not supported by TikTok v2 API — BRIELLE schedules the post server-side and dispatches when due.',
      'TikTok Stories and interactive commercial music library stickers are not supported via direct API posting.',
      'Video MP4/WebM media is required for standard Reels/Short-form TikTok video posts.',
    ],
  },
  youtube: {
    platform: 'youtube',
    displayName: 'YouTube Channel & Shorts',
    apiName: 'YouTube Data API v3 & Analytics API',
    supportedFormats: [
      'video_post',
      'short_video',
      'reel',
      'product_announcement',
      'promotional_campaign',
      'educational_content',
      'seasonal_content',
    ],
    unsupportedFormats: ['image_post', 'story'],
    maxCaptionLength: 5000,
    maxVideoTitleLength: 100,
    supportsScheduledApiPublish: true,
    supportsStoriesApi: false,
    supportsDirectAutoPublish: true,
    requiresMediaAsset: true,
    supportsMetricsSync: true,
    requiredEnvVars: ['SOCIAL_GOOGLE_CLIENT_ID', 'SOCIAL_GOOGLE_CLIENT_SECRET'],
    requiredScopes: [
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube.readonly',
      'https://www.googleapis.com/auth/yt-analytics.readonly',
    ],
    restrictionsSummary:
      'Video & Shorts only. YouTube provides NO official public API for Community text/image posts or deprecated Stories.',
    publishingCaveats: [
      'All YouTube uploads require a video file (vertical <= 60s uploads with #Shorts qualify for YouTube Shorts).',
      'Google unverified OAuth projects force uploaded videos into PRIVATE visibility until OAuth app verification is granted.',
    ],
  },
  x: {
    platform: 'x',
    displayName: 'X (Twitter)',
    apiName: 'X API v2',
    supportedFormats: [
      'image_post',
      'video_post',
      'short_video',
      'product_announcement',
      'promotional_campaign',
      'educational_content',
      'seasonal_content',
    ],
    unsupportedFormats: ['story'],
    maxCaptionLength: 280,
    supportsScheduledApiPublish: false,
    supportsStoriesApi: false,
    supportsDirectAutoPublish: true,
    requiresMediaAsset: false,
    supportsMetricsSync: true,
    requiredEnvVars: ['SOCIAL_X_CLIENT_ID', 'SOCIAL_X_CLIENT_SECRET'],
    requiredScopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
    restrictionsSummary:
      'Standard posts capped at 280 characters unless verified Premium. X Free developer tier excludes tweet analytics read endpoints and enforces strict monthly post caps (Basic tier recommended for engagement sync).',
    publishingCaveats: [
      'X API v2 has no Stories or native scheduled publish parameter — posts are dispatched at due time.',
      'Engagement metrics (impressions, bookmarks, replies) require Paid Basic or Pro API tier.',
    ],
  },
  pinterest: {
    platform: 'pinterest',
    displayName: 'Pinterest Business',
    apiName: 'Pinterest API v5',
    supportedFormats: [
      'image_post',
      'video_post',
      'short_video',
      'reel',
      'product_announcement',
      'promotional_campaign',
      'educational_content',
      'seasonal_content',
    ],
    unsupportedFormats: ['story'],
    maxCaptionLength: 500,
    maxVideoTitleLength: 100,
    supportsScheduledApiPublish: false,
    supportsStoriesApi: false,
    supportsDirectAutoPublish: true,
    requiresMediaAsset: true,
    supportsMetricsSync: true,
    requiredEnvVars: ['SOCIAL_PINTEREST_APP_ID', 'SOCIAL_PINTEREST_APP_SECRET'],
    requiredScopes: ['boards:read', 'pins:read', 'pins:write', 'user_accounts:read'],
    restrictionsSummary:
      'Every Pin requires both visual media (image or video) and a valid destination Board ID. Trial apps are limited to sandbox testing until Pinterest Standard API access approval.',
    publishingCaveats: [
      'Configure a Default Pinterest Board ID in Account Security or per-post override before publishing.',
      'Pin descriptions are limited to 500 characters; destination URLs use verified https:// storefront links.',
    ],
  },
};

export const SOCIAL_FORMAT_LABELS: Record<SocialPostFormat, string> = {
  image_post: 'Image Post',
  video_post: 'Video Post',
  reel: 'Reels / Vertical Clip',
  story: 'Ephemeral Story',
  short_video: 'Short-Form Video',
  product_announcement: 'Product Announcement',
  promotional_campaign: 'Promotional Campaign',
  educational_content: 'Educational Wellness Post',
  seasonal_content: 'Seasonal Harvest / Festive',
};

const ALLOWED_SOCIAL_TRANSITIONS: Record<
  SocialPostWorkflowStatus,
  readonly SocialPostWorkflowStatus[]
> = {
  draft: ['in_review', 'archived'],
  in_review: ['draft', 'approved', 'archived'],
  approved: ['draft', 'in_review', 'scheduled', 'publishing', 'published', 'partially_published', 'failed', 'archived'],
  scheduled: ['draft', 'approved', 'publishing', 'published', 'partially_published', 'failed', 'archived'],
  publishing: ['published', 'partially_published', 'failed', 'archived'],
  published: ['archived', 'draft'],
  partially_published: ['publishing', 'published', 'failed', 'draft', 'archived'],
  failed: ['draft', 'approved', 'scheduled', 'publishing', 'published', 'partially_published', 'archived'],
  archived: ['draft'],
};

export function canTransitionSocialPostStatus(
  from: SocialPostWorkflowStatus,
  to: SocialPostWorkflowStatus,
  hasApproval: boolean
): boolean {
  if (from === to) return true;
  if (!ALLOWED_SOCIAL_TRANSITIONS[from]?.includes(to)) return false;
  if (
    (to === 'scheduled' || to === 'publishing' || to === 'published' || to === 'partially_published') &&
    !hasApproval
  ) {
    return false;
  }
  return true;
}

export interface SocialPostValidationIssue {
  platform: SocialPlatform;
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export function validateSocialPostForPlatforms(params: {
  contentFormat: SocialPostFormat;
  caption: string;
  hashtags: string[];
  videoTitle?: string;
  mediaKind: 'image' | 'video' | 'carousel';
  mediaUrls: string[];
  targetPlatforms: SocialPlatform[];
  accounts: ExperienceSocialAccountDto[];
  platformOverrides?: Partial<Record<SocialPlatform, { caption?: string; boardId?: string }>>;
}): {
  issues: SocialPostValidationIssue[];
  blockedPlatforms: SocialPlatform[];
  readyToAttemptPlatforms: SocialPlatform[];
} {
  const issues: SocialPostValidationIssue[] = [];
  const blockedPlatforms: SocialPlatform[] = [];
  const readyToAttemptPlatforms: SocialPlatform[] = [];
  const accountMap = new Map(params.accounts.map((a) => [a.platform, a]));
  const hasMedia = params.mediaUrls.length > 0;
  const hashtagSuffix = params.hashtags.length > 0 ? ` ${params.hashtags.join(' ')}` : '';

  for (const platform of params.targetPlatforms) {
    const cap = SOCIAL_PLATFORM_CAPABILITIES[platform];
    const acc = accountMap.get(platform);
    let platformBlocked = false;

    if (cap.unsupportedFormats.includes(params.contentFormat)) {
      platformBlocked = true;
      issues.push({
        platform,
        severity: 'error',
        code: 'UNSUPPORTED_FORMAT',
        message: `${cap.displayName} does not support automated publishing for "${SOCIAL_FORMAT_LABELS[params.contentFormat]}".`,
      });
    }

    if ((platform === 'youtube' || platform === 'tiktok') && params.mediaKind !== 'video') {
      issues.push({
        platform,
        severity: platform === 'youtube' ? 'error' : 'warning',
        code: 'VIDEO_REQUIRED',
        message:
          platform === 'youtube'
            ? 'YouTube Data API v3 requires a video asset (MP4/WebM) and does not publish image-only community posts.'
            : 'TikTok Content Posting API prioritizes video uploads; attach an MP4/WebM video before live dispatch.',
      });
      if (platform === 'youtube') platformBlocked = true;
    }

    if (cap.requiresMediaAsset && !hasMedia) {
      platformBlocked = true;
      issues.push({
        platform,
        severity: 'error',
        code: 'MEDIA_REQUIRED',
        message: `${cap.displayName} requires an uploaded image or video asset before publishing.`,
      });
    }

    const effectiveCaption =
      (params.platformOverrides?.[platform]?.caption ?? params.caption).trim() + hashtagSuffix;

    if (effectiveCaption.length > cap.maxCaptionLength) {
      issues.push({
        platform,
        severity: 'error',
        code: 'CAPTION_TOO_LONG',
        message: `${cap.displayName} caption + hashtags is ${effectiveCaption.length} chars (limit: ${cap.maxCaptionLength}).`,
      });
      platformBlocked = true;
    }

    if (platform === 'pinterest') {
      const boardId =
        params.platformOverrides?.pinterest?.boardId?.trim() || acc?.defaultBoardId?.trim();
      if (!boardId) {
        issues.push({
          platform,
          severity: 'warning',
          code: 'PINTEREST_BOARD_MISSING',
          message: 'Select a Pinterest Board ID in Account Security or per-post options before publishing Pins.',
        });
      }
    }

    if (!acc || acc.connectionStatus !== 'connected' || !acc.hasStoredToken) {
      issues.push({
        platform,
        severity: 'warning',
        code: 'OAUTH_DISCONNECTED',
        message: acc?.missingEnvVars.length
          ? `${cap.displayName} awaits owner server credentials (${acc.missingEnvVars.join(', ')}). Planning/drafting works; external publishing will block safely until connected.`
          : `${cap.displayName} account is not connected via OAuth yet.`,
      });
    } else if (acc.isTokenExpired) {
      issues.push({
        platform,
        severity: 'error',
        code: 'TOKEN_EXPIRED',
        message: `${cap.displayName} OAuth token has expired — reauthorize in Accounts & Security before publishing.`,
      });
      platformBlocked = true;
    }

    if (platformBlocked) {
      blockedPlatforms.push(platform);
    } else {
      readyToAttemptPlatforms.push(platform);
    }
  }

  return { issues, blockedPlatforms, readyToAttemptPlatforms };
}

export const SUPPORTED_TIMEZONES = [
  'Africa/Accra',
  'UTC',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/Paris',
] as const;

export function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
