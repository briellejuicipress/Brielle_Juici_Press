import { z } from 'zod';
import {
  APPROVED_BRAND_FONT_KEYS,
  EXPERIENCE_CAMPAIGN_KINDS,
  EXPERIENCE_MEDIA_CATEGORIES,
  EXPERIENCE_SECTION_STATUSES,
  EXPERIENCE_SECTION_TYPES,
  EXPERIENCE_TEMPLATE_CATEGORIES,
  MOTION_ENGINE_PRESET_IDS,
  SOCIAL_PLATFORMS,
  SOCIAL_POST_FORMATS,
  THEME_CATEGORIES,
  THEME_PRIORITY_TIERS,
} from './types.ts';
import { isValidIanaTimezone } from './social-capabilities.ts';
import { evaluateBrandColorAccessibility } from './brand-system.ts';
import {
  ANIMATION_INTENSITIES,
  BACKGROUND_MOVEMENTS,
  ENTRANCE_ANIMATIONS,
  HOVER_EFFECTS,
  LANDING_LAYOUT_PRESET_IDS,
  MEDIA_BEHAVIORS,
  SCROLL_ANIMATIONS,
  TRANSITION_SPEEDS,
} from './presets.ts';
import {
  containsUnsafeExecutableMarkup,
  isProtectedSystemRoutePath,
  isSafeExperienceHref,
  isSafeExperienceMediaUrl,
  isValidExperienceSlug,
  normalizeExperienceRoutePath,
  slugifyExperienceSlug,
} from './workflow.ts';

const safeHrefSchema = z
  .string()
  .trim()
  .min(1)
  .max(400)
  .refine((val) => isSafeExperienceHref(val), {
    message: 'Destination must be a relative /path or https:// URL',
  });

const optionalMediaUrlSchema = z
  .string()
  .trim()
  .max(600)
  .refine((val) => val === '' || isSafeExperienceMediaUrl(val), {
    message: 'Media URL must be a relative /path or https:// URL',
  })
  .nullable()
  .optional();

const slugFieldSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .transform((val) => slugifyExperienceSlug(val))
  .refine((val) => isValidExperienceSlug(val), {
    message: 'Slug must use lowercase letters, numbers, and hyphens',
  });

const routePathSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .transform((val) => normalizeExperienceRoutePath(val))
  .refine((val) => val.startsWith('/') && !val.startsWith('//') && !/\s/.test(val), {
    message: 'Route path must start with / and contain no spaces',
  })
  .refine((val) => !isProtectedSystemRoutePath(val), {
    message:
      'Protected system, checkout, authentication, admin, payment, and legal routes cannot be managed by the CMS.',
  });

const safePlainTextSchema = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .refine((val) => !containsUnsafeExecutableMarkup(val), {
      message: 'Executable script or unsafe HTML markup is not allowed',
    });

const isoDateTimeNullableSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || !Number.isNaN(Date.parse(val)), {
    message: 'Invalid ISO timestamp',
  })
  .transform((val) => (val === '' ? null : new Date(val).toISOString()))
  .nullable()
  .optional();

export const experienceSectionMotionSchema = z
  .object({
    entrancePreset: z.enum(['cinematic', 'subtle', 'none']).optional(),
    entranceAnimation: z.enum(ENTRANCE_ANIMATIONS).optional(),
    scrollAnimation: z.enum(SCROLL_ANIMATIONS).optional(),
    hoverEffect: z.enum(HOVER_EFFECTS).optional(),
    transitionSpeed: z.enum(TRANSITION_SPEEDS).optional(),
    backgroundMovement: z.enum(BACKGROUND_MOVEMENTS).optional(),
    mediaBehavior: z.enum(MEDIA_BEHAVIORS).optional(),
    intensity: z.enum(ANIMATION_INTENSITIES).optional(),
    heroAtmosphere: z.boolean().optional(),
    marqueeDurationSec: z.number().min(10).max(120).optional(),
    respectReducedMotion: z.boolean().optional(),
  })
  .optional()
  .default({});

export const experiencePageCreateSchema = z.object({
  title: safePlainTextSchema(160).refine((v) => v.length >= 2, {
    message: 'Title must be at least 2 characters',
  }),
  slug: slugFieldSchema,
  routePath: routePathSchema,
  pageType: z.enum(['landing', 'home', 'custom']).default('custom'),
  layoutPreset: z.enum(LANDING_LAYOUT_PRESET_IDS).optional().default('cinematic-showcase'),
  summary: safePlainTextSchema(400).optional().default(''),
  seoTitle: safePlainTextSchema(160).optional().default(''),
  seoDescription: safePlainTextSchema(320).optional().default(''),
  ogImageUrl: optionalMediaUrlSchema,
  canonicalUrl: optionalMediaUrlSchema,
  keywords: z.array(safePlainTextSchema(80)).max(20).optional().default([]),
  templateId: z.string().uuid().nullable().optional(),
  themeId: z.string().uuid().nullable().optional(),
  requiresHighImpactApproval: z.boolean().optional().default(false),
});

export const experiencePagePatchSchema = z.object({
  title: safePlainTextSchema(160).refine((v) => v.length >= 2, {
    message: 'Title must be at least 2 characters',
  }).optional(),
  routePath: routePathSchema.optional(),
  layoutPreset: z.enum(LANDING_LAYOUT_PRESET_IDS).optional(),
  summary: safePlainTextSchema(400).optional(),
  seoTitle: safePlainTextSchema(160).optional(),
  seoDescription: safePlainTextSchema(320).optional(),
  ogImageUrl: optionalMediaUrlSchema,
  canonicalUrl: optionalMediaUrlSchema,
  keywords: z.array(safePlainTextSchema(80)).max(20).optional(),
  themeId: z.string().uuid().nullable().optional(),
  requiresHighImpactApproval: z.boolean().optional(),
  scheduledPublishAt: isoDateTimeNullableSchema,
  expiresAt: isoDateTimeNullableSchema,
  changeSummary: safePlainTextSchema(240).optional(),
});

export const experienceSectionItemSchema = z.object({
  id: z.string().uuid().optional(),
  sectionKey: slugFieldSchema,
  sectionType: z.enum(EXPERIENCE_SECTION_TYPES),
  title: safePlainTextSchema(140).refine((v) => v.length >= 2, {
    message: 'Section title must be at least 2 characters',
  }),
  sortOrder: z.number().int().min(0).max(500),
  isVisible: z.boolean(),
  status: z.enum(EXPERIENCE_SECTION_STATUSES).optional().default('published'),
  scheduledPublishAt: isoDateTimeNullableSchema,
  expiresAt: isoDateTimeNullableSchema,
  archivedAt: isoDateTimeNullableSchema,
  content: z
    .record(z.string(), z.unknown())
    .refine((val) => !containsUnsafeExecutableMarkup(val), {
      message: 'Section content contains disallowed script or unsafe HTML markup',
    }),
  motionConfig: experienceSectionMotionSchema,
});

export const experienceSectionsBatchSchema = z.object({
  sections: z.array(experienceSectionItemSchema).min(1).max(40),
  changeSummary: z.string().trim().max(240).optional(),
});

const hexOrRgbaColorSchema = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .refine(
    (val) => /^#[0-9a-f]{3,8}$/i.test(val) || /^rgba?\([0-9.,\s%]+\)$/i.test(val),
    { message: 'Color token must be a hex or rgb()/rgba() CSS value' }
  );

export const experienceThemeTokensSchema = z.object({
  backgroundColor: hexOrRgbaColorSchema,
  surfaceColor: hexOrRgbaColorSchema,
  surfaceElevated: hexOrRgbaColorSchema,
  accentColor: hexOrRgbaColorSchema,
  accentBright: hexOrRgbaColorSchema,
  ctaFrom: hexOrRgbaColorSchema,
  ctaTo: hexOrRgbaColorSchema,
  ctaText: hexOrRgbaColorSchema,
  textPrimary: hexOrRgbaColorSchema,
  textMuted: hexOrRgbaColorSchema,
  borderColor: hexOrRgbaColorSchema,
  glowColor: hexOrRgbaColorSchema,
  headingFont: z.enum(['cormorant', 'inter', 'playfair']),
  bodyFont: z.enum(['inter', 'mono', 'plus_jakarta']),
});

export const experienceMotionPresetSchema = z.object({
  mode: z.enum(['full', 'refined', 'minimal']),
  enableAtmosphere: z.boolean(),
  parallaxIntensity: z.number().min(0).max(2),
  marqueeDurationSec: z.number().min(10).max(120),
  respectReducedMotion: z.boolean(),
});

export const experienceThemeSeasonalConfigSchema = z.object({
  heroImageUrl: optionalMediaUrlSchema,
  heroImageAlt: z.string().trim().max(240).optional().default(''),
  heroVideoUrl: optionalMediaUrlSchema,
  heroVideoPosterUrl: optionalMediaUrlSchema,
  backgroundGraphic: z
    .enum([
      'none',
      'botanical-grid',
      'radial-halo',
      'confetti-subtle',
      'gold-shimmer',
      'frost-mist',
      'floral-bloom',
      'ribbon-streak',
    ])
    .optional()
    .default('botanical-grid'),
  decorativeEffect: z
    .enum([
      'none',
      'christmas-glow',
      'valentine-petals',
      'easter-botanicals',
      'black-friday-stripe',
      'new-year-sparkles',
      'custom-shimmer',
    ])
    .optional()
    .default('none'),
  effectIntensity: z.enum(['off', 'subtle', 'balanced']).optional().default('subtle'),
  productPresentationStyle: z
    .enum([
      'flagship-dark',
      'festive-framed',
      'luxury-gold-rim',
      'high-contrast-sale',
      'botanical-soft',
    ])
    .optional()
    .default('flagship-dark'),
  ctaShape: z.enum(['pill', 'rounded', 'sharp']).optional().default('pill'),
  ctaLabelOverride: z.string().trim().max(60).optional().default(''),
  bannerEnabled: z.boolean().optional().default(false),
  bannerEyebrow: z.string().trim().max(120).optional().default(''),
  bannerHeadline: z.string().trim().max(220).optional().default(''),
  bannerCtaLabel: z.string().trim().max(60).optional().default(''),
  bannerCtaHref: safeHrefSchema.optional().default('/menu'),
  illustrationStyle: z
    .enum([
      'none',
      'holly-botanical',
      'hearts-prism',
      'easter-blossom',
      'black-friday-seal',
      'starburst-gold',
      'ghana-star-accent',
    ])
    .optional()
    .default('none'),
});

export const experienceThemeInputSchema = z.object({
  slug: slugFieldSchema,
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional().default(''),
  themeCategory: z.enum(THEME_CATEGORIES).optional().default('custom_event'),
  eventName: z.string().trim().max(140).optional().default(''),
  priorityTier: z.enum(THEME_PRIORITY_TIERS).optional().default('seasonal'),
  priorityOrder: z.number().int().min(0).max(5000).optional().default(100),
  isSeasonal: z.boolean().optional().default(false),
  seasonTag: z.string().trim().max(60).nullable().optional(),
  timezone: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .refine((tz) => isValidIanaTimezone(tz), { message: 'Invalid IANA timezone' })
    .optional()
    .default('Africa/Accra'),
  autoActivate: z.boolean().optional().default(true),
  tokens: experienceThemeTokensSchema,
  motionPreset: experienceMotionPresetSchema,
  seasonalConfig: experienceThemeSeasonalConfigSchema.optional(),
});

export const experienceThemePatchSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(400).optional(),
  themeCategory: z.enum(THEME_CATEGORIES).optional(),
  eventName: z.string().trim().max(140).optional(),
  priorityTier: z.enum(THEME_PRIORITY_TIERS).optional(),
  priorityOrder: z.number().int().min(0).max(5000).optional(),
  isSeasonal: z.boolean().optional(),
  seasonTag: z.string().trim().max(60).nullable().optional(),
  timezone: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .refine((tz) => isValidIanaTimezone(tz), { message: 'Invalid IANA timezone' })
    .optional(),
  autoActivate: z.boolean().optional(),
  tokens: experienceThemeTokensSchema.optional(),
  motionPreset: experienceMotionPresetSchema.optional(),
  seasonalConfig: experienceThemeSeasonalConfigSchema.optional(),
  activateTheme: z.boolean().optional(),
  deactivateTheme: z.boolean().optional(),
  restoreDefaultTheme: z.boolean().optional(),
  duplicateTheme: z.boolean().optional(),
  discardDraft: z.boolean().optional(),
  changeSummary: z.string().trim().max(240).optional(),
});

export const experienceCampaignInputSchema = z.object({
  slug: slugFieldSchema,
  kind: z.enum(EXPERIENCE_CAMPAIGN_KINDS),
  title: z.string().trim().min(2).max(160),
  objective: z
    .enum(['brand_awareness', 'sales_conversion', 'product_launch', 'festive_gifting', 'retention'])
    .optional()
    .default('brand_awareness'),
  placement: z.string().trim().min(2).max(80).default('home_mid'),
  eyebrow: z.string().trim().max(120).optional().default(''),
  headline: z.string().trim().min(2).max(220),
  subheadline: z.string().trim().max(320).optional().default(''),
  body: z.string().trim().max(2000).optional().default(''),
  ctaLabel: z.string().trim().max(60).optional().default('Learn More'),
  ctaHref: safeHrefSchema.optional().default('/menu'),
  landingPath: safeHrefSchema.optional().default('/menu'),
  mediaAssetId: z.string().uuid().nullable().optional(),
  imageUrl: optionalMediaUrlSchema,
  videoUrl: optionalMediaUrlSchema,
  imageAlt: z.string().trim().max(240).optional().default(''),
  socialChannels: z.array(z.string().trim().min(1).max(40)).max(10).optional().default([]),
  hashtags: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
  publicationChannels: z
    .array(
      z.enum([
        'website_homepage',
        'website_menu',
        'meta_ads',
        'google_ads',
        'tiktok_ads',
        'instagram',
        'facebook',
      ])
    )
    .max(10)
    .optional()
    .default(['website_homepage']),
  targetAudience: z
    .object({
      segments: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
      locations: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
      ageRange: z.string().trim().max(40).optional(),
      interests: z.array(z.string().trim().min(1).max(80)).max(12).optional(),
    })
    .optional()
    .default({}),
  budgetAmount: z.number().min(0).max(1_000_000).optional().default(0),
  budgetCurrency: z.enum(['GHS', 'USD', 'EUR']).optional().default('GHS'),
  spendingCapAmount: z.number().min(0).max(1_000_000).optional().default(0),
  showOnHomepage: z.boolean().optional().default(true),
  featuredProductSlugs: z.array(z.string().trim().min(1).max(120)).max(12).optional().default([]),
  aiVariants: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(60),
        label: z.string().trim().min(1).max(80),
        headline: z.string().trim().min(1).max(220),
        subheadline: z.string().trim().max(320).optional().default(''),
        ctaLabel: z.string().trim().min(1).max(60),
        caption: z.string().trim().max(600).optional(),
      })
    )
    .max(6)
    .optional()
    .default([]),
  themeId: z.string().uuid().nullable().optional(),
  priority: z.number().int().min(0).max(1000).optional().default(10),
  isHighImpact: z.boolean().optional().default(false),
  scheduledPublishAt: isoDateTimeNullableSchema,
  expiresAt: isoDateTimeNullableSchema,
  timezone: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .refine((tz) => isValidIanaTimezone(tz), { message: 'Invalid IANA timezone' })
    .optional()
    .default('Africa/Accra'),
  recurrenceRule: z
    .enum(['none', 'daily', 'weekly', 'monthly', 'annual'])
    .optional()
    .default('none'),
  recurrenceInterval: z.number().int().min(1).max(365).optional().default(1),
  recurrenceDays: z.array(z.number().int().min(0).max(6)).max(7).optional().default([]),
  recurrenceEndAt: isoDateTimeNullableSchema,
  autoActivate: z.boolean().optional().default(true),
  conflictResolution: z
    .enum(['priority_wins', 'exclusive_lock', 'stackable'])
    .optional()
    .default('priority_wins'),
  coordinatedPlacements: z
    .object({
      heroOverride: z
        .object({
          enabled: z.boolean().default(false),
          eyebrow: z.string().trim().max(100).default(''),
          headlineLine1: z.string().trim().max(120).default(''),
          headlineHighlight: z.string().trim().max(120).default(''),
          subtitle: z.string().trim().max(320).default(''),
          ctaLabel: z.string().trim().max(60).default(''),
          ctaHref: safeHrefSchema.optional().default('/menu'),
          imageUrl: optionalMediaUrlSchema,
          videoUrl: optionalMediaUrlSchema,
        })
        .optional(),
      landingPromo: z
        .object({
          enabled: z.boolean().default(false),
          badgeText: z.string().trim().max(60).default(''),
          headline: z.string().trim().max(180).default(''),
          supportingText: z.string().trim().max(260).default(''),
          ctaLabel: z.string().trim().max(60).default(''),
          ctaHref: safeHrefSchema.optional().default('/menu'),
        })
        .optional(),
      videoConfig: z
        .object({
          enabled: z.boolean().default(false),
          heroDesktopVideoUrl: optionalMediaUrlSchema,
          heroMobileVideoUrl: optionalMediaUrlSchema,
          heroPosterUrl: optionalMediaUrlSchema,
          motionPresetId: z.string().trim().max(60).nullable().optional(),
        })
        .optional(),
      linkedPageIds: z.array(z.string().uuid()).max(20).optional().default([]),
      linkedBannerIds: z.array(z.string().uuid()).max(20).optional().default([]),
      autoActivateTheme: z.boolean().optional().default(true),
    })
    .optional(),
});

export const experienceCampaignPatchSchema = experienceCampaignInputSchema
  .omit({ slug: true, kind: true })
  .partial()
  .extend({
    changeSummary: z.string().trim().max(240).optional(),
  });

const cssLetterSpacingSchema = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .refine((val) => /^-?(?:0|[0-9]+(?:\.[0-9]+)?(?:em|rem|px))$/i.test(val), {
    message: 'Letter spacing must be a valid CSS length (e.g. 0em, -0.02em, 2px)',
  });

export const experienceBrandPatchSchema = z.object({
  brandName: safePlainTextSchema(120).refine((v) => v.length >= 2),
  wordmarkPrefix: safePlainTextSchema(40).refine((v) => v.length >= 1),
  wordmarkSub: safePlainTextSchema(60).refine((v) => v.length >= 1),
  tagline: safePlainTextSchema(140).refine((v) => v.length >= 2),
  description: safePlainTextSchema(500).refine((v) => v.length >= 10),
  logoLightUrl: optionalMediaUrlSchema,
  logoDarkUrl: optionalMediaUrlSchema,
  faviconUrl: optionalMediaUrlSchema,
  brandVoiceGuidelines: z
    .object({
      tone: safePlainTextSchema(300).refine((v) => v.length >= 5),
      pillars: z.array(safePlainTextSchema(160).refine((v) => v.length >= 2)).max(8),
      dos: z.array(safePlainTextSchema(180).refine((v) => v.length >= 2)).max(8),
      donts: z.array(safePlainTextSchema(180).refine((v) => v.length >= 2)).max(8),
      signatureHashtags: z.array(safePlainTextSchema(50).refine((v) => v.length >= 2)).max(15),
      approvedColors: z.array(z.string().trim().regex(/^#[0-9a-fA-F]{6}$/)).max(10),
    })
    .optional(),
  socialLinks: z
    .record(
      z.string().trim().min(1).max(40),
      z
        .string()
        .trim()
        .max(300)
        .refine((val) => val === '' || /^https:\/\//i.test(val), {
          message: 'Social profile links must use https://',
        })
    )
    .optional(),
  legalLinks: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        href: safeHrefSchema,
      })
    )
    .max(8)
    .optional(),
  defaultSeoTitle: z.string().trim().min(5).max(160),
  defaultSeoDescription: z.string().trim().min(15).max(320),
  defaultOgImageUrl: optionalMediaUrlSchema,
  defaultTimezone: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .refine((tz) => isValidIanaTimezone(tz), { message: 'Invalid IANA timezone' })
    .optional(),
  logoSystem: z
    .object({
      primaryLogoUrl: optionalMediaUrlSchema,
      secondaryLogoUrl: optionalMediaUrlSchema,
      wordmarkLogoUrl: optionalMediaUrlSchema,
      symbolLogoUrl: optionalMediaUrlSchema,
      lightLogoUrl: optionalMediaUrlSchema,
      darkLogoUrl: optionalMediaUrlSchema,
      monochromeLogoUrl: optionalMediaUrlSchema,
      promotionalLogoUrl: optionalMediaUrlSchema,
      preserveAspectRatio: z.boolean().default(true),
      leafTone: z.enum(['lime', 'neutral']).default('lime'),
      wordmarkTone: z.enum(['editorial', 'sans']).default('editorial'),
    })
    .optional(),
  iconographyManifest: z
    .object({
      faviconUrl: z
        .string()
        .trim()
        .min(1)
        .max(600)
        .refine((v) => isSafeExperienceMediaUrl(v)),
      browserTabIconUrl: z
        .string()
        .trim()
        .min(1)
        .max(600)
        .refine((v) => isSafeExperienceMediaUrl(v)),
      appleTouchIconUrl: z
        .string()
        .trim()
        .min(1)
        .max(600)
        .refine((v) => isSafeExperienceMediaUrl(v)),
      pwaIcon192Url: z
        .string()
        .trim()
        .min(1)
        .max(600)
        .refine((v) => isSafeExperienceMediaUrl(v)),
      pwaIcon512Url: z
        .string()
        .trim()
        .min(1)
        .max(600)
        .refine((v) => isSafeExperienceMediaUrl(v)),
      socialShareImageUrl: z
        .string()
        .trim()
        .min(1)
        .max(600)
        .refine((v) => isSafeExperienceMediaUrl(v)),
      defaultOgImageUrl: z
        .string()
        .trim()
        .min(1)
        .max(600)
        .refine((v) => isSafeExperienceMediaUrl(v)),
      cacheVersion: z.number().int().min(1).max(999_999),
    })
    .optional(),
  colorTokens: z
    .object({
      primaryBrand: hexOrRgbaColorSchema,
      secondaryBrand: hexOrRgbaColorSchema,
      accent: hexOrRgbaColorSchema,
      backgroundPrimary: hexOrRgbaColorSchema,
      backgroundSecondary: hexOrRgbaColorSchema,
      surface: hexOrRgbaColorSchema,
      surfaceElevated: hexOrRgbaColorSchema,
      textPrimary: hexOrRgbaColorSchema,
      textSecondary: hexOrRgbaColorSchema,
      textMuted: hexOrRgbaColorSchema,
      border: hexOrRgbaColorSchema,
      borderAccent: hexOrRgbaColorSchema,
      interactiveHover: hexOrRgbaColorSchema,
      interactiveFocusRing: hexOrRgbaColorSchema,
      ctaText: hexOrRgbaColorSchema,
      success: hexOrRgbaColorSchema,
      warning: hexOrRgbaColorSchema,
      error: hexOrRgbaColorSchema,
      info: hexOrRgbaColorSchema,
    })
    .refine((tokens) => evaluateBrandColorAccessibility(tokens).passesMinimumContrast, {
      message:
        'Brand color tokens fail WCAG AA contrast (minimum 4.5:1 required for primary text and CTA buttons).',
    })
    .optional(),
  typographyTokens: z
    .object({
      primaryFont: z.enum(APPROVED_BRAND_FONT_KEYS),
      secondaryFont: z.enum(APPROVED_BRAND_FONT_KEYS),
      displayFont: z.enum(APPROVED_BRAND_FONT_KEYS),
      monoFont: z.enum(APPROVED_BRAND_FONT_KEYS),
      customFontUrl: z
        .string()
        .trim()
        .max(400)
        .refine(
          (val) =>
            val === '' ||
            /^\/fonts\/[a-z0-9._-]+$/i.test(val) ||
            /^https:\/\/fonts\.googleapis\.com\/css2\?/i.test(val),
          {
            message:
              'Custom font URL must be a safe /fonts/ path or approved https://fonts.googleapis.com/css2 URL',
          }
        )
        .nullable()
        .optional()
        .default(null),
      customFontName: z.string().trim().max(80).optional().default(''),
      headingWeight: z.number().int().min(400).max(900),
      bodyWeight: z.number().int().min(300).max(700),
      buttonWeight: z.number().int().min(500).max(900),
      headingLetterSpacing: cssLetterSpacingSchema,
      bodyLetterSpacing: cssLetterSpacingSchema,
      buttonLetterSpacing: cssLetterSpacingSchema,
      headingLineHeight: z.number().min(0.9).max(2),
      bodyLineHeight: z.number().min(1.2).max(2.2),
      responsiveScale: z.enum(['compact', 'editorial', 'expressive']),
    })
    .optional(),
  componentGuidelines: z
    .object({
      buttonRadius: z.enum(['pill', 'rounded', 'sharp']),
      inputRadius: z.enum(['md', 'lg', 'xl']),
      cardRadius: z.enum(['md', 'lg', 'xl', '2xl']),
      badgeStyle: z.enum(['pill', 'outline', 'solid']),
      navStyle: z.enum(['glass-dark', 'solid-obsidian']),
      modalSurface: hexOrRgbaColorSchema,
      drawerPosition: z.enum(['right', 'left']),
      productCardStyle: z.enum(['flagship-dark', 'emerald-rim', 'minimal-noir']),
      promoBannerStyle: z.enum(['emerald-bar', 'gold-ribbon', 'minimal-slate']),
      sectionLayoutRhythm: z.enum(['compact', 'comfortable', 'airy']),
      footerLayout: z.enum(['single-row', 'editorial-columns']),
      authPresentation: z.enum(['collapsed-social-dock', 'card-stack']),
      iconographyStyle: safePlainTextSchema(120),
      photographyDirection: safePlainTextSchema(400),
      illustrationStyle: safePlainTextSchema(400),
      motionLanguage: safePlainTextSchema(400),
    })
    .optional(),
  changeSummary: z.string().trim().max(240).optional(),
});

export const experienceMediaPatchSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  altText: z.string().trim().max(240).optional(),
  category: z.enum(EXPERIENCE_MEDIA_CATEGORIES).optional(),
  motionPreset: z.string().trim().max(60).nullable().optional(),
  posterUrl: optionalMediaUrlSchema,
  mobileVideoUrl: optionalMediaUrlSchema,
  webmUrl: optionalMediaUrlSchema,
  durationSec: z.number().min(0).max(600).nullable().optional(),
  scheduledStartAt: isoDateTimeNullableSchema,
  scheduledEndAt: isoDateTimeNullableSchema,
  compressionNotes: z.string().trim().max(300).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
  isArchived: z.boolean().optional(),
  restoreVersionNumber: z.number().int().min(1).max(1000).optional(),
});

export const experienceMotionEffectsSchema = z.object({
  cinematicHeroTransitions: z.boolean(),
  heroBottleEntrance: z.boolean(),
  smoothImageReveals: z.boolean(),
  scrollReveals: z.boolean(),
  parallaxDepth: z.boolean(),
  floatingFruitElements: z.boolean(),
  animatedGradients: z.boolean(),
  ambient3dHero: z.boolean(),
  interactive3dBottle: z.boolean(),
  ctaMicrointeractions: z.boolean(),
  smoothDesktopScroll: z.boolean(),
  heroBackgroundVideo: z.boolean(),
  showcaseVideos: z.boolean(),
});

export const experienceMotionEnginePatchSchema = z.object({
  presetId: z.enum(MOTION_ENGINE_PRESET_IDS).optional(),
  speed: z.enum(TRANSITION_SPEEDS).optional(),
  intensity: z.enum(ANIMATION_INTENSITIES).optional(),
  respectReducedMotion: z.boolean().optional(),
  respectLowBandwidthAndBattery: z.boolean().optional(),
  mobileFallback: z
    .object({
      strategy: z.enum(['poster-only', 'mobile-video', 'static-gradient']).optional(),
      disable3dOnMobile: z.boolean().optional(),
      disableParallaxOnMobile: z.boolean().optional(),
      disableFloatingFruitOnMobile: z.boolean().optional(),
    })
    .optional(),
  mediaBindings: z
    .object({
      heroDesktopVideoUrl: optionalMediaUrlSchema,
      heroMobileVideoUrl: optionalMediaUrlSchema,
      heroWebmVideoUrl: optionalMediaUrlSchema,
      heroPosterUrl: optionalMediaUrlSchema,
      showcaseDesktopVideoUrl: optionalMediaUrlSchema,
      showcaseMobileVideoUrl: optionalMediaUrlSchema,
      showcaseWebmVideoUrl: optionalMediaUrlSchema,
      showcasePosterUrl: optionalMediaUrlSchema,
    })
    .optional(),
  effects: experienceMotionEffectsSchema.partial().optional(),
  action: z
    .enum(['save_draft', 'publish', 'discard_draft', 'rollback', 'restore_defaults'])
    .optional(),
  targetVersionNumber: z.number().int().min(1).max(10_000).optional(),
  resetToDefaults: z.boolean().optional(),
  changeSummary: z.string().trim().max(240).optional(),
});

export const experienceTemplateCreateSchema = z.object({
  slug: slugFieldSchema,
  name: z.string().trim().min(2).max(140),
  category: z.enum(EXPERIENCE_TEMPLATE_CATEGORIES),
  description: z.string().trim().max(400).optional().default(''),
  thumbnailUrl: optionalMediaUrlSchema,
  recommendedThemeSlug: slugFieldSchema.nullable().optional(),
  sectionsBlueprint: z
    .array(
      z.object({
        sectionKey: slugFieldSchema,
        sectionType: z.enum(EXPERIENCE_SECTION_TYPES),
        title: z.string().trim().min(2).max(140),
        isVisible: z.boolean(),
        content: z.record(z.string(), z.unknown()).optional(),
        motionConfig: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .min(1)
    .max(20),
  duplicateFromId: z.string().uuid().optional(),
});

export const experienceTemplatePatchSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  category: z.enum(EXPERIENCE_TEMPLATE_CATEGORIES).optional(),
  description: z.string().trim().max(400).optional(),
  thumbnailUrl: optionalMediaUrlSchema,
  recommendedThemeSlug: slugFieldSchema.nullable().optional(),
  isArchived: z.boolean().optional(),
  sectionsBlueprint: z
    .array(
      z.object({
        sectionKey: slugFieldSchema,
        sectionType: z.enum(EXPERIENCE_SECTION_TYPES),
        title: z.string().trim().min(2).max(140),
        isVisible: z.boolean(),
        content: z.record(z.string(), z.unknown()).optional(),
        motionConfig: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .min(1)
    .max(20)
    .optional(),
});

export const experienceWorkflowTransitionSchema = z.object({
  entityType: z.enum(['page', 'theme', 'campaign', 'brand']),
  entityId: z.string().trim().min(1).max(120),
  action: z.enum([
    'submit_preview',
    'mark_reviewed',
    'request_changes',
    'approve',
    'schedule',
    'publish',
    'pause',
    'complete',
    'archive',
    'rollback',
    'discard_draft',
  ]),
  scheduledPublishAt: isoDateTimeNullableSchema,
  expiresAt: isoDateTimeNullableSchema,
  changeSummary: z.string().trim().max(240).optional(),
  approvalNotes: z.string().trim().max(400).optional(),
  targetVersionNumber: z.number().int().min(1).optional(),
});

export const experiencePublicityPatchSchema = z.object({
  homepagePublicityEnabled: z.boolean().optional(),
  showPromoBanners: z.boolean().optional(),
  showCampaignHero: z.boolean().optional(),
  showCampaignFeaturedProducts: z.boolean().optional(),
  showCampaignCtas: z.boolean().optional(),
  activeCampaignIds: z.array(z.string().uuid()).max(30).optional(),
  dailySpendLimitGhs: z.number().min(0).max(500_000).optional(),
  monthlySpendLimitGhs: z.number().min(0).max(5_000_000).optional(),
  requireOwnerSpendApproval: z.boolean().optional(),
  changeSummary: z.string().trim().max(240).optional(),
});

export const experienceAiAssistantSchema = z.object({
  task: z.enum([
    'campaign_ideas',
    'headlines_and_ctas',
    'product_descriptions',
    'audience_and_schedule',
    'social_captions',
    'creative_direction',
    'ab_variations',
    'content_calendar',
    'performance_summary',
  ]),
  objective: z
    .enum(['brand_awareness', 'sales_conversion', 'product_launch', 'festive_gifting', 'retention'])
    .optional()
    .default('sales_conversion'),
  productSlug: z.string().trim().max(120).optional(),
  campaignId: z.string().uuid().optional(),
  customGoal: z.string().trim().max(500).optional().default(''),
});

export const experienceAdIntegrationPatchSchema = z.object({
  accountId: z.string().trim().max(120).nullable().optional(),
  accountName: z.string().trim().max(140).nullable().optional(),
  dailySpendLimit: z.number().min(0).max(500_000).optional(),
  monthlySpendLimit: z.number().min(0).max(5_000_000).optional(),
  requireLaunchConfirmation: z.boolean().optional(),
});

export const experienceExternalLaunchSchema = z
  .object({
    campaignId: z.string().uuid(),
    platform: z.enum(['meta_ads', 'google_ads', 'tiktok_ads']),
    action: z
      .enum(['launch', 'increase_budget', 'pause_paid', 'modify_paid'])
      .optional()
      .default('launch'),
    dailyBudget: z.number().min(0).max(100_000),
    confirmPaidLaunch: z.literal(true),
  })
  .refine(
    (data) => data.action === 'pause_paid' || data.dailyBudget > 0,
    {
      message: 'Daily budget must be greater than zero when launching or modifying a paid ad budget.',
      path: ['dailyBudget'],
    }
  );

export const experienceAdTrackSchema = z.object({
  campaignId: z.string().uuid(),
  eventType: z.enum(['impression', 'click']),
  placement: z.string().trim().min(1).max(60).default('website_homepage'),
});

const socialPlatformOverrideSchema = z.object({
  caption: z.string().max(63206).optional(),
  videoTitle: z.string().trim().max(140).optional(),
  boardId: z.string().trim().max(120).optional(),
  privacyStatus: z.enum(['public', 'unlisted', 'private']).optional(),
});

export const experienceSocialPostCreateSchema = z.object({
  slug: slugFieldSchema,
  title: z.string().trim().min(2).max(160),
  contentFormat: z.enum(SOCIAL_POST_FORMATS).optional().default('image_post'),
  caption: z.string().max(63206).optional().default(''),
  videoTitle: z.string().trim().max(140).optional().default(''),
  videoDescription: z.string().max(5000).optional().default(''),
  hashtags: z.array(z.string().trim().min(1).max(60)).max(30).optional().default([]),
  ctaLabel: z.string().trim().max(60).optional().default('Shop Now'),
  ctaUrl: safeHrefSchema.optional().default('/menu'),
  targetPlatforms: z.array(z.enum(SOCIAL_PLATFORMS)).min(1).max(6),
  mediaAssetId: z.string().uuid().nullable().optional(),
  mediaUrls: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(600)
        .refine((v) => isSafeExperienceMediaUrl(v), {
          message: 'Media asset URL must be a relative /path or https:// URL',
        })
    )
    .max(10)
    .optional()
    .default([]),
  coverImageUrl: optionalMediaUrlSchema,
  mediaKind: z.enum(['image', 'video', 'carousel']).optional().default('image'),
  campaignId: z.string().uuid().nullable().optional(),
  productSlug: z.string().trim().max(120).nullable().optional(),
  brandTemplateSlug: slugFieldSchema.nullable().optional(),
  platformOverrides: z
    .record(z.string(), socialPlatformOverrideSchema)
    .refine(
      (obj) =>
        Object.keys(obj).every((k) => (SOCIAL_PLATFORMS as readonly string[]).includes(k)),
      { message: 'Invalid social platform override key' }
    )
    .optional()
    .default({}),
  aiSuggestionsUsed: z.boolean().optional().default(false),
  scheduledAt: isoDateTimeNullableSchema,
  timezone: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .refine((tz) => isValidIanaTimezone(tz), { message: 'Invalid IANA timezone' })
    .optional()
    .default('Africa/Accra'),
});

export const experienceSocialPostPatchSchema = experienceSocialPostCreateSchema
  .omit({ slug: true })
  .partial()
  .extend({
    changeSummary: z.string().trim().max(240).optional(),
  });

export const experienceSocialPostWorkflowSchema = z.object({
  action: z.enum([
    'submit_review',
    'request_changes',
    'approve',
    'schedule',
    'publish_now',
    'retry',
    'archive',
    'duplicate',
  ]),
  scheduledAt: isoDateTimeNullableSchema,
  timezone: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .refine((tz) => isValidIanaTimezone(tz), { message: 'Invalid IANA timezone' })
    .optional(),
  platforms: z.array(z.enum(SOCIAL_PLATFORMS)).max(6).optional(),
  changeSummary: z.string().trim().max(240).optional(),
});

export const experienceSocialAiAssistantSchema = z.object({
  task: z.enum([
    'caption_generation',
    'content_ideation',
    'hashtag_suggestions',
    'campaign_planning',
    'content_repurposing',
    'video_descriptions',
    'creative_recommendations',
    'weekly_content_calendar',
    'performance_summary',
  ]),
  targetPlatforms: z.array(z.enum(SOCIAL_PLATFORMS)).min(1).max(6).optional(),
  contentFormat: z.enum(SOCIAL_POST_FORMATS).optional().default('image_post'),
  productSlug: z.string().trim().max(120).optional(),
  campaignId: z.string().uuid().optional(),
  postId: z.string().uuid().optional(),
  sourceCopy: z.string().trim().max(1500).optional().default(''),
  customPrompt: z.string().trim().max(600).optional().default(''),
});

export const experienceSocialAccountPatchSchema = z.object({
  externalAccountId: z.string().trim().max(120).nullable().optional(),
  handle: z.string().trim().max(100).nullable().optional(),
  accountName: z.string().trim().max(140).nullable().optional(),
  accountType: z.string().trim().max(60).optional(),
  defaultBoardId: z.string().trim().max(120).nullable().optional(),
});

export const experienceSocialAccountActionSchema = z.object({
  action: z.enum(['disconnect', 'sync', 'refresh_token']),
});

export const experienceAutomationActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('run_now'),
    tasks: z
      .array(
        z.enum([
          'scheduled_content_publish',
          'seasonal_theme_sync',
          'campaign_expiration_sweep',
          'banner_placement_sync',
          'recurring_campaign_rollover',
          'social_post_dispatch',
          'performance_metrics_sync',
        ])
      )
      .optional(),
  }),
  z.object({
    action: z.literal('toggle_job'),
    jobKey: z.enum([
      'scheduled_content_publish',
      'seasonal_theme_sync',
      'campaign_expiration_sweep',
      'banner_placement_sync',
      'recurring_campaign_rollover',
      'social_post_dispatch',
      'performance_metrics_sync',
    ]),
    isEnabled: z.boolean(),
  }),
  z.object({
    action: z.literal('resolve_alert'),
    alertId: z.string().uuid(),
  }),
]);

export const experienceRoleAssignmentSchema = z.object({
  userId: z.string().uuid(),
  persona: z.enum([
    'owner',
    'marketing_manager',
    'content_editor',
    'designer',
    'viewer',
  ]),
  notes: z.string().trim().max(240).optional().default(''),
});
