import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import type { ExperienceCampaignRecord } from '../src/lib/experience/types.ts';
import { hasPermission } from '../src/lib/auth/permissions.ts';
import { getAdminRoutePermission } from '../src/lib/auth/route-permissions.ts';
import {
  DEFAULT_BRAND_COLOR_TOKENS,
  DEFAULT_BRAND_SETTINGS,
  DEFAULT_BRAND_TYPOGRAPHY_TOKENS,
  DEFAULT_COMPONENT_GUIDELINES,
  DEFAULT_COORDINATED_PLACEMENTS,
  DEFAULT_ICONOGRAPHY_MANIFEST,
  DEFAULT_LANDING_SECTIONS,
  DEFAULT_LOGO_SYSTEM,
  DEFAULT_MOTION_ENGINE_SETTINGS,
  DEFAULT_PUBLICITY_SETTINGS,
  DEFAULT_THEME,
  getDefaultStorefrontExperience,
} from '../src/lib/experience/defaults.ts';
import {
  canGovernancePersonaPerform,
  resolveEffectivePersona,
} from '../src/lib/experience/permissions.ts';
import {
  computeNextRecurrenceWindow,
  detectScheduleOverlapConflicts,
  resolveCampaignOrchestration,
} from '../src/lib/experience/orchestration-engine.ts';
import {
  ALLOWED_MEDIA_MIME_EXTENSIONS,
  buildBrandCssVariables,
  calculateContrastRatio,
  detectUploadedMediaMime,
  diffBrandSnapshots,
  evaluateBrandColorAccessibility,
  validateSafeSvgUpload,
} from '../src/lib/experience/brand-system.ts';
import {
  SOCIAL_PLATFORM_CAPABILITIES,
  canTransitionSocialPostStatus,
  validateSocialPostForPlatforms,
} from '../src/lib/experience/social-capabilities.ts';
import {
  EVENT_THEME_STARTERS,
  resolveEffectiveStorefrontTheme,
} from '../src/lib/experience/theme-priority.ts';
import {
  APPROVED_MOTION_PRESETS,
  LANDING_LAYOUT_PRESET_IDS,
  LANDING_LAYOUT_PRESETS,
  applyLayoutPresetToSections,
  getMotionSpeedMultiplier,
  resolveTransitionDurationMs,
} from '../src/lib/experience/presets.ts';
import {
  experienceAdIntegrationPatchSchema,
  experienceAdTrackSchema,
  experienceAiAssistantSchema,
  experienceBrandPatchSchema,
  experienceCampaignInputSchema,
  experienceExternalLaunchSchema,
  experienceMediaPatchSchema,
  experienceMotionEnginePatchSchema,
  experiencePageCreateSchema,
  experiencePagePatchSchema,
  experiencePublicityPatchSchema,
  experienceSectionItemSchema,
  experienceSectionMotionSchema,
  experienceSocialAccountPatchSchema,
  experienceSocialAiAssistantSchema,
  experienceSocialPostCreateSchema,
  experienceSocialPostWorkflowSchema,
  experienceTemplateCreateSchema,
  experienceTemplatePatchSchema,
  experienceThemeInputSchema,
  experienceWorkflowTransitionSchema,
} from '../src/lib/experience/schemas.ts';
import {
  canTransitionExperienceStatus,
  containsUnsafeExecutableMarkup,
  isExpiredExperienceRecord,
  isHighImpactExperienceMutation,
  isProtectedSystemRoutePath,
  isReadyForScheduledPublication,
  isSafeExperienceHref,
  isSectionActiveLive,
  isWithinPublicationWindow,
  sanitizeExperienceHref,
  sanitizeSectionContentRecord,
} from '../src/lib/experience/workflow.ts';

function readWorkspace(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), 'utf8');
}

test('Experience Management workflow enforces DRAFT -> PREVIEW -> APPROVAL -> SCHEDULED -> PUBLISHED -> ARCHIVED', () => {
  // Draft cannot jump directly to scheduled or published
  assert.equal(canTransitionExperienceStatus('draft', 'published', true), false);
  assert.equal(canTransitionExperienceStatus('draft', 'scheduled', true), false);
  assert.equal(canTransitionExperienceStatus('draft', 'approved', false), false);
  assert.equal(canTransitionExperienceStatus('draft', 'preview', false), true);

  // Preview requires explicit approval before scheduling or publishing
  assert.equal(canTransitionExperienceStatus('preview', 'published', false), false);
  assert.equal(canTransitionExperienceStatus('preview', 'approved', true), true);

  // Approved requires hasApproval=true for scheduled or published
  assert.equal(canTransitionExperienceStatus('approved', 'scheduled', false), false);
  assert.equal(canTransitionExperienceStatus('approved', 'scheduled', true), true);
  assert.equal(canTransitionExperienceStatus('approved', 'published', true), true);

  // Published can return to draft or archive
  assert.equal(canTransitionExperienceStatus('published', 'archived', true), true);
  assert.equal(canTransitionExperienceStatus('published', 'draft', true), true);
});

test('publication schedule window & auto-expiry evaluate timestamps deterministically', () => {
  const now = new Date('2026-06-15T12:00:00.000Z');

  assert.equal(
    isWithinPublicationWindow(
      {
        status: 'published',
        approvedAt: '2026-06-14T10:00:00.000Z',
        publishedAt: '2026-06-14T11:00:00.000Z',
        scheduledPublishAt: '2026-06-15T10:00:00.000Z',
        expiresAt: '2026-06-20T00:00:00.000Z',
      },
      now
    ),
    true
  );

  // Future scheduled launch is not visible yet
  assert.equal(
    isReadyForScheduledPublication(
      {
        status: 'scheduled',
        approvedAt: '2026-06-14T10:00:00.000Z',
        scheduledPublishAt: '2026-06-16T10:00:00.000Z',
        expiresAt: null,
      },
      now
    ),
    false
  );

  // Arrived scheduled launch IS ready for promotion
  assert.equal(
    isReadyForScheduledPublication(
      {
        status: 'scheduled',
        approvedAt: '2026-06-14T10:00:00.000Z',
        scheduledPublishAt: '2026-06-15T11:55:00.000Z',
        expiresAt: null,
      },
      now
    ),
    true
  );

  // Elapsed expiry is flagged expired and excluded from storefront window
  assert.equal(
    isExpiredExperienceRecord(
      {
        status: 'published',
        expiresAt: '2026-06-15T11:59:00.000Z',
      },
      now
    ),
    true
  );
  assert.equal(
    isWithinPublicationWindow(
      {
        status: 'published',
        approvedAt: '2026-06-14T10:00:00.000Z',
        publishedAt: '2026-06-14T11:00:00.000Z',
        scheduledPublishAt: null,
        expiresAt: '2026-06-15T11:59:00.000Z',
      },
      now
    ),
    false
  );
});

test('high-impact Experience actions require owner re-authentication', () => {
  assert.equal(
    isHighImpactExperienceMutation({ entityType: 'brand', action: 'publish' }),
    true
  );
  assert.equal(
    isHighImpactExperienceMutation({ entityType: 'theme', action: 'activate' }),
    true
  );
  assert.equal(
    isHighImpactExperienceMutation({
      entityType: 'page',
      action: 'publish',
      routePath: '/',
    }),
    true
  );
  assert.equal(
    isHighImpactExperienceMutation({
      entityType: 'campaign',
      action: 'rollback',
      kind: 'visual_campaign',
    }),
    true
  );
  assert.equal(
    isHighImpactExperienceMutation({
      entityType: 'page',
      action: 'submit_preview',
      routePath: '/',
    }),
    false
  );
});

test('CTA and media URL sanitizers block XSS and open redirects', () => {
  assert.equal(isSafeExperienceHref('/menu'), true);
  assert.equal(isSafeExperienceHref('https://briellejuicipress.com/menu'), true);
  assert.equal(isSafeExperienceHref('//evil.com'), false);
  assert.equal(isSafeExperienceHref('javascript:alert(1)'), false);
  assert.equal(sanitizeExperienceHref('javascript:alert(1)', '/menu'), '/menu');
});

test('Experience Zod schemas validate structured entities cleanly', () => {
  const pageOk = experiencePageCreateSchema.safeParse({
    title: 'Summer Cleanse',
    slug: 'Summer Cleanse!',
    routePath: '/collections/summer-cleanse',
    pageType: 'custom',
  });
  assert.equal(pageOk.success, true);
  if (pageOk.success) {
    assert.equal(pageOk.data.slug, 'summer-cleanse');
  }

  const badCampaign = experienceCampaignInputSchema.safeParse({
    slug: 'bad-cta',
    kind: 'promo_banner',
    title: 'Bad CTA',
    headline: 'Test',
    ctaHref: 'javascript:alert(1)',
  });
  assert.equal(badCampaign.success, false);

  const badTheme = experienceThemeInputSchema.safeParse({
    slug: 'bad-theme',
    name: 'Invalid',
    tokens: {
      backgroundColor: 'expression(alert(1))',
      surfaceColor: '#000',
      surfaceElevated: '#111',
      accentColor: '#84cc16',
      accentBright: '#a3e635',
      ctaFrom: '#a3e635',
      ctaTo: '#65a30d',
      ctaText: '#041106',
      textPrimary: '#fff',
      textMuted: '#aaa',
      borderColor: '#222',
      glowColor: '#84cc16',
      headingFont: 'cormorant',
      bodyFont: 'inter',
    },
    motionPreset: {
      mode: 'full',
      enableAtmosphere: true,
      parallaxIntensity: 1,
      marqueeDurationSec: 34,
      respectReducedMotion: true,
    },
  });
  assert.equal(badTheme.success, false);

  assert.equal(
    experienceWorkflowTransitionSchema.safeParse({
      entityType: 'page',
      entityId: '123',
      action: 'publish',
    }).success,
    true
  );
});

test('Experience RBAC permissions, route guards, sidebar modules, and DB migration contracts hold', () => {
  assert.equal(hasPermission(['customer'], 'experience.read'), false);
  assert.equal(hasPermission(['staff'], 'experience.write'), false);
  assert.equal(hasPermission(['manager'], 'experience.read'), true);
  assert.equal(hasPermission(['manager'], 'experience.write'), true);
  assert.equal(hasPermission(['manager'], 'experience.publish'), false);
  assert.equal(hasPermission(['admin'], 'experience.publish'), true);
  assert.equal(hasPermission(['admin'], 'experience.brand'), true);
  assert.equal(getAdminRoutePermission('/admin/experience'), 'experience.read');
  assert.equal(getAdminRoutePermission('/admin/experience/landing'), 'experience.read');
  assert.equal(getAdminRoutePermission('/admin/experience/brand'), 'experience.read');

  const sidebar = readWorkspace('src/components/layout/AdminSidebar.tsx');
  for (const label of [
    'Overview',
    'Dashboard Overview',
    'Experience Management',
    'Landing Page Studio',
    'Homepage Studio',
    'Page Manager',
    'Motion & Media',
    'Advertisement Manager',
    'Social Media Manager',
    'Publishing Calendar',
    'Brand Management',
    'Brand Studio',
    'Theme Manager',
    'Template Library',
    'Asset Library',
    'Business Operations',
    'Orders & Products',
    'Inventory & Fulfilment',
    'Financial Ledger',
    'Analytics',
    'Settings & Security',
  ]) {
    assert.ok(sidebar.includes(label), `AdminSidebar missing "${label}"`);
  }

  const contextBar = readWorkspace('src/components/layout/AdminContextBar.tsx');
  for (const preservedRoute of [
    '/admin/products',
    '/admin/customers',
    '/admin/fulfil',
    '/admin/delivery',
    '/admin/payments',
    '/admin/marketing',
    '/admin/experience/campaigns',
    '/admin/experience',
    'Breadcrumb',
  ]) {
    assert.ok(contextBar.includes(preservedRoute), `AdminContextBar missing "${preservedRoute}"`);
  }

  for (const relPage of [
    'src/app/admin/dashboard/page.tsx',
    'src/app/admin/orders/page.tsx',
    'src/app/admin/fulfil/page.tsx',
    'src/app/admin/products/page.tsx',
    'src/app/admin/inventory/page.tsx',
    'src/app/admin/customers/page.tsx',
    'src/app/admin/delivery/page.tsx',
    'src/app/admin/ledger/page.tsx',
    'src/app/admin/analytics/page.tsx',
    'src/app/admin/marketing/page.tsx',
    'src/app/admin/payments/page.tsx',
    'src/app/admin/settings/page.tsx',
    'src/app/admin/experience/page.tsx',
    'src/app/admin/experience/landing/page.tsx',
    'src/app/admin/experience/homepage/page.tsx',
    'src/app/admin/experience/pages/page.tsx',
    'src/app/admin/experience/campaigns/page.tsx',
    'src/app/admin/experience/media/page.tsx',
    'src/app/admin/experience/themes/page.tsx',
    'src/app/admin/experience/ads/page.tsx',
    'src/app/admin/experience/social/page.tsx',
    'src/app/admin/experience/brand/page.tsx',
    'src/app/admin/experience/templates/page.tsx',
    'src/app/admin/experience/assets/page.tsx',
    'src/app/admin/experience/calendar/page.tsx',
  ]) {
    assert.equal(existsSync(resolve(process.cwd(), relPage)), true, `Missing ${relPage}`);
    const pageSrc = readWorkspace(relPage);
    assert.match(pageSrc, /requireAdminRoute/);
  }

  const shellSrc = readWorkspace('src/components/layout/AdminPageShell.tsx');
  assert.match(shellSrc, /AdminContextBar/);

  const dashboardSrc = readWorkspace('src/app/admin/dashboard/view.tsx');
  for (const needle of [
    'Pending Orders',
    'Completed Orders',
    'Product Count',
    'Low-Stock Products',
    'Recent Transactions',
    'Fulfilment',
    'Active Campaigns',
    'Pending Content Approvals',
    'Website Publishing',
  ]) {
    assert.ok(dashboardSrc.includes(needle), `Dashboard view missing "${needle}"`);
  }

  const schemaBanner = readWorkspace('src/components/admin/experience/SchemaUnavailableBanner.tsx');
  assert.match(schemaBanner, /Database Schema Unavailable/);

  const migration = readWorkspace('supabase/migrations/0028_experience_management.sql');
  for (const tableName of [
    'experience_media_assets',
    'experience_themes',
    'experience_templates',
    'experience_pages',
    'experience_sections',
    'experience_campaigns',
    'experience_brand_settings',
    'experience_versions',
    'experience_audit_log',
  ]) {
    assert.ok(migration.includes(tableName), `Migration missing table ${tableName}`);
  }
  assert.match(migration, /approved_at is not null/);

  const defaultStorefront = getDefaultStorefrontExperience('/');
  assert.equal(defaultStorefront.page.sections.length, 6);
  assert.equal(defaultStorefront.brand.tagline, 'PURE. FRESH. POWERFUL.');
});

test('Landing Page Layout Presets, Section Motion Controls, Section Lifecycle, and Isolated Draft Contracts hold', () => {
  assert.deepEqual([...LANDING_LAYOUT_PRESET_IDS], [
    'premium-minimal',
    'cinematic-showcase',
    'fresh-natural',
    'editorial-luxury',
    'seasonal-campaign',
  ]);

  const applied = applyLayoutPresetToSections('editorial-luxury', DEFAULT_LANDING_SECTIONS);
  const hero = applied.find((s) => s.sectionType === 'hero');
  assert.ok(hero);
  assert.equal(hero.content.heroAlign, 'centered');
  assert.equal(hero.content.primaryCtaLabel, 'GET STARTED');
  assert.equal(hero.motionConfig.transitionSpeed, LANDING_LAYOUT_PRESETS['editorial-luxury'].motionDefaults.transitionSpeed);

  assert.equal(resolveTransitionDurationMs('cinematic', 'off', true, false), 0);
  assert.equal(resolveTransitionDurationMs('cinematic', 'expressive', true, true), 0);
  assert.ok(resolveTransitionDurationMs('fast', 'balanced', true, false) > 0);

  assert.equal(
    experienceSectionMotionSchema.safeParse({
      entranceAnimation: 'split-reveal',
      scrollAnimation: 'stagger-children',
      hoverEffect: 'spotlight-glow',
      transitionSpeed: 'cinematic',
      backgroundMovement: 'aurora-drift',
      mediaBehavior: 'ambient-video',
      intensity: 'expressive',
      respectReducedMotion: true,
    }).success,
    true
  );

  const now = new Date('2026-07-01T12:00:00.000Z');
  assert.equal(
    isSectionActiveLive({ isVisible: true, status: 'published', scheduledPublishAt: null, expiresAt: null }, now),
    true
  );
  assert.equal(
    isSectionActiveLive({ isVisible: true, status: 'draft' }, now),
    false
  );
  assert.equal(
    isSectionActiveLive({ isVisible: true, status: 'archived' }, now),
    false
  );
  assert.equal(
    isSectionActiveLive({
      isVisible: true,
      status: 'published',
      expiresAt: '2026-07-01T11:59:00.000Z',
    }, now),
    false
  );

  const migration29 = readWorkspace('supabase/migrations/0029_section_scheduling_and_studio.sql');
  assert.match(migration29, /layout_preset/);
  assert.match(migration29, /draft_payload/);
  assert.match(migration29, /product_collections/);
  assert.match(migration29, /video_showcase/);

  const serverSrc = readWorkspace('src/lib/experience/server.ts');
  assert.match(serverSrc, /commitPageDraftToLive/);
  assert.match(serverSrc, /isSectionActiveLive/);
  assert.match(serverSrc, /draftPayload: null/);
});

test('Motion & Media Engine presets, schemas, video fallback config, and admin route contracts hold', () => {
  assert.equal(DEFAULT_MOTION_ENGINE_SETTINGS.presetId, 'brielle-signature');
  assert.equal(DEFAULT_MOTION_ENGINE_SETTINGS.effects.ambient3dHero, true);
  assert.equal(DEFAULT_MOTION_ENGINE_SETTINGS.effects.interactive3dBottle, true);
  assert.equal(getMotionSpeedMultiplier('fast') < 1, true);
  assert.equal(getMotionSpeedMultiplier('cinematic') > 1, true);
  assert.equal(APPROVED_MOTION_PRESETS['static-accessible'].intensity, 'off');

  const validPatch = experienceMotionEnginePatchSchema.safeParse({
    presetId: 'performance-lite',
    speed: 'fast',
    intensity: 'subtle',
    mobileFallback: {
      strategy: 'poster-only',
      disable3dOnMobile: true,
    },
    mediaBindings: {
      heroDesktopVideoUrl: '/videos/press.mp4',
      heroMobileVideoUrl: '/videos/press-mobile.mp4',
      heroPosterUrl: '/images/hero-bottles.png',
    },
    effects: {
      ambient3dHero: false,
      floatingFruitElements: true,
    },
  });
  assert.equal(validPatch.success, true);

  const unsafePatch = experienceMotionEnginePatchSchema.safeParse({
    mediaBindings: {
      heroDesktopVideoUrl: 'javascript:alert(1)',
    },
  });
  assert.equal(unsafePatch.success, false);

  const scheduledMedia = experienceMediaPatchSchema.safeParse({
    posterUrl: '/images/hero-bottles.png',
    mobileVideoUrl: '/videos/mobile.mp4',
    webmUrl: '/videos/loop.webm',
    scheduledStartAt: '2026-12-01T00:00:00.000Z',
    scheduledEndAt: '2026-12-31T23:59:59.000Z',
  });
  assert.equal(scheduledMedia.success, true);

  const migration30 = readWorkspace('supabase/migrations/0030_motion_media_engine.sql');
  assert.match(migration30, /motion_settings/);
  assert.match(migration30, /mobile_video_url/);
  assert.match(migration30, /webm_url/);
  assert.match(migration30, /scheduled_start_at/);

  const motionApi = readWorkspace('src/app/api/admin/experience/motion/route.ts');
  assert.match(motionApi, /authorizeApi/);
  assert.match(motionApi, /updateMotionEngineSettings/);

  const motionStudio = readWorkspace('src/components/admin/experience/MotionSettingsStudio.tsx');
  assert.match(motionStudio, /Restore Default Settings/);
  assert.match(motionStudio, /Approved Animation Presets/);
  assert.match(motionStudio, /Mobile Video Delivery Strategy/);
});

test('AI Advertisement Manager, Homepage Publicity ON/OFF, Campaign Builder, and External OAuth security contracts hold', () => {
  assert.equal(DEFAULT_PUBLICITY_SETTINGS.homepagePublicityEnabled, true);
  assert.equal(DEFAULT_PUBLICITY_SETTINGS.requireOwnerSpendApproval, true);
  assert.equal(DEFAULT_PUBLICITY_SETTINGS.dailySpendLimitGhs, 0);

  assert.equal(canTransitionExperienceStatus('published', 'paused', true), true);
  assert.equal(canTransitionExperienceStatus('paused', 'published', true), true);
  assert.equal(canTransitionExperienceStatus('published', 'completed', true), true);
  assert.equal(canTransitionExperienceStatus('paused', 'completed', true), true);

  assert.equal(
    experiencePublicityPatchSchema.safeParse({
      homepagePublicityEnabled: false,
      dailySpendLimitGhs: 500,
    }).success,
    true
  );

  assert.equal(
    experienceAiAssistantSchema.safeParse({
      task: 'ab_variations',
      objective: 'festive_gifting',
      productSlug: 'the-royal-box',
    }).success,
    true
  );

  assert.equal(
    experienceAdIntegrationPatchSchema.safeParse({
      dailySpendLimit: 250,
      monthlySpendLimit: 2500,
      requireLaunchConfirmation: true,
    }).success,
    true
  );

  assert.equal(
    experienceExternalLaunchSchema.safeParse({
      campaignId: '123e4567-e89b-42d3-a456-426614174101',
      platform: 'meta_ads',
      dailyBudget: 100,
      confirmPaidLaunch: true,
    }).success,
    true
  );
  assert.equal(
    experienceExternalLaunchSchema.safeParse({
      campaignId: '123e4567-e89b-42d3-a456-426614174101',
      platform: 'meta_ads',
      dailyBudget: 0,
      confirmPaidLaunch: true,
    }).success,
    false
  );
  assert.equal(
    experienceAdTrackSchema.safeParse({
      campaignId: '123e4567-e89b-42d3-a456-426614174101',
      eventType: 'click',
      placement: 'website_homepage',
    }).success,
    true
  );

  const migration31 = readWorkspace('supabase/migrations/0031_ads_and_publicity_manager.sql');
  assert.match(migration31, /publicity_settings/);
  assert.match(migration31, /experience_ad_metrics/);
  assert.match(migration31, /experience_ad_integrations/);
  assert.match(migration31, /revoke all on table public\.experience_ad_integrations from public, anon, authenticated/i);

  const integrationsLib = readWorkspace('src/lib/experience/ad-integrations.ts');
  assert.match(integrationsLib, /aes-256-gcm/);
  assert.match(integrationsLib, /revokeAdIntegration/);
  assert.match(integrationsLib, /verifyAdOAuthState/);

  const aiLib = readWorkspace('src/lib/experience/ai-campaign-assistant.ts');
  assert.match(aiLib, /requiresHumanAuthorization:\s*true/);

  const adsView = readWorkspace('src/components/admin/experience/AdvertisementManagerWorkspace.tsx');
  assert.match(adsView, /Advertisement Dashboard/);
  assert.match(adsView, /Campaign Builder/);
  assert.match(adsView, /Ad Creative Library/);
  assert.match(adsView, /External Ad Platforms/);

  const publicityPanel = readWorkspace('src/components/admin/experience/HomepagePublicityPanel.tsx');
  assert.match(publicityPanel, /Homepage Publicity:/);
});

test('Unified Social Media Management Center capabilities, workflow, schemas, and OAuth security hold', () => {
  assert.deepEqual(Object.keys(SOCIAL_PLATFORM_CAPABILITIES), [
    'instagram',
    'facebook',
    'tiktok',
    'youtube',
    'x',
    'pinterest',
  ]);
  assert.equal(SOCIAL_PLATFORM_CAPABILITIES.youtube.supportsStoriesApi, false);
  assert.equal(SOCIAL_PLATFORM_CAPABILITIES.x.maxCaptionLength, 280);
  assert.equal(SOCIAL_PLATFORM_CAPABILITIES.facebook.supportsStoriesApi, false);

  const validation = validateSocialPostForPlatforms({
    contentFormat: 'story',
    caption: 'Warm sunrise cold press in Accra!',
    hashtags: ['#BrielleJuiciPress'],
    mediaKind: 'image',
    mediaUrls: ['/images/hero-bottles.png'],
    targetPlatforms: ['instagram', 'youtube', 'x'],
    accounts: [],
  });
  assert.equal(validation.blockedPlatforms.includes('youtube'), true);
  assert.equal(validation.blockedPlatforms.includes('x'), true);
  assert.equal(
    validation.issues.some((i) => i.platform === 'instagram' && i.code === 'OAUTH_DISCONNECTED'),
    true
  );

  assert.equal(canTransitionSocialPostStatus('draft', 'scheduled', true), false);
  assert.equal(canTransitionSocialPostStatus('approved', 'scheduled', false), false);
  assert.equal(canTransitionSocialPostStatus('approved', 'scheduled', true), true);
  assert.equal(canTransitionSocialPostStatus('failed', 'publishing', true), true);

  assert.equal(
    experienceSocialPostCreateSchema.safeParse({
      slug: 'harvest-reel-drop',
      title: 'Harvest Reel Launch',
      contentFormat: 'reel',
      caption: 'Fresh cold-pressed pineapple ginger!',
      targetPlatforms: ['instagram', 'tiktok'],
      timezone: 'Africa/Accra',
    }).success,
    true
  );
  assert.equal(
    experienceSocialPostCreateSchema.safeParse({
      slug: 'bad-tz',
      title: 'Bad TZ',
      targetPlatforms: ['instagram'],
      timezone: 'Mars/Olympus_Mons',
    }).success,
    false
  );
  assert.equal(
    experienceSocialPostWorkflowSchema.safeParse({ action: 'publish_now' }).success,
    true
  );
  assert.equal(
    experienceSocialAiAssistantSchema.safeParse({ task: 'weekly_content_calendar' }).success,
    true
  );
  assert.equal(
    experienceSocialAccountPatchSchema.safeParse({ defaultBoardId: 'board-123' }).success,
    true
  );

  const migration32 = readWorkspace('supabase/migrations/0032_social_media_center.sql');
  assert.match(migration32, /experience_social_accounts/);
  assert.match(migration32, /experience_social_posts/);
  assert.match(migration32, /experience_social_publish_attempts/);
  assert.match(migration32, /experience_social_metrics/);
  assert.match(
    migration32,
    /revoke all on table public\.experience_social_accounts from public, anon, authenticated/i
  );

  const socialLib = readWorkspace('src/lib/experience/social-integrations.ts');
  assert.match(socialLib, /createPkceChallenge/);
  assert.match(socialLib, /timingSafeEqual/);
  assert.match(socialLib, /disconnectSocialAccount/);

  const socialUi = readWorkspace('src/components/admin/experience/SocialMediaCenterWorkspace.tsx');
  assert.match(socialUi, /Social Media Management Center/);
  assert.match(socialUi, /Visual Content Calendar/);
  assert.match(socialUi, /Accounts & OAuth Security/);
});

test('Dynamic Themes, Festive Experiences, 4-Tier Precedence, Africa/Accra scheduling, and Safe Restoration hold', () => {
  assert.ok(EVENT_THEME_STARTERS.some((s) => s.themeCategory === 'public_holiday'));
  assert.ok(EVENT_THEME_STARTERS.some((s) => s.themeCategory === 'festive_holiday'));
  assert.ok(EVENT_THEME_STARTERS.some((s) => s.themeCategory === 'commercial_event'));
  assert.ok(EVENT_THEME_STARTERS.some((s) => s.themeCategory === 'brand_event'));

  const customThemeOk = experienceThemeInputSchema.safeParse({
    slug: 'accra-wellness-week',
    name: 'Accra Botanical Week',
    themeCategory: 'custom_event',
    eventName: 'Accra Botanical Week',
    priorityTier: 'seasonal',
    timezone: 'Africa/Accra',
    isSeasonal: true,
    tokens: DEFAULT_THEME.tokens,
    motionPreset: DEFAULT_THEME.motionPreset,
    seasonalConfig: {
      decorativeEffect: 'easter-botanicals',
      bannerEnabled: true,
      bannerHeadline: 'Fresh wellness packs all week in Accra',
    },
  });
  assert.equal(customThemeOk.success, true);

  const now = new Date('2026-12-20T12:00:00.000Z');
  const seasonalTheme = {
    ...DEFAULT_THEME,
    id: 'theme-christmas',
    slug: 'christmas-royal',
    isDefaultBrand: false,
    themeCategory: 'festive_holiday' as const,
    priorityTier: 'seasonal' as const,
    isActive: true,
  };
  const campaignTheme = {
    ...DEFAULT_THEME,
    id: 'theme-campaign',
    slug: 'campaign-drop',
    isDefaultBrand: false,
    themeCategory: 'commercial_event' as const,
    priorityTier: 'campaign' as const,
    isActive: false,
  };
  const pageOverrideTheme = {
    ...DEFAULT_THEME,
    id: 'theme-page',
    slug: 'page-special',
    isDefaultBrand: false,
    themeCategory: 'brand_event' as const,
    priorityTier: 'page_override' as const,
    isActive: false,
  };

  // Tier 4 wins over Campaign, Seasonal, and Brand Default
  const resPage = resolveEffectiveStorefrontTheme({
    validPublishedThemes: [DEFAULT_THEME, seasonalTheme, campaignTheme, pageOverrideTheme],
    pageThemeId: pageOverrideTheme.id,
    activeCampaigns: [
      {
        id: 'camp-1',
        themeId: campaignTheme.id,
        status: 'published',
        approvedAt: '2026-12-01T00:00:00.000Z',
        publishedAt: '2026-12-01T00:00:00.000Z',
        scheduledPublishAt: null,
        expiresAt: null,
      } as unknown as ExperienceCampaignRecord,
    ],
    fallbackDefault: DEFAULT_THEME,
    now,
  });
  assert.equal(resPage.winningTheme.id, pageOverrideTheme.id);
  assert.equal(resPage.winningTier, 'page_override');
  assert.ok(resPage.conflictPreventedCount >= 2);

  // Tier 3 Campaign wins over Tier 2 Seasonal when no page override
  const resCamp = resolveEffectiveStorefrontTheme({
    validPublishedThemes: [DEFAULT_THEME, seasonalTheme, campaignTheme],
    pageThemeId: null,
    activeCampaigns: [
      {
        id: 'camp-1',
        themeId: campaignTheme.id,
        status: 'published',
        approvedAt: '2026-12-01T00:00:00.000Z',
        publishedAt: '2026-12-01T00:00:00.000Z',
        scheduledPublishAt: null,
        expiresAt: null,
      } as unknown as ExperienceCampaignRecord,
    ],
    fallbackDefault: DEFAULT_THEME,
    now,
  });
  assert.equal(resCamp.winningTheme.id, campaignTheme.id);
  assert.equal(resCamp.winningTier, 'campaign');

  // Tier 2 Seasonal wins over Tier 1 Brand Default
  const resSeasonal = resolveEffectiveStorefrontTheme({
    validPublishedThemes: [DEFAULT_THEME, seasonalTheme],
    pageThemeId: null,
    activeCampaigns: [],
    fallbackDefault: DEFAULT_THEME,
    now,
  });
  assert.equal(resSeasonal.winningTheme.id, seasonalTheme.id);
  assert.equal(resSeasonal.winningTier, 'seasonal');

  const migration33 = readWorkspace('supabase/migrations/0033_dynamic_themes_and_events.sql');
  assert.match(migration33, /Africa\/Accra/);
  assert.match(migration33, /is_default_brand/);
  assert.match(migration33, /seasonal_config/);
  assert.match(migration33, /draft_payload/);

  const overlay = readWorkspace('src/components/experience/SeasonalAtmosphereOverlay.tsx');
  assert.match(overlay, /\/checkout/);
  assert.match(overlay, /pointer-events-none/);

  const themeUi = readWorkspace('src/components/admin/experience/ThemeStudioWorkspace.tsx');
  assert.match(themeUi, /Restore Default Brand Theme/);
  assert.match(themeUi, /4-Tier Theme Priority Precedence/);
  assert.match(themeUi, /Africa\/Accra/);
});

test('Central Brand Studio contrast guard, SVG XSS sanitizer, CSS tokens, version diff, and global wiring hold', () => {
  // 1. Default Brielle brand palette passes WCAG AA >= 4.5:1
  const defaultAudit = evaluateBrandColorAccessibility(DEFAULT_BRAND_COLOR_TOKENS);
  assert.equal(defaultAudit.passesMinimumContrast, true);
  assert.equal(defaultAudit.blockingIssues.length, 0);
  assert.ok(calculateContrastRatio('#ffffff', '#040805') >= 15);

  // 2. Unreadable white-on-white or dark-on-dark fails both utility and Zod brand schema
  const unreadableColors = {
    ...DEFAULT_BRAND_COLOR_TOKENS,
    textPrimary: '#060a07',
    backgroundPrimary: '#040805',
  };
  const failedAudit = evaluateBrandColorAccessibility(unreadableColors);
  assert.equal(failedAudit.passesMinimumContrast, false);
  assert.ok(failedAudit.blockingIssues.length >= 1);

  const schemaReject = experienceBrandPatchSchema.safeParse({
    brandName: DEFAULT_BRAND_SETTINGS.brandName,
    wordmarkPrefix: DEFAULT_BRAND_SETTINGS.wordmarkPrefix,
    wordmarkSub: DEFAULT_BRAND_SETTINGS.wordmarkSub,
    tagline: DEFAULT_BRAND_SETTINGS.tagline,
    description: DEFAULT_BRAND_SETTINGS.description,
    defaultSeoTitle: DEFAULT_BRAND_SETTINGS.defaultSeoTitle,
    defaultSeoDescription: DEFAULT_BRAND_SETTINGS.defaultSeoDescription,
    colorTokens: unreadableColors,
  });
  assert.equal(schemaReject.success, false);

  const schemaAccept = experienceBrandPatchSchema.safeParse({
    brandName: DEFAULT_BRAND_SETTINGS.brandName,
    wordmarkPrefix: DEFAULT_BRAND_SETTINGS.wordmarkPrefix,
    wordmarkSub: DEFAULT_BRAND_SETTINGS.wordmarkSub,
    tagline: DEFAULT_BRAND_SETTINGS.tagline,
    description: DEFAULT_BRAND_SETTINGS.description,
    defaultSeoTitle: DEFAULT_BRAND_SETTINGS.defaultSeoTitle,
    defaultSeoDescription: DEFAULT_BRAND_SETTINGS.defaultSeoDescription,
    logoSystem: DEFAULT_LOGO_SYSTEM,
    iconographyManifest: DEFAULT_ICONOGRAPHY_MANIFEST,
    colorTokens: DEFAULT_BRAND_COLOR_TOKENS,
    typographyTokens: DEFAULT_BRAND_TYPOGRAPHY_TOKENS,
    componentGuidelines: DEFAULT_COMPONENT_GUIDELINES,
  });
  assert.equal(schemaAccept.success, true);

  // 3. SVG XSS sanitization rejects embedded scripts, handlers, and foreignObject
  assert.equal(
    validateSafeSvgUpload('<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>').valid,
    true
  );
  assert.equal(
    validateSafeSvgUpload('<svg><script>alert(1)</script></svg>').valid,
    false
  );
  assert.equal(
    validateSafeSvgUpload('<svg onload="alert(1)"><circle /></svg>').valid,
    false
  );
  assert.equal(
    validateSafeSvgUpload('<svg><foreignObject><div>hi</div></foreignObject></svg>').valid,
    false
  );

  // 4. CSS custom properties and side-by-side version diff engine
  const cssVars = buildBrandCssVariables(DEFAULT_BRAND_SETTINGS);
  assert.equal(cssVars['--bjp-brand-primary'], '#84cc16');
  assert.equal(cssVars['--bjp-bg-primary'], '#040805');
  assert.ok(cssVars['--bjp-font-display-stack']?.includes('--font-cormorant'));

  const diffs = diffBrandSnapshots(
    {
      tagline: 'PURE. FRESH. POWERFUL.',
      colorTokens: DEFAULT_BRAND_COLOR_TOKENS,
    },
    {
      tagline: 'BOLD. FRESH. CHILLED.',
      colorTokens: { ...DEFAULT_BRAND_COLOR_TOKENS, accent: '#bef264' },
    }
  );
  assert.equal(diffs.length, 2);
  assert.ok(diffs.some((d) => d.key === 'tagline'));
  assert.ok(diffs.some((d) => d.key === 'accent'));

  // 5. Template creation & edit schemas support all Brand Studio template categories
  assert.equal(
    experienceTemplateCreateSchema.safeParse({
      slug: 'harvest-product-card',
      name: 'Harvest Product Card',
      category: 'product_card',
      description: 'Reusable cold-pressed SKU presentation template',
      sectionsBlueprint: [
        {
          sectionKey: 'hero-1',
          sectionType: 'featured_products',
          title: 'Featured Harvest Trio',
          isVisible: true,
        },
      ],
    }).success,
    true
  );
  assert.equal(
    experienceTemplatePatchSchema.safeParse({
      name: 'Updated Product Showcase',
      category: 'product_showcase',
    }).success,
    true
  );

  // 6. Global layout, manifest, BrielleLogo, migration 0034, and published asset guard contracts
  const migration34 = readWorkspace('supabase/migrations/0034_brand_studio_and_design_system.sql');
  for (const col of [
    'logo_system',
    'iconography_manifest',
    'color_tokens',
    'typography_tokens',
    'component_guidelines',
  ]) {
    assert.ok(migration34.includes(col), `Migration 0034 missing column ${col}`);
  }

  const manifestSrc = readWorkspace('src/app/manifest.ts');
  assert.match(manifestSrc, /iconographyManifest/);
  assert.match(manifestSrc, /cacheVersion/);

  const logoSrc = readWorkspace('src/components/brand/BrielleLogo.tsx');
  assert.match(logoSrc, /object-contain/);
  assert.match(logoSrc, /useBrandSystem/);

  const serverSrc = readWorkspace('src/lib/experience/server.ts');
  assert.match(serverSrc, /ASSET_IN_USE/);
  assert.match(serverSrc, /revalidatePath\('\/', 'layout'\)/);

  const mediaApiSrc = readWorkspace('src/app/api/admin/experience/media/route.ts');
  assert.match(mediaApiSrc, /validateSafeSvgUpload/);
  assert.match(mediaApiSrc, /replaceAssetId/);
});

test('Unified Experience Automation RBAC personas, priority conflict resolution, recurrence, cron security, and 0035 invariants hold', () => {
  // 1. Adapted RBAC Personas prevent privilege escalation and enforce strict least privilege
  assert.equal(resolveEffectivePersona(['manager'], 'owner'), 'marketing_manager');
  assert.equal(resolveEffectivePersona(['staff'], 'owner'), 'viewer');
  assert.equal(resolveEffectivePersona(['super_admin'], null), 'owner');

  assert.equal(
    canGovernancePersonaPerform({
      roles: ['super_admin'],
      assignedPersona: 'owner',
      capability: 'experience.ads.approve',
    }),
    true
  );
  assert.equal(
    canGovernancePersonaPerform({
      roles: ['super_admin'],
      assignedPersona: 'owner',
      capability: 'payments.admin',
    }),
    true
  );
  assert.equal(
    canGovernancePersonaPerform({
      roles: ['manager'],
      assignedPersona: 'marketing_manager',
      capability: 'experience.campaigns',
    }),
    true
  );
  assert.equal(
    canGovernancePersonaPerform({
      roles: ['manager'],
      assignedPersona: 'marketing_manager',
      capability: 'experience.publish',
    }),
    false
  );
  assert.equal(
    canGovernancePersonaPerform({
      roles: ['manager'],
      assignedPersona: 'marketing_manager',
      capability: 'experience.ads.approve',
    }),
    false
  );
  assert.equal(
    canGovernancePersonaPerform({
      roles: ['manager'],
      assignedPersona: 'content_editor',
      capability: 'experience.templates',
    }),
    true
  );
  assert.equal(
    canGovernancePersonaPerform({
      roles: ['manager'],
      assignedPersona: 'content_editor',
      capability: 'experience.brand',
    }),
    false
  );
  assert.equal(
    canGovernancePersonaPerform({
      roles: ['manager'],
      assignedPersona: 'designer',
      capability: 'experience.design',
    }),
    true
  );
  assert.equal(
    canGovernancePersonaPerform({
      roles: ['manager'],
      assignedPersona: 'designer',
      capability: 'experience.publish',
    }),
    false
  );
  assert.equal(
    canGovernancePersonaPerform({
      roles: ['staff'],
      assignedPersona: 'viewer',
      capability: 'experience.read',
    }),
    true
  );
  assert.equal(
    canGovernancePersonaPerform({
      roles: ['staff'],
      assignedPersona: 'viewer',
      capability: 'experience.write',
    }),
    false
  );

  // 2. Campaign priority conflict resolution & Homepage Publicity toggle
  const now = new Date('2026-12-20T12:00:00.000Z');
  const baseCamp: ExperienceCampaignRecord = {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'camp-a',
    kind: 'visual_campaign',
    title: 'Christmas Harvest Hero',
    objective: 'festive_gifting',
    placement: 'home_hero',
    eyebrow: 'Limited Festivities',
    headline: 'Holiday Pressed Trio',
    subheadline: 'Fresh seasonal gift boxes',
    body: '',
    ctaLabel: 'Order Gift Box',
    ctaHref: '/menu',
    landingPath: '/menu',
    mediaAssetId: null,
    imageUrl: '/images/hero-bottles.png',
    videoUrl: null,
    imageAlt: 'Gift box',
    socialChannels: ['instagram'],
    hashtags: ['#BrielleChristmas'],
    publicationChannels: ['website_homepage', 'instagram'],
    targetAudience: {},
    budgetAmount: 0,
    budgetCurrency: 'GHS',
    spendingCapAmount: 0,
    showOnHomepage: true,
    featuredProductSlugs: ['the-royal-box'],
    aiVariants: [],
    externalCampaignRefs: {},
    themeId: null,
    priority: 1,
    isHighImpact: true,
    status: 'published',
    approvedBy: 'owner-1',
    approvedAt: '2026-12-19T10:00:00.000Z',
    scheduledPublishAt: '2026-12-20T00:00:00.000Z',
    expiresAt: '2026-12-26T23:59:59.000Z',
    publishedAt: '2026-12-19T12:00:00.000Z',
    pausedAt: null,
    completedAt: null,
    timezone: 'Africa/Accra',
    recurrenceRule: 'none',
    recurrenceInterval: 1,
    recurrenceEndAt: null,
    autoActivate: true,
    conflictResolution: 'priority_wins',
    coordinatedPlacements: {
      ...DEFAULT_COORDINATED_PLACEMENTS,
      heroOverride: {
        ...DEFAULT_COORDINATED_PLACEMENTS.heroOverride,
        enabled: true,
        headlineLine1: 'Christmas Harvest Collection',
        ctaLabel: 'Shop Festive Boxes',
      },
      landingPromo: {
        ...DEFAULT_COORDINATED_PLACEMENTS.landingPromo,
        enabled: true,
        badgeText: 'Festive Drop',
        headline: 'Complimentary chilled Accra delivery',
        ctaHref: '/menu',
      },
    },
    currentVersion: 1,
    createdBy: null,
    updatedBy: null,
    createdAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T12:00:00.000Z',
  };

  const lowerPriorityCamp: ExperienceCampaignRecord = {
    ...baseCamp,
    id: '22222222-2222-4222-8222-222222222222',
    slug: 'camp-b',
    title: 'Weekend Citrus Promo',
    priority: 10,
    isHighImpact: false,
    featuredProductSlugs: ['pine-ginger-zest'],
    coordinatedPlacements: {
      ...DEFAULT_COORDINATED_PLACEMENTS,
      heroOverride: {
        ...DEFAULT_COORDINATED_PLACEMENTS.heroOverride,
        enabled: true,
        headlineLine1: 'Weekend Citrus',
        ctaLabel: 'Shop Citrus',
      },
    },
  };

  const orchOn = resolveCampaignOrchestration({
    campaigns: [lowerPriorityCamp, baseCamp],
    publicitySettings: DEFAULT_PUBLICITY_SETTINGS,
    routePath: '/',
    now,
  });
  assert.equal(orchOn.winningCampaign?.id, baseCamp.id);
  assert.equal(orchOn.heroOverride?.headlineLine1, 'Christmas Harvest Collection');
  assert.equal(orchOn.landingPromo?.badgeText, 'Festive Drop');
  assert.ok(orchOn.featuredProductSlugs.includes('the-royal-box'));
  assert.ok(orchOn.conflicts.length >= 1);

  const orchOff = resolveCampaignOrchestration({
    campaigns: [lowerPriorityCamp, baseCamp],
    publicitySettings: { ...DEFAULT_PUBLICITY_SETTINGS, homepagePublicityEnabled: false },
    routePath: '/',
    now,
  });
  assert.equal(orchOff.winningCampaign, null);
  assert.equal(orchOff.heroOverride, null);

  const overlapReport = detectScheduleOverlapConflicts([lowerPriorityCamp, baseCamp], []);
  assert.equal(overlapReport.length, 1);
  assert.equal(overlapReport[0].winnerCampaignId, baseCamp.id);
  assert.equal(overlapReport[0].supersededCampaignId, lowerPriorityCamp.id);

  // 3. Recurrence calculator advances weekly window cleanly and stops past end cap
  const nextWeek = computeNextRecurrenceWindow({
    scheduledPublishAt: '2026-12-01T08:00:00.000Z',
    expiresAt: '2026-12-02T20:00:00.000Z',
    recurrenceRule: 'weekly',
    recurrenceInterval: 1,
    recurrenceEndAt: '2026-12-31T23:59:59.000Z',
    now: new Date('2026-12-10T12:00:00.000Z'),
  });
  assert.ok(nextWeek);
  assert.ok(Date.parse(nextWeek.nextStartIso) > Date.parse('2026-12-10T00:00:00.000Z'));

  const capped = computeNextRecurrenceWindow({
    scheduledPublishAt: '2026-12-01T08:00:00.000Z',
    expiresAt: '2026-12-02T20:00:00.000Z',
    recurrenceRule: 'weekly',
    recurrenceInterval: 1,
    recurrenceEndAt: '2026-12-05T00:00:00.000Z',
    now: new Date('2026-12-10T12:00:00.000Z'),
  });
  assert.equal(capped, null);

  // 4. Migration 0035, Vercel schedule config, cron bearer auth & workflow schema contracts
  const migration35 = readWorkspace('supabase/migrations/0035_unified_experience_automation.sql');
  for (const tbl of [
    'experience_automation_jobs',
    'experience_automation_runs',
    'experience_automation_alerts',
    'experience_role_assignments',
  ]) {
    assert.ok(migration35.includes(tbl), `Migration 0035 missing table ${tbl}`);
  }
  assert.match(migration35, /previous_snapshot/);
  assert.match(migration35, /coordinated_placements/);

  const vercelJson = readWorkspace('vercel.json');
  assert.match(vercelJson, /experience-automation/);
  assert.match(vercelJson, /Africa\/Accra/);

  const cronSrc = readWorkspace('src/app/api/cron/experience-automation/route.ts');
  assert.match(cronSrc, /CRON_SECRET/);
  assert.match(cronSrc, /timingSafeEqual/);

  const workflowParse = experienceWorkflowTransitionSchema.safeParse({
    entityType: 'campaign',
    entityId: baseCamp.id,
    action: 'mark_reviewed',
    approvalNotes: 'Design & copy verified against Brand Studio palette.',
  });
  assert.equal(workflowParse.success, true);

  // 5. Security & Performance Hardening contracts (0036 RLS + SSR caching + Asset Library + empty-cart guard)
  const migration36 = readWorkspace('supabase/migrations/0036_rls_and_column_hardening.sql');
  assert.match(migration36, /revoke select on table public\.experience_pages from public, anon/i);
  assert.match(migration36, /public\.is_staff\(\)/);

  const serverSrc = readWorkspace('src/lib/experience/server.ts');
  assert.match(serverSrc, /unstable_cache/);
  assert.match(serverSrc, /revalidateTag\('experience-storefront'/);
  assert.match(serverSrc, /triggerThrottledScheduleSync/);

  const assetsRoute = readWorkspace('src/app/admin/experience/assets/page.tsx');
  assert.match(assetsRoute, /initialTab="assets"/);

  const checkoutPage = readWorkspace('src/app/checkout/page.tsx');
  assert.match(checkoutPage, /if \(quoteItems\.length === 0\)/);
});

test('CMS route protection, HTML/XSS sanitization, Studio editors, and connected public routes hold contracts', () => {
  // 1. Protected system, checkout, auth, admin, payment, legal, and API routes cannot be CMS-managed
  for (const blockedPath of [
    '/checkout',
    '/checkout/confirmation/123',
    '/admin',
    '/admin/settings',
    '/login',
    '/auth/callback',
    '/account',
    '/orders',
    '/api/orders',
    '/privacy-policy',
    '/terms-of-service',
    '/robots.txt',
    '/sitemap.xml',
  ]) {
    assert.equal(isProtectedSystemRoutePath(blockedPath), true, `Must block ${blockedPath}`);
    assert.equal(
      experiencePageCreateSchema.safeParse({
        title: 'Blocked Route Test',
        slug: 'blocked-test',
        routePath: blockedPath,
        pageType: 'custom',
      }).success,
      false,
      `Create schema must reject ${blockedPath}`
    );
    assert.equal(
      experiencePagePatchSchema.safeParse({
        routePath: blockedPath,
      }).success,
      false,
      `Patch schema must reject ${blockedPath}`
    );
  }

  for (const allowedPath of ['/', '/about', '/menu', '/order', '/reviews', '/contact', '/collections/holiday-boxes']) {
    assert.equal(isProtectedSystemRoutePath(allowedPath), false, `Must allow ${allowedPath}`);
  }

  // 2. Arbitrary JavaScript / HTML injection is blocked & sanitized cleanly
  assert.equal(containsUnsafeExecutableMarkup('<script>alert(1)</script>'), true);
  assert.equal(containsUnsafeExecutableMarkup({ nested: 'javascript:alert(1)' }), true);
  assert.equal(containsUnsafeExecutableMarkup({ label: 'Shop Now', onClickAttr: 'onerror=alert(1)' }), true);
  assert.equal(
    experienceSectionItemSchema.safeParse({
      sectionKey: 'promo-band',
      sectionType: 'promo_banner',
      title: 'Promo Banner',
      sortOrder: 1,
      isVisible: true,
      content: {
        heading: 'Fresh <script>alert(1)</script>',
      },
    }).success,
    false
  );

  const sanitized = sanitizeSectionContentRecord({
    heading: '<b>Pure</b> Fresh Pineapple',
    ctaHref: 'javascript:alert(1)',
    primaryMediaUrl: 'data:text/html,<script>',
    nested: [{ href: '//evil.com', subtitle: '<i>Zero sugar</i>' }],
  });
  assert.equal(sanitized.heading, 'Pure Fresh Pineapple');
  assert.equal(sanitized.ctaHref, '/menu');
  assert.equal(sanitized.primaryMediaUrl, '/images/hero-bottles.png');

  // 3. Landing Hero Editor & Home renderer enforce secondary CTA, animation presets, and auth/legal compliance
  const heroEditor = readWorkspace('src/components/admin/experience/LandingHeroEditor.tsx');
  assert.match(heroEditor, /Secondary CTA Label/);
  assert.match(heroEditor, /Hero Animation Presets/);
  assert.match(heroEditor, /Auth &amp; Legal Compliance Locked/);
  assert.match(heroEditor, /brandLogoAssetUrl/);

  const homeView = readWorkspace('src/app/view.tsx');
  assert.match(homeView, /secondaryCtaLabel/);
  assert.match(homeView, /s\.sectionType !== 'hero'/);
  assert.doesNotMatch(homeView, /SocialAuthButtons|EmailAuthDialog/);

  // 4. Homepage Studio supports duplicating sections, Product Highlights, Brand Intro, collections & brand values editors
  const sectionEditor = readWorkspace('src/components/admin/experience/SectionListEditor.tsx');
  assert.match(sectionEditor, /duplicateSection/);
  assert.match(sectionEditor, /Duplicate \$\{section\.title\}/);
  assert.match(sectionEditor, /Product Highlights/);
  assert.match(sectionEditor, /Brand Introduction/);
  assert.match(sectionEditor, /Collection Cards/);
  assert.match(sectionEditor, /Commitment Metrics/);

  // 5. Page Manager + Workflow Toolbar + Public route connections + Sitemap + 0037 hardening
  const studio = readWorkspace('src/components/admin/experience/PageStudioWorkspace.tsx');
  assert.match(studio, /Managed Public Pages/);
  assert.match(studio, /CORE_PUBLIC_ROUTE_PRESETS/);
  assert.match(studio, /OpenGraph \/ Social Share Image/);
  assert.match(studio, /isProtectedSystemRoutePath/);

  const toolbar = readWorkspace('src/components/admin/experience/WorkflowToolbar.tsx');
  assert.match(toolbar, /Optional change summary or approval note/);
  assert.match(toolbar, /Rollback Baseline Saved/);

  const renderer = readWorkspace('src/components/experience/CmsPageRenderer.tsx');
  assert.match(renderer, /CmsManagedOverlayBand/);
  assert.match(renderer, /isSectionActiveLive/);
  assert.doesNotMatch(renderer, /dangerouslySetInnerHTML/);

  for (const connectedPage of [
    'src/app/about/page.tsx',
    'src/app/menu/page.tsx',
    'src/app/order/page.tsx',
    'src/app/reviews/page.tsx',
    'src/app/contact/page.tsx',
    'src/app/collections/[slug]/page.tsx',
  ]) {
    const src = readWorkspace(connectedPage);
    assert.match(src, /CmsManagedOverlayBand|CmsPageRenderer/, `${connectedPage} must connect to CMS`);
  }

  const sitemapSrc = readWorkspace('src/app/sitemap.ts');
  assert.match(sitemapSrc, /listPublishedCustomPagesForSitemap/);

  const migration37 = readWorkspace('supabase/migrations/0037_cms_page_manager_hardening.sql');
  assert.match(migration37, /experience_pages_no_protected_routes_check/);
});

test('Central Brand Studio CSS token propagation, asset validation, typography/components, and guidelines hold contracts', () => {
  // 1. Extended CSS variables emit cleanly without losing baseline values
  const vars = buildBrandCssVariables(DEFAULT_BRAND_SETTINGS);
  assert.equal(vars['--bjp-font-secondary-stack']?.includes('cormorant'), true);
  assert.equal(vars['--bjp-modal-surface'], DEFAULT_COMPONENT_GUIDELINES.modalSurface);
  assert.equal(vars['--bjp-radius-badge'], '9999px');
  assert.equal(vars['--bjp-scale-multiplier'], '1');

  // 2. Brand schema blocks CSS injection in letter-spacing & unsafe markup in guidelines
  const badLetterSpacing = experienceBrandPatchSchema.safeParse({
    brandName: 'BRIELLE JUICI PRESS',
    wordmarkPrefix: 'BRIELLE',
    wordmarkSub: 'JUICI PRESS',
    tagline: 'PURE. FRESH. POWERFUL.',
    description: '100% cold-pressed fruit juices bottled in Accra, Ghana.',
    defaultSeoTitle: 'BRIELLE JUICI PRESS',
    defaultSeoDescription: '100% cold-pressed fruit juices bottled in Accra, Ghana.',
    typographyTokens: {
      ...DEFAULT_BRAND_TYPOGRAPHY_TOKENS,
      headingLetterSpacing: '0em; color:red;',
    },
  });
  assert.equal(badLetterSpacing.success, false);

  const badVoiceXss = experienceBrandPatchSchema.safeParse({
    brandName: 'BRIELLE JUICI PRESS',
    wordmarkPrefix: 'BRIELLE',
    wordmarkSub: 'JUICI PRESS',
    tagline: 'PURE. FRESH. POWERFUL.',
    description: '100% cold-pressed fruit juices bottled in Accra, Ghana.',
    defaultSeoTitle: 'BRIELLE JUICI PRESS',
    defaultSeoDescription: '100% cold-pressed fruit juices bottled in Accra, Ghana.',
    brandVoiceGuidelines: {
      tone: '<script>alert(1)</script> Fresh tone',
      pillars: ['Cold pressed'],
      dos: ['Keep fresh'],
      donts: ['Never fake stats'],
      signatureHashtags: ['#Brielle'],
      approvedColors: ['#84cc16'],
    },
  });
  assert.equal(badVoiceXss.success, false);

  // 3. Global stylesheet, root layout, and shadcn primitives inherit Brand Studio tokens cleanly
  const globalsCss = readWorkspace('src/app/globals.css');
  assert.match(globalsCss, /var\(--bjp-font-body-stack/);
  assert.match(globalsCss, /var\(--bjp-font-display-stack/);
  assert.match(globalsCss, /var\(--bjp-focus-ring/);
  assert.match(globalsCss, /var\(--bjp-radius-btn/);

  const rootLayout = readWorkspace('src/app/layout.tsx');
  assert.match(rootLayout, /bg-background text-foreground/);

  assert.match(readWorkspace('src/components/ui/card.tsx'), /--bjp-radius-card/);
  assert.match(readWorkspace('src/components/ui/input.tsx'), /--bjp-radius-input/);
  assert.match(readWorkspace('src/components/ui/dialog.tsx'), /--bjp-modal-surface/);
  assert.match(readWorkspace('src/components/ui/badge.tsx'), /--bjp-radius-badge/);

  // 4. Logo System, Design Tokens, Component Configurator, Guidelines & Upload Guardrails
  const logoTab = readWorkspace('src/components/admin/experience/BrandLogoSystemTab.tsx');
  for (const label of ['Primary', 'Secondary', 'Wordmark', 'Symbol', 'Monochrome', 'Promotional', 'Restore Default Logos']) {
    assert.ok(logoTab.includes(label), `BrandLogoSystemTab missing "${label}"`);
  }

  const tokensTab = readWorkspace('src/components/admin/experience/BrandDesignTokensTab.tsx');
  for (const label of [
    'Body Font Weight',
    'Button Typography Weight',
    'Body Letter Spacing',
    'Button Letter Spacing',
    'Heading Line Height',
    'Custom Licensed Font Name',
  ]) {
    assert.ok(tokensTab.includes(label), `BrandDesignTokensTab missing "${label}"`);
  }

  const compTab = readWorkspace('src/components/admin/experience/BrandComponentsAndIconsTab.tsx');
  for (const label of [
    'Input Corner Geometry',
    'Badge Presentation',
    'Navigation Surface',
    'Promotional Banner Style',
    'Footer Layout',
    'Modal Surface Colour',
    'Restore Default System',
  ]) {
    assert.ok(compTab.includes(label), `BrandComponentsAndIconsTab missing "${label}"`);
  }

  const brandWorkspace = readWorkspace('src/components/admin/experience/BrandStudioWorkspace.tsx');
  assert.match(brandWorkspace, /Brand Guidelines/);
  assert.match(brandWorkspace, /Restore Brand Defaults/);
  assert.match(brandWorkspace, /voiceDosText/);
  assert.match(brandWorkspace, /Logo Usage Rules/);
  assert.match(brandWorkspace, /Colour Usage Rules/);
  assert.match(brandWorkspace, /Typography Rules/);

  const picker = readWorkspace('src/components/admin/experience/MediaAssetPickerDialog.tsx');
  assert.match(picker, /MAX_UPLOAD_BYTES/);
  assert.match(picker, /ALLOWED_UPLOAD_MIME_TYPES/);
});

test('Theme Manager covers full seasonal/holiday/event starter matrix and complete studio controls', () => {
  const starterIds = EVENT_THEME_STARTERS.map((s) => s.id);
  for (const requiredId of [
    'new-years-glow',
    'ghana-independence-edition',
    'farmers-day-heritage',
    'christmas-royal-festive',
    'valentines-velvet-rose',
    'easter-botanical-bloom',
    'mothers-day-garden',
    'fathers-day-craft',
    'black-friday-drop',
    'cyber-monday-flash',
    'product-launch-premiere',
    'brielle-anniversary-edition',
  ]) {
    assert.ok(starterIds.includes(requiredId), `Missing starter theme "${requiredId}"`);
  }

  const themeWorkspace = readWorkspace('src/components/admin/experience/ThemeStudioWorkspace.tsx');
  assert.match(themeWorkspace, /Body Typography/);
  assert.match(themeWorkspace, /CTA Label Override/);
  assert.match(themeWorkspace, /Hero Video Poster Fallback/);
  assert.match(themeWorkspace, /Illustration Accent Motif/);
  assert.match(themeWorkspace, /Decorative Effect Intensity/);
  assert.match(themeWorkspace, /4\. Motion Preset &amp; Accessibility Guardrails/);
  assert.match(themeWorkspace, /Respect Device Reduced-Motion Preference/);
  assert.match(themeWorkspace, /Restore Default BRIELLE Brand Theme/);
});

test('Template Library supports all categories, archiving, custom section builder, and studio integrations', () => {
  const newTpl = experienceTemplateCreateSchema.safeParse({
    slug: 'easter-featured-collections',
    name: 'Easter Featured Collection Showcase',
    category: 'featured_collections',
    description: 'Curated cold-pressed holiday lineup.',
    recommendedThemeSlug: 'easter',
    sectionsBlueprint: [
      { sectionKey: 'hero', sectionType: 'hero', title: 'Collection Hero', isVisible: true },
      { sectionKey: 'grid', sectionType: 'product_collections', title: 'Bundle Grid', isVisible: true },
    ],
  });
  assert.equal(newTpl.success, true);

  const annTpl = experienceTemplatePatchSchema.safeParse({
    category: 'announcements',
    isArchived: true,
  });
  assert.equal(annTpl.success, true);

  const tplSection = readWorkspace('src/components/admin/experience/TemplateLibrarySection.tsx');
  assert.match(tplSection, /Create Custom Template/);
  assert.match(tplSection, /Apply in Landing Page Studio/);
  assert.match(tplSection, /Apply in Homepage Studio/);
  assert.match(tplSection, /Featured Collections/);
  assert.match(tplSection, /Announcements/);
  assert.match(tplSection, /Save Template Changes/);

  const tplView = readWorkspace('src/app/admin/experience/templates/view.tsx');
  assert.match(tplView, /BrandTemplatesAndAssetsTab/);

  const pageStudio = readWorkspace('src/components/admin/experience/PageStudioWorkspace.tsx');
  assert.match(pageStudio, /Apply Template Blueprint/);
  assert.match(pageStudio, /templateId/);
  assert.match(pageStudio, /\/admin\/experience\/themes/);
  assert.match(pageStudio, /\/admin\/experience\/templates/);
  assert.match(pageStudio, /\/admin\/experience\/assets/);
});

test('Asset Library validates PDF/media magic bytes, duplicate detection, file version restore, and usage locks', () => {
  assert.equal(ALLOWED_MEDIA_MIME_EXTENSIONS['application/pdf'], 'pdf');

  // Authentic %PDF- signature passes; EXE/MZ spoof fails
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  assert.equal(detectUploadedMediaMime(pdfBytes), 'application/pdf');
  const mzSpoof = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
  assert.equal(detectUploadedMediaMime(mzSpoof), null);

  // PNG and WebP signatures still verify accurately
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  assert.equal(detectUploadedMediaMime(pngBytes), 'image/png');

  const docPatch = experienceMediaPatchSchema.safeParse({
    category: 'document',
    restoreVersionNumber: 2,
    tags: ['brand-guidelines', 'pdf'],
  });
  assert.equal(docPatch.success, true);

  const mediaRoute = readWorkspace('src/app/api/admin/experience/media/route.ts');
  assert.match(mediaRoute, /DUPLICATE_ASSET/);
  assert.match(mediaRoute, /findDuplicateMediaAsset/);
  assert.match(mediaRoute, /includeArchived/);

  const expServer = readWorkspace('src/lib/experience/server.ts');
  assert.match(expServer, /versionHistory/);
  assert.match(expServer, /restoreVersionNumber/);
  assert.match(expServer, /ASSET_IN_USE/);

  const assetSection = readWorkspace('src/components/admin/experience/AssetLibrarySection.tsx');
  assert.match(assetSection, /Brand Documents \(PDF\)/);
  assert.match(assetSection, /Duplicate content detected/);
  assert.match(assetSection, /File Version History/);
  assert.match(assetSection, /Show Archived Assets/);

  const migration0038 = readWorkspace('supabase/migrations/0038_brand_management_extensions.sql');
  assert.match(migration0038, /'document'/);
  assert.match(migration0038, /'featured_collections'/);
  assert.match(migration0038, /'announcements'/);
  assert.match(migration0038, /'application\/pdf'/);
  assert.match(migration0038, /is_archived boolean not null default false/);
});

test('Motion & Media Management supports draft/publish/rollback workflow, responsive media replacement, and full storefront motion wiring', () => {
  const draftPatch = experienceMotionEnginePatchSchema.safeParse({
    action: 'save_draft',
    presetId: 'organic-vitality',
    speed: 'slow',
    intensity: 'subtle',
    mediaBindings: {
      heroDesktopVideoUrl: '/videos/hero-loop.mp4',
      showcaseWebmVideoUrl: '/videos/press.webm',
      heroPosterUrl: '/images/hero-bottles.png',
    },
  });
  assert.equal(draftPatch.success, true);

  const rollbackPatch = experienceMotionEnginePatchSchema.safeParse({
    action: 'rollback',
    targetVersionNumber: 3,
  });
  assert.equal(rollbackPatch.success, true);

  const invalidAction = experienceMotionEnginePatchSchema.safeParse({
    action: 'force_override',
  });
  assert.equal(invalidAction.success, false);

  // Server strips unpublished draft settings on public storefront and gates ?motionPreview=draft strictly to verified admin
  const serverSrc = readWorkspace('src/lib/experience/server.ts');
  assert.match(serverSrc, /draftSettings: null/);
  assert.match(serverSrc, /action === 'save_draft'/);
  assert.match(serverSrc, /action === 'rollback'/);

  const homePage = readWorkspace('src/app/page.tsx');
  assert.match(homePage, /motionPreview === 'draft'/);
  assert.match(homePage, /verifyAdminSession/);
  assert.match(homePage, /hasPermission\(verification\.context\.roles, 'experience\.read'\)/);

  const homeView = readWorkspace('src/app/view.tsx');
  assert.match(homeView, /isMotionDraftPreview/);
  assert.match(homeView, /Admin Motion Draft Preview/);

  // Every storefront ReactBits / GSAP / Marquee primitive connects to global MotionEngineContext
  for (const rel of [
    'src/components/motion/SplitText.tsx',
    'src/components/motion/BlurText.tsx',
    'src/components/motion/GsapStagger.tsx',
    'src/components/motion/SpotlightCard.tsx',
    'src/components/motion/BorderBeam.tsx',
    'src/components/motion/ShinyText.tsx',
    'src/components/motion/Marquee.tsx',
  ]) {
    assert.match(readWorkspace(rel), /useMotionEngine/, `${rel} must connect to MotionEngineContext`);
  }

  // Motion Settings Studio & Media Library UI expose full admin workflows without Three.js inside admin
  const motionStudio = readWorkspace('src/components/admin/experience/MotionSettingsStudio.tsx');
  assert.match(motionStudio, /Save Draft/);
  assert.match(motionStudio, /Preview Storefront/);
  assert.match(motionStudio, /Publish Live/);
  assert.match(motionStudio, /Discard Draft/);
  assert.match(motionStudio, /Restore Default Settings/);
  assert.match(motionStudio, /Motion Version History &amp; Rollback/);
  assert.match(motionStudio, /showcaseWebmVideoUrl/);

  const mediaView = readWorkspace('src/app/admin/experience/media/view.tsx');
  assert.match(mediaView, /Responsive Preview/);
  assert.match(mediaView, /Desktop \(16:9\)/);
  assert.match(mediaView, /Mobile \(9:16\)/);
  assert.match(mediaView, /replaceAssetId/);
  assert.match(mediaView, /Use as Hero Video/);
  assert.match(mediaView, /Save Responsive Configuration/);
});

test('Advertisement, AI Assistant, External Paid Ads Guardrails, Social Notifications, and Publishing Calendar contracts hold', () => {
  // 1. AI Assistant supports all 8+ grounded prompt capabilities including product_descriptions and content_calendar
  const prodDescAi = experienceAiAssistantSchema.safeParse({
    task: 'product_descriptions',
    objective: 'product_launch',
  });
  assert.equal(prodDescAi.success, true);

  const calAi = experienceAiAssistantSchema.safeParse({
    task: 'content_calendar',
    objective: 'festive_gifting',
  });
  assert.equal(calAi.success, true);

  // 2. External paid ads authorization guards launch, increase_budget, pause_paid, modify_paid cleanly
  const incBudget = experienceExternalLaunchSchema.safeParse({
    campaignId: '123e4567-e89b-42d3-a456-426614174000',
    platform: 'meta_ads',
    action: 'increase_budget',
    dailyBudget: 120,
    confirmPaidLaunch: true,
  });
  assert.equal(incBudget.success, true);

  const pausePaid = experienceExternalLaunchSchema.safeParse({
    campaignId: '123e4567-e89b-42d3-a456-426614174000',
    platform: 'google_ads',
    action: 'pause_paid',
    dailyBudget: 0,
    confirmPaidLaunch: true,
  });
  assert.equal(pausePaid.success, true);

  const invalidZeroIncrease = experienceExternalLaunchSchema.safeParse({
    campaignId: '123e4567-e89b-42d3-a456-426614174000',
    platform: 'tiktok_ads',
    action: 'increase_budget',
    dailyBudget: 0,
    confirmPaidLaunch: true,
  });
  assert.equal(invalidZeroIncrease.success, false);

  // 3. UI & server modules expose complete workflows without fabricating external delivery
  const adWorkspace = readWorkspace('src/components/admin/experience/AdvertisementManagerWorkspace.tsx');
  assert.match(adWorkspace, /Promotion Format \/ Kind/);
  assert.match(adWorkspace, /Website Placement Slot/);
  assert.match(adWorkspace, /Featured Products Highlighted on Homepage/);
  assert.match(adWorkspace, /Authorize External Paid Ad Action/);
  assert.match(adWorkspace, /Increase Daily Spend Budget/);
  assert.match(adWorkspace, /Pause Paid Platform Campaign/);

  const aiPanel = readWorkspace('src/components/admin/experience/AiCampaignAssistantPanel.tsx');
  assert.match(aiPanel, /Product Descriptions/);
  assert.match(aiPanel, /Content Calendar Plan/);

  const socialWorkspace = readWorkspace('src/components/admin/experience/SocialMediaCenterWorkspace.tsx');
  assert.match(socialWorkspace, /Failed Publishing Notifications/);

  const calendarView = readWorkspace('src/app/admin/experience/calendar/view.tsx');
  assert.match(calendarView, /Homepage Publicity Master Switch/);
  assert.match(calendarView, /Server-Side Cron Automation/);
  assert.match(calendarView, /Month Grid/);
  assert.match(calendarView, /History/);
  assert.match(calendarView, /Scheduled Media/);
  assert.match(calendarView, /Announcements & Banners/);
  assert.match(calendarView, /Reschedule/);
  assert.match(calendarView, /Run Server Sync Now/);

  const overviewApi = readWorkspace('src/app/api/admin/experience/overview/route.ts');
  assert.match(overviewApi, /publicitySettings/);
  assert.match(overviewApi, /scheduledMedia/);
});
