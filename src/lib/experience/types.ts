export const EXPERIENCE_WORKFLOW_STATUSES = [
  'draft',
  'preview',
  'approved',
  'scheduled',
  'published',
  'paused',
  'completed',
  'archived',
] as const;

export type ExperienceWorkflowStatus = (typeof EXPERIENCE_WORKFLOW_STATUSES)[number];

export const EXPERIENCE_SECTION_STATUSES = [
  'draft',
  'preview',
  'published',
  'scheduled',
  'archived',
] as const;

export type ExperienceSectionStatus = (typeof EXPERIENCE_SECTION_STATUSES)[number];

export type ExperiencePageType = 'landing' | 'home' | 'custom';

export type LandingLayoutPreset =
  | 'premium-minimal'
  | 'cinematic-showcase'
  | 'fresh-natural'
  | 'editorial-luxury'
  | 'seasonal-campaign';

export const EXPERIENCE_SECTION_TYPES = [
  'hero',
  'announcement_bar',
  'marquee',
  'featured_products',
  'product_collections',
  'promo_banner',
  'campaign_spotlight',
  'video_showcase',
  'seasonal_spotlight',
  'brand_values',
  'closing_cta',
  'social_proof',
  'rich_content',
  'footer',
] as const;

export type ExperienceSectionType = (typeof EXPERIENCE_SECTION_TYPES)[number];

export const EXPERIENCE_CAMPAIGN_KINDS = [
  'visual_campaign',
  'promo_banner',
  'advertisement',
  'social_post',
] as const;

export type ExperienceCampaignKind = (typeof EXPERIENCE_CAMPAIGN_KINDS)[number];

export const EXPERIENCE_MEDIA_CATEGORIES = [
  'hero',
  'banner',
  'product',
  'lifestyle',
  'brand',
  'social',
  'motion',
  'general',
  'ad_banner',
  'promo_card',
  'video_ad',
  'seasonal',
  'logo',
  'icon',
  'illustration',
  'background',
  'favicon',
  'document',
] as const;

export type ExperienceMediaCategory = (typeof EXPERIENCE_MEDIA_CATEGORIES)[number];

export interface MediaAssetUsageRef {
  entityType: 'page' | 'campaign' | 'brand' | 'theme' | 'social_post';
  entityId: string;
  title: string;
  status: string;
  fieldLabel: string;
}

export const EXPERIENCE_MEDIA_KINDS = [
  'image',
  'video',
  'lottie',
  'vector',
  'document',
] as const;

export type ExperienceMediaKind = (typeof EXPERIENCE_MEDIA_KINDS)[number];

export interface ExperienceMediaVersionEntry {
  versionNumber: number;
  publicUrl: string;
  mimeType: string;
  sizeBytes: number | null;
  storageBucket: string | null;
  storagePath: string | null;
  mediaKind: ExperienceMediaKind;
  replacedAt: string;
  replacedBy: string | null;
  note?: string;
}

export type ExperienceReviewStage =
  | 'none'
  | 'submitted'
  | 'reviewed'
  | 'approved'
  | 'changes_requested';

export type ExperienceWorkflowAction =
  | 'submit_preview'
  | 'mark_reviewed'
  | 'request_changes'
  | 'approve'
  | 'schedule'
  | 'publish'
  | 'pause'
  | 'complete'
  | 'archive'
  | 'rollback'
  | 'discard_draft';

export interface ExperienceSectionMotionConfig {
  entrancePreset?: 'cinematic' | 'subtle' | 'none';
  entranceAnimation?: 'none' | 'fade-up' | 'split-reveal' | 'zoom-soft' | 'slide-in';
  scrollAnimation?: 'none' | 'reveal-once' | 'scrub-float' | 'stagger-children';
  hoverEffect?: 'none' | 'spotlight-glow' | 'subtle-lift' | 'scale-media';
  transitionSpeed?: 'fast' | 'normal' | 'slow' | 'cinematic';
  backgroundMovement?: 'static' | 'aurora-drift' | 'parallax-slow' | 'ken-burns';
  mediaBehavior?: 'static' | 'soft-float' | 'hover-zoom' | 'ambient-video';
  intensity?: 'off' | 'subtle' | 'balanced' | 'expressive';
  heroAtmosphere?: boolean;
  marqueeDurationSec?: number;
  respectReducedMotion?: boolean;
}

export interface ExperienceSectionRecord {
  id: string;
  pageId: string;
  sectionKey: string;
  sectionType: ExperienceSectionType;
  title: string;
  sortOrder: number;
  isVisible: boolean;
  status: ExperienceSectionStatus;
  scheduledPublishAt: string | null;
  expiresAt: string | null;
  archivedAt: string | null;
  content: Record<string, unknown>;
  motionConfig: ExperienceSectionMotionConfig;
  createdAt: string;
  updatedAt: string;
}

export interface ExperiencePageDraftPayload {
  title: string;
  routePath: string;
  summary: string;
  seoTitle: string;
  seoDescription: string;
  ogImageUrl: string | null;
  canonicalUrl: string | null;
  keywords: string[];
  themeId: string | null;
  layoutPreset: LandingLayoutPreset;
  requiresHighImpactApproval: boolean;
  sections: ExperienceSectionRecord[];
}

export interface ExperiencePageRecord {
  id: string;
  slug: string;
  title: string;
  routePath: string;
  pageType: ExperiencePageType;
  layoutPreset: LandingLayoutPreset;
  summary: string;
  seoTitle: string;
  seoDescription: string;
  ogImageUrl: string | null;
  canonicalUrl: string | null;
  keywords: string[];
  templateId: string | null;
  themeId: string | null;
  status: ExperienceWorkflowStatus;
  requiresHighImpactApproval: boolean;
  approvedBy: string | null;
  approvedAt: string | null;
  scheduledPublishAt: string | null;
  expiresAt: string | null;
  publishedAt: string | null;
  reviewStage?: ExperienceReviewStage;
  submittedBy?: string | null;
  submittedAt?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  publishedBy?: string | null;
  approvalNotes?: string;
  currentVersion: number;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
  sections: ExperienceSectionRecord[];
  draftPayload: ExperiencePageDraftPayload | null;
  draftStatus: 'none' | 'draft' | 'preview' | 'approved' | 'scheduled';
  draftApprovedBy: string | null;
  draftApprovedAt: string | null;
  draftScheduledPublishAt: string | null;
  draftExpiresAt: string | null;
  draftUpdatedAt: string | null;
  hasUnpublishedDraft: boolean;
}

export const THEME_CATEGORIES = [
  'brand_default',
  'public_holiday',
  'festive_holiday',
  'commercial_event',
  'brand_event',
  'custom_event',
] as const;

export type ExperienceThemeCategory = (typeof THEME_CATEGORIES)[number];

export const THEME_PRIORITY_TIERS = [
  'brand_default',
  'seasonal',
  'campaign',
  'page_override',
] as const;

export type ExperienceThemePriorityTier = (typeof THEME_PRIORITY_TIERS)[number];

export type ThemeBackgroundGraphic =
  | 'none'
  | 'botanical-grid'
  | 'radial-halo'
  | 'confetti-subtle'
  | 'gold-shimmer'
  | 'frost-mist'
  | 'floral-bloom'
  | 'ribbon-streak';

export type ThemeDecorativeEffect =
  | 'none'
  | 'christmas-glow'
  | 'valentine-petals'
  | 'easter-botanicals'
  | 'black-friday-stripe'
  | 'new-year-sparkles'
  | 'custom-shimmer';

export type ThemeProductPresentationStyle =
  | 'flagship-dark'
  | 'festive-framed'
  | 'luxury-gold-rim'
  | 'high-contrast-sale'
  | 'botanical-soft';

export type ThemeIllustrationStyle =
  | 'none'
  | 'holly-botanical'
  | 'hearts-prism'
  | 'easter-blossom'
  | 'black-friday-seal'
  | 'starburst-gold'
  | 'ghana-star-accent';

export interface ExperienceThemeSeasonalConfig {
  heroImageUrl: string | null;
  heroImageAlt: string;
  heroVideoUrl: string | null;
  heroVideoPosterUrl: string | null;
  backgroundGraphic: ThemeBackgroundGraphic;
  decorativeEffect: ThemeDecorativeEffect;
  effectIntensity: 'off' | 'subtle' | 'balanced';
  productPresentationStyle: ThemeProductPresentationStyle;
  ctaShape: 'pill' | 'rounded' | 'sharp';
  ctaLabelOverride: string;
  bannerEnabled: boolean;
  bannerEyebrow: string;
  bannerHeadline: string;
  bannerCtaLabel: string;
  bannerCtaHref: string;
  illustrationStyle: ThemeIllustrationStyle;
}

export interface ExperienceThemeDraftPayload {
  name: string;
  description: string;
  themeCategory: ExperienceThemeCategory;
  eventName: string;
  priorityTier: ExperienceThemePriorityTier;
  priorityOrder: number;
  isSeasonal: boolean;
  seasonTag: string | null;
  timezone: string;
  autoActivate: boolean;
  tokens: ExperienceThemeTokens;
  motionPreset: ExperienceMotionPreset;
  seasonalConfig: ExperienceThemeSeasonalConfig;
}

export interface ExperienceThemeTokens {
  backgroundColor: string;
  surfaceColor: string;
  surfaceElevated: string;
  accentColor: string;
  accentBright: string;
  ctaFrom: string;
  ctaTo: string;
  ctaText: string;
  textPrimary: string;
  textMuted: string;
  borderColor: string;
  glowColor: string;
  headingFont: 'cormorant' | 'inter' | 'playfair';
  bodyFont: 'inter' | 'mono' | 'plus_jakarta';
}

export interface ExperienceMotionPreset {
  mode: 'full' | 'refined' | 'minimal';
  enableAtmosphere: boolean;
  parallaxIntensity: number;
  marqueeDurationSec: number;
  respectReducedMotion: boolean;
}

export interface ExperienceThemeRecord {
  id: string;
  slug: string;
  name: string;
  description: string;
  themeCategory: ExperienceThemeCategory;
  eventName: string;
  priorityTier: ExperienceThemePriorityTier;
  priorityOrder: number;
  isSeasonal: boolean;
  seasonTag: string | null;
  timezone: string;
  isDefaultBrand: boolean;
  autoActivate: boolean;
  tokens: ExperienceThemeTokens;
  motionPreset: ExperienceMotionPreset;
  seasonalConfig: ExperienceThemeSeasonalConfig;
  draftPayload: ExperienceThemeDraftPayload | null;
  hasUnpublishedDraft: boolean;
  draftUpdatedAt: string | null;
  isActive: boolean;
  status: ExperienceWorkflowStatus;
  requiresHighImpactApproval: boolean;
  approvedBy: string | null;
  approvedAt: string | null;
  scheduledPublishAt: string | null;
  expiresAt: string | null;
  publishedAt: string | null;
  reviewStage?: ExperienceReviewStage;
  submittedBy?: string | null;
  submittedAt?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  publishedBy?: string | null;
  approvalNotes?: string;
  currentVersion: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ExperienceCampaignObjective =
  | 'brand_awareness'
  | 'sales_conversion'
  | 'product_launch'
  | 'festive_gifting'
  | 'retention';

export interface ExperienceCampaignAudience {
  segments?: string[];
  locations?: string[];
  ageRange?: string;
  interests?: string[];
}

export interface ExperienceCampaignAiVariant {
  id: string;
  label: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  caption?: string;
}

export interface ExperienceCampaignRecord {
  id: string;
  slug: string;
  kind: ExperienceCampaignKind;
  title: string;
  objective: ExperienceCampaignObjective;
  placement: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  landingPath: string;
  mediaAssetId: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  imageAlt: string;
  socialChannels: string[];
  hashtags: string[];
  publicationChannels: string[];
  targetAudience: ExperienceCampaignAudience;
  budgetAmount: number;
  budgetCurrency: string;
  spendingCapAmount: number;
  showOnHomepage: boolean;
  featuredProductSlugs: string[];
  aiVariants: ExperienceCampaignAiVariant[];
  externalCampaignRefs: Record<string, { externalId: string; status: string; syncedAt?: string }>;
  themeId: string | null;
  priority: number;
  isHighImpact: boolean;
  status: ExperienceWorkflowStatus;
  approvedBy: string | null;
  approvedAt: string | null;
  scheduledPublishAt: string | null;
  expiresAt: string | null;
  publishedAt: string | null;
  pausedAt: string | null;
  completedAt: string | null;
  timezone?: string;
  recurrenceRule?: ExperienceRecurrenceRule;
  recurrenceInterval?: number;
  recurrenceDays?: number[];
  recurrenceEndAt?: string | null;
  autoActivate?: boolean;
  conflictResolution?: ExperienceConflictResolutionMode;
  coordinatedPlacements?: ExperienceCampaignCoordinatedPlacements;
  reviewStage?: ExperienceReviewStage;
  submittedBy?: string | null;
  submittedAt?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  publishedBy?: string | null;
  approvalNotes?: string;
  currentVersion: number;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ExperienceRecurrenceRule =
  | 'none'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'annual';

export type ExperienceConflictResolutionMode =
  | 'priority_wins'
  | 'exclusive_lock'
  | 'stackable';

export interface ExperienceCampaignCoordinatedPlacements {
  heroOverride: {
    enabled: boolean;
    eyebrow: string;
    headlineLine1: string;
    headlineHighlight: string;
    subtitle: string;
    ctaLabel: string;
    ctaHref: string;
    imageUrl: string | null;
    videoUrl: string | null;
  };
  landingPromo: {
    enabled: boolean;
    badgeText: string;
    headline: string;
    supportingText: string;
    ctaLabel: string;
    ctaHref: string;
  };
  videoConfig: {
    enabled: boolean;
    heroDesktopVideoUrl: string | null;
    heroMobileVideoUrl: string | null;
    heroPosterUrl: string | null;
    motionPresetId: string | null;
  };
  linkedPageIds: string[];
  linkedBannerIds: string[];
  autoActivateTheme: boolean;
}

export interface CampaignConflictItem {
  slot: string;
  winnerCampaignId: string;
  winnerTitle: string;
  supersededCampaignId: string;
  supersededTitle: string;
  reason: string;
}

export interface ExperienceAutomationJobRecord {
  jobKey:
    | 'scheduled_content_publish'
    | 'seasonal_theme_sync'
    | 'campaign_expiration_sweep'
    | 'banner_placement_sync'
    | 'recurring_campaign_rollover'
    | 'social_post_dispatch'
    | 'performance_metrics_sync';
  displayName: string;
  description: string;
  isEnabled: boolean;
  cadenceCron: string;
  timezone: string;
  lastRunAt: string | null;
  lastStatus: 'idle' | 'running' | 'succeeded' | 'partial' | 'failed';
  lastSummary: string;
}

export interface ExperienceAutomationRunRecord {
  id: string;
  triggerSource: 'cron' | 'manual_owner' | 'lazy_sync';
  actorId: string | null;
  status: 'running' | 'succeeded' | 'partial' | 'failed';
  tasksExecuted: string[];
  itemsPublished: number;
  itemsExpired: number;
  themesSwitched: number;
  socialDispatched: number;
  metricsSynced: number;
  failuresCount: number;
  details: Record<string, unknown>;
  errorSummary: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface ExperienceAutomationAlertRecord {
  id: string;
  runId: string | null;
  severity: 'info' | 'warning' | 'error' | 'critical';
  category:
    | 'social_publish_failure'
    | 'ad_sync_failure'
    | 'theme_conflict'
    | 'campaign_conflict'
    | 'cron_failure'
    | 'missing_oauth';
  entityType: string;
  entityId: string;
  title: string;
  message: string;
  isResolved: boolean;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export type ExperienceGovernancePersona =
  | 'owner'
  | 'marketing_manager'
  | 'content_editor'
  | 'designer'
  | 'viewer';

export interface ExperienceRoleAssignmentRecord {
  userId: string;
  persona: ExperienceGovernancePersona;
  assignedBy: string | null;
  notes: string;
  email?: string;
  fullName?: string;
  appRole?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExperienceHomepagePublicitySettings {
  homepagePublicityEnabled: boolean;
  showPromoBanners: boolean;
  showCampaignHero: boolean;
  showCampaignFeaturedProducts: boolean;
  showCampaignCtas: boolean;
  activeCampaignIds: string[];
  dailySpendLimitGhs: number;
  monthlySpendLimitGhs: number;
  requireOwnerSpendApproval: boolean;
  updatedAt: string;
}

export type ExternalAdPlatform = 'meta_ads' | 'google_ads' | 'tiktok_ads';

export interface ExperienceAdIntegrationStatusDto {
  platform: ExternalAdPlatform;
  displayName: string;
  connectionStatus: 'disconnected' | 'oauth_configured' | 'connected' | 'revoked' | 'error';
  envConfigured: boolean;
  missingEnvVars: string[];
  accountId: string | null;
  accountName: string | null;
  oauthScopes: string[];
  dailySpendLimit: number;
  monthlySpendLimit: number;
  requireLaunchConfirmation: boolean;
  hasStoredToken: boolean;
  tokenExpiresAt: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  updatedAt: string;
}

export interface ExperienceAdMetricSummary {
  campaignId: string;
  channel: string;
  source: 'website_telemetry' | 'meta_ads_api' | 'google_ads_api' | 'tiktok_ads_api';
  reach: number | null;
  impressions: number | null;
  clicks: number | null;
  conversions: number | null;
  ctrPercent: number | null;
  spendAmount: number | null;
  spendCurrency: string;
  recordedDate: string;
  isConnectedVerified: boolean;
}

export const MOTION_ENGINE_PRESET_IDS = [
  'brielle-signature',
  'organic-vitality',
  'noir-editorial',
  'performance-lite',
  'static-accessible',
] as const;

export type MotionEnginePresetId = (typeof MOTION_ENGINE_PRESET_IDS)[number];

export type MotionMobileFallbackStrategy =
  | 'poster-only'
  | 'mobile-video'
  | 'static-gradient';

export interface ExperienceMotionEffectsMap {
  cinematicHeroTransitions: boolean;
  heroBottleEntrance: boolean;
  smoothImageReveals: boolean;
  scrollReveals: boolean;
  parallaxDepth: boolean;
  floatingFruitElements: boolean;
  animatedGradients: boolean;
  ambient3dHero: boolean;
  interactive3dBottle: boolean;
  ctaMicrointeractions: boolean;
  smoothDesktopScroll: boolean;
  heroBackgroundVideo: boolean;
  showcaseVideos: boolean;
}

export type ExperienceMotionDraftPayload = Omit<
  ExperienceMotionEngineSettings,
  'currentVersion' | 'updatedAt' | 'draftSettings' | 'hasUnpublishedDraft' | 'draftUpdatedAt'
>;

export interface ExperienceMotionEngineSettings {
  presetId: MotionEnginePresetId;
  speed: 'fast' | 'normal' | 'slow' | 'cinematic';
  intensity: 'off' | 'subtle' | 'balanced' | 'expressive';
  respectReducedMotion: boolean;
  respectLowBandwidthAndBattery: boolean;
  mobileFallback: {
    strategy: MotionMobileFallbackStrategy;
    disable3dOnMobile: boolean;
    disableParallaxOnMobile: boolean;
    disableFloatingFruitOnMobile: boolean;
  };
  mediaBindings: {
    heroDesktopVideoUrl: string | null;
    heroMobileVideoUrl: string | null;
    heroWebmVideoUrl: string | null;
    heroPosterUrl: string;
    showcaseDesktopVideoUrl: string | null;
    showcaseMobileVideoUrl: string | null;
    showcaseWebmVideoUrl: string | null;
    showcasePosterUrl: string;
  };
  effects: ExperienceMotionEffectsMap;
  draftSettings?: ExperienceMotionDraftPayload | null;
  hasUnpublishedDraft?: boolean;
  draftUpdatedAt?: string | null;
  currentVersion: number;
  updatedAt: string;
}

export interface ExperienceMediaAssetRecord {
  id: string;
  title: string;
  altText: string;
  category: ExperienceMediaCategory;
  mediaKind: ExperienceMediaKind;
  storageBucket: string | null;
  storagePath: string | null;
  publicUrl: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
  motionPreset: string | null;
  posterUrl: string | null;
  mobileVideoUrl: string | null;
  webmUrl: string | null;
  durationSec: number | null;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  compressionNotes: string;
  tags: string[];
  metadata: Record<string, unknown>;
  isArchived: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExperienceBrandPayload {
  brandName: string;
  wordmarkPrefix: string;
  wordmarkSub: string;
  tagline: string;
  description: string;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  defaultTimezone?: string;
  logoSystem?: ExperienceLogoSystem;
  iconographyManifest?: ExperienceIconographyManifest;
  colorTokens?: ExperienceBrandColorTokens;
  typographyTokens?: ExperienceBrandTypographyTokens;
  componentGuidelines?: ExperienceComponentGuidelines;
  brandVoiceGuidelines?: ExperienceBrandVoiceGuidelines;
  socialLinks: Record<string, string>;
  legalLinks: Array<{ label: string; href: string }>;
  defaultSeoTitle: string;
  defaultSeoDescription: string;
  defaultOgImageUrl: string | null;
}

export interface ExperienceLogoSystem {
  primaryLogoUrl: string | null;
  secondaryLogoUrl: string | null;
  wordmarkLogoUrl: string | null;
  symbolLogoUrl: string | null;
  lightLogoUrl: string | null;
  darkLogoUrl: string | null;
  monochromeLogoUrl: string | null;
  promotionalLogoUrl: string | null;
  preserveAspectRatio: boolean;
  leafTone: 'lime' | 'neutral';
  wordmarkTone: 'editorial' | 'sans';
}

export interface ExperienceIconographyManifest {
  faviconUrl: string;
  browserTabIconUrl: string;
  appleTouchIconUrl: string;
  pwaIcon192Url: string;
  pwaIcon512Url: string;
  socialShareImageUrl: string;
  defaultOgImageUrl: string;
  cacheVersion: number;
}

export interface ExperienceBrandColorTokens {
  primaryBrand: string;
  secondaryBrand: string;
  accent: string;
  backgroundPrimary: string;
  backgroundSecondary: string;
  surface: string;
  surfaceElevated: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderAccent: string;
  interactiveHover: string;
  interactiveFocusRing: string;
  ctaText: string;
  success: string;
  warning: string;
  error: string;
  info: string;
}

export const APPROVED_BRAND_FONT_KEYS = [
  'inter',
  'cormorant',
  'playfair',
  'plus_jakarta',
  'dm_sans',
  'jetbrains_mono',
] as const;

export type ApprovedBrandFontKey = (typeof APPROVED_BRAND_FONT_KEYS)[number];

export interface ExperienceBrandTypographyTokens {
  primaryFont: ApprovedBrandFontKey;
  secondaryFont: ApprovedBrandFontKey;
  displayFont: ApprovedBrandFontKey;
  monoFont: ApprovedBrandFontKey;
  customFontUrl: string | null;
  customFontName: string;
  headingWeight: number;
  bodyWeight: number;
  buttonWeight: number;
  headingLetterSpacing: string;
  bodyLetterSpacing: string;
  buttonLetterSpacing: string;
  headingLineHeight: number;
  bodyLineHeight: number;
  responsiveScale: 'compact' | 'editorial' | 'expressive';
}

export interface ExperienceComponentGuidelines {
  buttonRadius: 'pill' | 'rounded' | 'sharp';
  inputRadius: 'md' | 'lg' | 'xl';
  cardRadius: 'md' | 'lg' | 'xl' | '2xl';
  badgeStyle: 'pill' | 'outline' | 'solid';
  navStyle: 'glass-dark' | 'solid-obsidian';
  modalSurface: string;
  drawerPosition: 'right' | 'left';
  productCardStyle: 'flagship-dark' | 'emerald-rim' | 'minimal-noir';
  promoBannerStyle: 'emerald-bar' | 'gold-ribbon' | 'minimal-slate';
  sectionLayoutRhythm: 'compact' | 'comfortable' | 'airy';
  footerLayout: 'single-row' | 'editorial-columns';
  authPresentation: 'collapsed-social-dock' | 'card-stack';
  iconographyStyle: string;
  photographyDirection: string;
  illustrationStyle: string;
  motionLanguage: string;
}

export interface ExperienceBrandVoiceGuidelines {
  tone: string;
  pillars: string[];
  dos: string[];
  donts: string[];
  signatureHashtags: string[];
  approvedColors: string[];
}

export interface ExperienceBrandSettingsRecord extends ExperienceBrandPayload {
  draftPayload: Partial<ExperienceBrandPayload> | null;
  status: 'draft' | 'preview' | 'approved' | 'published';
  approvedBy: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
  reviewStage?: ExperienceReviewStage;
  submittedBy?: string | null;
  submittedAt?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  publishedBy?: string | null;
  approvalNotes?: string;
  currentVersion: number;
  updatedBy: string | null;
  updatedAt: string;
}

export interface ExperienceTemplateBlueprintItem {
  sectionKey: string;
  sectionType: ExperienceSectionType;
  title: string;
  isVisible: boolean;
  content?: Record<string, unknown>;
  motionConfig?: ExperienceSectionMotionConfig;
}

export const EXPERIENCE_TEMPLATE_CATEGORIES = [
  'landing',
  'homepage',
  'campaign',
  'seasonal',
  'promo',
  'hero',
  'product_showcase',
  'product_card',
  'featured_collections',
  'announcements',
  'social',
  'banner',
] as const;

export type ExperienceTemplateCategory =
  (typeof EXPERIENCE_TEMPLATE_CATEGORIES)[number];

export interface ExperienceTemplateRecord {
  id: string;
  slug: string;
  name: string;
  category: ExperienceTemplateCategory;
  description: string;
  thumbnailUrl: string | null;
  sectionsBlueprint: ExperienceTemplateBlueprintItem[];
  recommendedThemeSlug: string | null;
  isSystem: boolean;
  isArchived?: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ExperienceVersionStatus =
  | ExperienceWorkflowStatus
  | SocialPostWorkflowStatus;

export interface ExperienceVersionRecord {
  id: string;
  entityType:
    | 'page'
    | 'theme'
    | 'campaign'
    | 'brand'
    | 'motion'
    | 'publicity'
    | 'integration'
    | 'social_post'
    | 'social_account';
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
  createdAt: string;
}

export interface ExperienceAuditRecord {
  id: string;
  actorId: string | null;
  entityType:
    | 'page'
    | 'section'
    | 'theme'
    | 'campaign'
    | 'media'
    | 'brand'
    | 'template'
    | 'motion'
    | 'publicity'
    | 'integration'
    | 'social_post'
    | 'social_account';
  entityId: string;
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export const SOCIAL_PLATFORMS = [
  'instagram',
  'facebook',
  'tiktok',
  'youtube',
  'x',
  'pinterest',
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const SOCIAL_POST_FORMATS = [
  'image_post',
  'video_post',
  'reel',
  'story',
  'short_video',
  'product_announcement',
  'promotional_campaign',
  'educational_content',
  'seasonal_content',
] as const;

export type SocialPostFormat = (typeof SOCIAL_POST_FORMATS)[number];

export const SOCIAL_POST_STATUSES = [
  'draft',
  'in_review',
  'approved',
  'scheduled',
  'publishing',
  'published',
  'partially_published',
  'failed',
  'archived',
] as const;

export type SocialPostWorkflowStatus = (typeof SOCIAL_POST_STATUSES)[number];

export type SocialPostWorkflowAction =
  | 'submit_review'
  | 'request_changes'
  | 'approve'
  | 'schedule'
  | 'publish_now'
  | 'retry'
  | 'archive'
  | 'duplicate';

export interface SocialPlatformCapability {
  platform: SocialPlatform;
  displayName: string;
  apiName: string;
  supportedFormats: readonly SocialPostFormat[];
  unsupportedFormats: readonly SocialPostFormat[];
  maxCaptionLength: number;
  maxVideoTitleLength?: number;
  supportsScheduledApiPublish: boolean;
  supportsStoriesApi: boolean;
  supportsDirectAutoPublish: boolean;
  requiresMediaAsset: boolean;
  supportsMetricsSync: boolean;
  requiredEnvVars: readonly string[];
  requiredScopes: readonly string[];
  restrictionsSummary: string;
  publishingCaveats: readonly string[];
}

export type SocialAccountConnectionStatus =
  | 'disconnected'
  | 'oauth_configured'
  | 'connected'
  | 'expiring_soon'
  | 'expired'
  | 'revoked'
  | 'error';

export interface ExperienceSocialAccountDto {
  platform: SocialPlatform;
  displayName: string;
  connectionStatus: SocialAccountConnectionStatus;
  envConfigured: boolean;
  missingEnvVars: string[];
  externalAccountId: string | null;
  handle: string | null;
  accountName: string | null;
  profileUrl: string | null;
  accountType: string;
  defaultBoardId: string | null;
  grantedScopes: string[];
  requiredScopes: string[];
  missingScopes: string[];
  hasStoredToken: boolean;
  tokenExpiresAt: string | null;
  refreshExpiresAt: string | null;
  isTokenExpiringSoon: boolean;
  isTokenExpired: boolean;
  lastVerifiedAt: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  capability: SocialPlatformCapability;
  updatedAt: string;
}

export interface ExperienceSocialPublishAttemptRecord {
  id: string;
  postId: string;
  platform: SocialPlatform;
  attemptNumber: number;
  status: 'queued' | 'publishing' | 'published' | 'failed' | 'blocked' | 'retry_scheduled';
  externalPostId: string | null;
  externalPostUrl: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  httpStatus: number | null;
  triggeredBy: string | null;
  attemptedAt: string;
  completedAt: string | null;
}

export interface ExperienceSocialPostRecord {
  id: string;
  slug: string;
  title: string;
  contentFormat: SocialPostFormat;
  caption: string;
  videoTitle: string;
  videoDescription: string;
  hashtags: string[];
  ctaLabel: string;
  ctaUrl: string;
  targetPlatforms: SocialPlatform[];
  mediaAssetId: string | null;
  mediaUrls: string[];
  coverImageUrl: string | null;
  mediaKind: 'image' | 'video' | 'carousel';
  campaignId: string | null;
  productSlug: string | null;
  brandTemplateSlug: string | null;
  platformOverrides: Partial<
    Record<
      SocialPlatform,
      {
        caption?: string;
        videoTitle?: string;
        boardId?: string;
        privacyStatus?: 'public' | 'unlisted' | 'private';
      }
    >
  >;
  aiSuggestionsUsed: boolean;
  status: SocialPostWorkflowStatus;
  scheduledAt: string | null;
  timezone: string;
  approvedBy: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
  failedAt: string | null;
  failureReason: string | null;
  retryCount: number;
  currentVersion: number;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
  latestAttempts?: ExperienceSocialPublishAttemptRecord[];
}

export interface ExperienceSocialMetricSummary {
  id: string;
  platform: SocialPlatform;
  postId: string | null;
  campaignId: string | null;
  recordedDate: string;
  impressions: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  views: number | null;
  clicks: number | null;
  followersCount: number | null;
  source:
    | 'instagram_graph_api'
    | 'facebook_graph_api'
    | 'tiktok_api'
    | 'youtube_analytics_api'
    | 'x_api_v2'
    | 'pinterest_api_v5';
  isConnectedVerified: boolean;
}

export interface StorefrontExperiencePayload {
  page: ExperiencePageRecord;
  pageFound: boolean;
  theme: ExperienceThemeRecord;
  themeResolution?: {
    winningTier: ExperienceThemePriorityTier;
    themeSlug: string;
    conflictPreventedCount: number;
  };
  brand: ExperienceBrandSettingsRecord;
  motionSettings: ExperienceMotionEngineSettings;
  publicitySettings: ExperienceHomepagePublicitySettings;
  activeScheduledMedia: ExperienceMediaAssetRecord[];
  activeCampaigns: ExperienceCampaignRecord[];
  orchestration?: {
    winningCampaignId: string | null;
    heroOverride: ExperienceCampaignCoordinatedPlacements['heroOverride'] | null;
    landingPromo: ExperienceCampaignCoordinatedPlacements['landingPromo'] | null;
    videoConfig: ExperienceCampaignCoordinatedPlacements['videoConfig'] | null;
    featuredProductSlugs: string[];
    conflictCount: number;
  };
  source: 'database' | 'defaults';
}
