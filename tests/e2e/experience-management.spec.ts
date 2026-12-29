import { expect, test } from '@playwright/test';

const EXPERIENCE_ADMIN_ROUTES = [
  '/admin/experience',
  '/admin/experience/landing',
  '/admin/experience/homepage',
  '/admin/experience/pages',
  '/admin/experience/campaigns',
  '/admin/experience/media',
  '/admin/experience/themes',
  '/admin/experience/ads',
  '/admin/experience/social',
  '/admin/experience/brand',
  '/admin/experience/templates',
  '/admin/experience/assets',
  '/admin/experience/calendar',
];

const EXPERIENCE_ADMIN_APIS = [
  '/api/admin/experience/overview',
  '/api/admin/experience/pages',
  '/api/admin/experience/themes',
  '/api/admin/experience/campaigns',
  '/api/admin/experience/media',
  '/api/admin/experience/motion',
  '/api/admin/experience/ads',
  '/api/admin/experience/integrations',
  '/api/admin/experience/social',
  '/api/admin/experience/social/accounts',
  '/api/admin/experience/brand',
  '/api/admin/experience/templates',
];

test.describe('Experience Management Center & Storefront Dynamic Binding', () => {
  test('all 12 Experience Management admin routes reject unauthenticated visitors cleanly', async ({
    page,
  }) => {
    for (const route of EXPERIENCE_ADMIN_ROUTES) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/\/admin\/login/);
    }
  });

  test('all Experience Management admin APIs fail closed (401/403/503) without owner session', async ({
    request,
  }) => {
    for (const apiPath of EXPERIENCE_ADMIN_APIS) {
      const response = await request.get(apiPath);
      expect([401, 403, 503]).toContain(response.status());
    }

    const wfRes = await request.post('/api/admin/experience/workflow', {
      data: {
        entityType: 'brand',
        entityId: 'global-brand',
        action: 'publish',
      },
    });
    expect([401, 403, 503]).toContain(wfRes.status());

    const motionRes = await request.patch('/api/admin/experience/motion', {
      data: {
        presetId: 'noir-editorial',
      },
    });
    expect([401, 403, 503]).toContain(motionRes.status());

    const aiRes = await request.post('/api/admin/experience/ads/ai', {
      data: {
        task: 'campaign_ideas',
        objective: 'sales_conversion',
      },
    });
    expect([401, 403, 503]).toContain(aiRes.status());

    const launchRes = await request.post('/api/admin/experience/ads/launch', {
      data: {
        campaignId: '123e4567-e89b-42d3-a456-426614174101',
        platform: 'meta_ads',
        dailyBudget: 100,
        confirmPaidLaunch: true,
      },
    });
    expect([401, 403, 503]).toContain(launchRes.status());

    const socialAiRes = await request.post('/api/admin/experience/social/ai', {
      data: {
        task: 'caption_generation',
        targetPlatforms: ['instagram'],
      },
    });
    expect([401, 403, 503]).toContain(socialAiRes.status());

    const socialAccountRes = await request.patch('/api/admin/experience/social/accounts/instagram', {
      data: { handle: '@fake' },
    });
    expect([401, 403, 503]).toContain(socialAccountRes.status());
  });

  test('public /api/experience serves published landing experience without private draft/admin fields', async ({
    request,
  }) => {
    const response = await request.get('/api/experience?route=/');
    expect(response.status()).toBe(200);
    const body = (await response.json()) as {
      experience?: {
        source?: string;
        motionSettings?: { presetId?: string; effects?: Record<string, boolean> };
        publicitySettings?: { homepagePublicityEnabled?: boolean };
        brand?: { tagline?: string; brandName?: string; draftPayload?: unknown };
        theme?: {
        status?: string;
        isActive?: boolean;
        themeCategory?: string;
        seasonalConfig?: { decorativeEffect?: string };
      };
      themeResolution?: {
        winningTier?: string;
        themeSlug?: string;
      };
        page?: {
          routePath?: string;
          status?: string;
          sections?: Array<{ sectionKey: string; sectionType: string }>;
        };
      };
    };

    expect(body.experience).toBeTruthy();
    expect(body.experience?.page?.routePath).toBe('/');
    expect(body.experience?.page?.status).toBe('published');
    expect(body.experience?.page?.sections?.length).toBeGreaterThanOrEqual(4);
    expect(body.experience?.motionSettings?.presetId).toBeTruthy();
    expect(typeof body.experience?.motionSettings?.effects?.ambient3dHero).toBe('boolean');
    expect(typeof body.experience?.publicitySettings?.homepagePublicityEnabled).toBe('boolean');
    expect(body.experience?.brand?.brandName).toContain('BRIELLE');
    expect(body.experience?.brand?.tagline).toBeTruthy();
    expect(body.experience?.brand?.draftPayload).toBeNull();
    expect(body.experience?.theme?.seasonalConfig).toBeTruthy();
  });

  test('unpublished or unknown custom collection route fails closed with 404', async ({
    request,
  }) => {
    const response = await request.get('/collections/nonexistent-unpublished-campaign');
    expect(response.status()).toBe(404);
  });

  test('storefront renders dynamically from published experience without runtime errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(page.getByText('PURE. FRESH. POWERFUL.')).toBeVisible();
    await expect(page.getByRole('link', { name: /GET STARTED/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Continue with Email/i })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });

  test('dynamic webmanifest serves Brand Studio iconography & palette and templates API guards unauthenticated mutations', async ({
    request,
  }) => {
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifestJson = (await manifestRes.json()) as {
      name?: string;
      short_name?: string;
      background_color?: string;
      icons?: Array<{ src?: string; sizes?: string }>;
    };
    expect(manifestJson.name).toContain('BRIELLE');
    expect(Array.isArray(manifestJson.icons)).toBe(true);
    expect((manifestJson.icons?.length ?? 0)).toBeGreaterThanOrEqual(2);

    const tplDelRes = await request.delete(
      '/api/admin/experience/templates/00000000-0000-0000-0000-000000000000'
    );
    expect([401, 403, 503]).toContain(tplDelRes.status());

    // Unified automation, governance roles, and cron endpoints fail closed without auth/CRON_SECRET
    const autoGetRes = await request.get('/api/admin/experience/automation');
    expect([401, 403, 503]).toContain(autoGetRes.status());

    const autoPostRes = await request.post('/api/admin/experience/automation', {
      data: { action: 'run_now' },
    });
    expect([401, 403, 503]).toContain(autoPostRes.status());

    const rolesGetRes = await request.get('/api/admin/experience/roles');
    expect([401, 403, 503]).toContain(rolesGetRes.status());

    const cronPostRes = await request.post('/api/cron/experience-automation');
    expect([401, 503]).toContain(cronPostRes.status());

    const cronGetRes = await request.get('/api/cron/experience-automation');
    expect([401, 503]).toContain(cronGetRes.status());
  });
});
