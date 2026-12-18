import { expect, test, type Page } from '@playwright/test';

const BREAKPOINTS = [
  { name: '320px', width: 320, height: 568 },
  { name: '360px', width: 360, height: 640 },
  { name: '375px', width: 375, height: 667 },
  { name: '390px', width: 390, height: 844 },
  { name: '430px', width: 430, height: 932 },
  { name: '768px', width: 768, height: 1024 },
  { name: '1024px', width: 1024, height: 768 },
  { name: '1280px', width: 1280, height: 800 },
  { name: '1440px', width: 1440, height: 900 },
] as const;

const sampleProducts = [
  {
    id: '123e4567-e89b-42d3-a456-426614174101',
    name: 'Pineapple Ginger Boost',
    slug: 'pineapple-ginger-boost',
    subtitle: 'Cold-pressed 250ml immunity blend',
    description: 'Pure pineapple pressed with fresh Ghanaian ginger.',
    category: 'Immunity',
    price: 80,
    stock: 6,
    status: 'In Stock',
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Ginger'],
    nutrition: { calories: 120, carbs: 28, protein: 1, fat: 0 },
    image: '/products/pineapple-glow.png',
    rating: 4.9,
    reviews: 12,
  },
  {
    id: '123e4567-e89b-42d3-a456-426614174102',
    name: 'Detox Green Blend',
    slug: 'detox-green-blend',
    subtitle: 'Alkalizing cucumber and kale',
    description: 'Crisp cucumber, kale, green apple and lemon.',
    category: 'Detox',
    price: 75,
    stock: 5,
    status: 'In Stock',
    isBestSeller: false,
    isActive: true,
    ingredients: ['Cucumber', 'Kale', 'Apple'],
    nutrition: { calories: 95, carbs: 21, protein: 2, fat: 0 },
    image: '/products/green-detox.png',
    rating: 4.8,
    reviews: 9,
  },
];

async function setupApiMocks(page: Page) {
  await page.route('**/api/products*', async (route) => {
    const reqUrl = new URL(route.request().url());
    if (reqUrl.pathname === '/api/products') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ products: sampleProducts }),
      });
      return;
    }
    await route.continue();
  });

  await page.route('**/api/marketing/hero-banners', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ banners: [], source: 'fallback' }),
    });
  });

  await page.route('**/api/payments/channels', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        mode: 'test',
        card: true,
        mobileMoney: true,
        providers: ['mtn', 'vod', 'atl'],
      }),
    });
  });
}

async function waitForHydration(page: Page) {
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();
}

async function assertZeroHorizontalOverflow(page: Page, width: number) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(width + 1);
  expect(overflow.innerWidth).toBe(width);
}

async function assertHeaderWithinViewport(page: Page, width: number) {
  const clipped = await page.evaluate((vw) => {
    const els = Array.from(document.querySelectorAll('header a, header button'));
    const bad: string[] = [];
    for (const el of els) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.right > vw + 1 || rect.left < -1) {
        bad.push(`${el.textContent?.trim() || el.getAttribute('aria-label') || 'btn'} (left=${rect.left.toFixed(1)}, right=${rect.right.toFixed(1)})`);
      }
    }
    return bad;
  }, width);
  expect(clipped).toEqual([]);
}

for (const bp of BREAKPOINTS) {
  test(`customer storefront & nav stay within viewport without overflow at ${bp.name}`, async ({ page }) => {
    await setupApiMocks(page);
    await page.setViewportSize({ width: bp.width, height: bp.height });

    for (const route of ['/', '/menu', '/orders', '/checkout', '/account']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await waitForHydration(page);
      await assertZeroHorizontalOverflow(page, bp.width);
      await assertHeaderWithinViewport(page, bp.width);

      const mobileNav = page.getByRole('navigation', { name: 'Customer mobile navigation' });
      const expectsMobileNav = bp.width < 768 && route !== '/checkout';
      if (expectsMobileNav) {
        await expect(mobileNav).toBeVisible();
        await expect(mobileNav.getByRole('link', { name: 'Home' })).toBeVisible();
        await expect(mobileNav.getByRole('link', { name: 'Shop' })).toBeVisible();
        await expect(mobileNav.getByRole('link', { name: 'Orders' })).toBeVisible();
        await expect(mobileNav.getByRole('link', { name: 'Account' })).toBeVisible();

        const navBox = await mobileNav.boundingBox();
        expect(navBox).not.toBeNull();
        expect(navBox!.y + navBox!.height).toBeLessThanOrEqual(bp.height + 1);

        const launcher = page.getByRole('button', { name: 'Open BRIELLE juice concierge' });
        if ((await launcher.count()) > 0 && (await launcher.isVisible())) {
          const launcherBox = await launcher.boundingBox();
          expect(launcherBox).not.toBeNull();
          expect(launcherBox!.y + launcherBox!.height).toBeLessThanOrEqual(navBox!.y + 1);
        }
      } else {
        await expect(mobileNav).toBeHidden();
      }
    }
  });

  test(`admin login renders cleanly with zero overflow at ${bp.name}`, async ({ page }) => {
    await setupApiMocks(page);
    await page.setViewportSize({ width: bp.width, height: bp.height });
    await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: /continue|sign in/i }).first()).toBeVisible();
    await assertZeroHorizontalOverflow(page, bp.width);
  });
}

test('secondary customer routes have zero horizontal overflow across mobile, tablet, and desktop', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await setupApiMocks(page);
  for (const vp of [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(vp);
    for (const route of ['/catalog/pineapple-ginger-boost', '/about', '/reviews', '/contact', '/order']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await waitForHydration(page);
      await assertZeroHorizontalOverflow(page, vp.width);
      await assertHeaderWithinViewport(page, vp.width);
    }

    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /customer sign in/i })).toBeVisible();
    await assertZeroHorizontalOverflow(page, vp.width);
  }
});

test('mobile drawer, search palette, and CartSheet checkout CTA fit cleanly on 320x568 viewport', async ({
  page,
}) => {
  await setupApiMocks(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/menu', { waitUntil: 'domcontentloaded' });
  await waitForHydration(page);

  // Add item to cart and verify CartSheet checkout CTA is not clipped off bottom on 568px height
  await page.getByRole('button', { name: /add to cart/i }).first().click();
  await page.getByRole('button', { name: /shopping cart/i }).click();
  const checkoutLink = page.getByRole('link', { name: /proceed to checkout/i });
  await expect(checkoutLink).toBeVisible();
  const ctaBox = await checkoutLink.boundingBox();
  expect(ctaBox).not.toBeNull();
  expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(569);
  await assertZeroHorizontalOverflow(page, 320);

  // Close cart and verify search overlay fits cleanly
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const searchDialog = page.getByRole('dialog', { name: 'Search fresh cold-pressed juices' });
  await expect(searchDialog).toBeVisible();
  const dialogBox = await searchDialog.boundingBox();
  expect(dialogBox).not.toBeNull();
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(321);
  await page.keyboard.press('Escape');

  // Verify mobile menu drawer fits cleanly
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await expect(
    page.getByRole('navigation', { name: 'Mobile drawer navigation' }).getByRole('link', { name: 'Wholesale & Bulk' })
  ).toBeVisible();
  await assertZeroHorizontalOverflow(page, 320);
  await page.keyboard.press('Escape');
});
