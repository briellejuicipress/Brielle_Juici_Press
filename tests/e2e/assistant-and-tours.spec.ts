import { expect, test, type Page } from '@playwright/test';

const demoProducts = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    name: 'Watermelon Bliss',
    slug: 'watermelon-bliss',
    subtitle: 'Fresh watermelon & mint',
    description: '100% pure cold-pressed Ghanaian watermelon pressed fresh daily.',
    category: 'Classic',
    price: 35,
    stock: 22,
    status: 'In Stock',
    isBestSeller: true,
    isActive: true,
    ingredients: ['Watermelon', 'Mint'],
    nutrition: { calories: 48, carbs: 12, protein: 1, fat: 0 },
    image: '/products/watermelon-bliss.png',
    rating: 4.9,
    reviews: 84,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    name: 'Pineapple Glow',
    slug: 'pineapple-glow',
    subtitle: 'Pineapple & ginger immunity press',
    description: 'Cold-pressed Aburi Sugarloaf pineapple infused with fiery ginger root.',
    category: 'Tropical',
    price: 40,
    stock: 14,
    status: 'In Stock',
    isBestSeller: false,
    isActive: true,
    ingredients: ['Pineapple', 'Ginger', 'Lemon'],
    nutrition: { calories: 62, carbs: 16, protein: 1, fat: 0 },
    image: '/products/pineapple-glow.png',
    rating: 4.8,
    reviews: 52,
  },
];

async function mockPublicStore(page: Page) {
  await page.route('**/api/products*', async (route) => {
    const url = new URL(route.request().url());
    const slug = url.searchParams.get('slug');
    if (slug) {
      const match = demoProducts.find((p) => p.slug === slug);
      await route.fulfill({
        status: match ? 200 : 404,
        contentType: 'application/json',
        body: JSON.stringify(match ? { product: match } : { error: 'Not found' }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ products: demoProducts }),
    });
  });

  await page.route('**/api/pricing/quote*', async (route) => {
    const body = route.request().postDataJSON() as { items?: Array<{ quantity?: number }> } | null;
    const totalQty = (body?.items ?? []).reduce((sum, item) => sum + Number(item.quantity ?? 1), 0);
    const subtotal = totalQty * 35;
    const deliveryFee = subtotal > 150 || subtotal === 0 ? 0 : 10;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        rawSubtotal: subtotal,
        discount: 0,
        subtotal,
        deliveryFee,
        total: subtotal + deliveryFee,
        couponCode: null,
      }),
    });
  });
}

test('/api/assistant fails closed on unauthenticated admin requests and protects customer order records', async ({
  request,
}) => {
  // Missing-origin POST must be rejected by CSRF origin guard
  const missingOriginRes = await request.post('/api/assistant', {
    data: {
      prompt: 'What is the delivery fee in Accra?',
      mode: 'customer',
      pathname: '/',
    },
  });
  expect(missingOriginRes.status()).toBe(403);

  const sameOriginHeaders = {
    origin: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3100',
  };

  const adminRes = await request.post('/api/assistant', {
    headers: sameOriginHeaders,
    data: {
      prompt: 'Summarize revenue and pending orders',
      mode: 'admin',
      pathname: '/admin/dashboard',
    },
  });
  expect([401, 403, 503]).toContain(adminRes.status());

  const orderInquiryRes = await request.post('/api/assistant', {
    headers: sameOriginHeaders,
    data: {
      prompt: 'What is the status of my latest order?',
      mode: 'customer',
      pathname: '/orders',
    },
  });
  expect(orderInquiryRes.status()).toBe(200);
  const body = (await orderInquiryRes.json()) as {
    authenticated: boolean;
    reply: string;
    links: Array<{ label: string; href: string }>;
  };
  expect(body.authenticated).toBe(false);
  expect(body.reply).toMatch(/Sign in/i);
  expect(body.links.some((l) => l.href.startsWith('/account'))).toBe(true);
});

test('Driver.js supports contextual tours across storefront, menu, product, cart, checkout, and persists skip/completion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockPublicStore(page);

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();

  // Start customer navigation tour & advance then click Skip
  await page.getByRole('button', { name: 'Start guided tour' }).click();
  const popover = page.locator('.driver-popover');
  await expect(popover).toBeVisible();
  await expect(popover).toContainText(/Instant Flavour Search/i);
  await popover.locator('.driver-popover-next-btn').click();
  await popover.getByRole('button', { name: 'Skip guided tour' }).click();
  await expect(popover).toHaveCount(0);

  const navTourState = await page.evaluate(() =>
    window.localStorage.getItem('bjp:tour:v2:customer-navigation:status')
  );
  expect(navTourState).toBe('skipped');

  // Verify returning user isn't auto-interrupted on reload
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.driver-popover')).toHaveCount(0);

  // Product discovery tour on /menu + cart tour inside CartSheet
  await page.goto('/menu', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();
  await page.getByRole('button', { name: 'Start guided tour' }).click();
  await expect(page.locator('.driver-popover')).toContainText(/Flavour Filters/i);
  await page.locator('.driver-popover-close-btn').click();

  await page.getByRole('button', { name: 'Add to Cart' }).first().click();
  await page.getByRole('button', { name: /shopping cart, 1 items/i }).click();
  const cartDialog = page.getByRole('dialog');
  await expect(cartDialog.getByText('Your Cart')).toBeVisible();
  await cartDialog.getByRole('button', { name: 'Start guided tour' }).click();
  await expect(page.locator('.driver-popover')).toContainText(/Adjust Bottle Quantities/i);
  await page.locator('.driver-popover-close-btn').click();

  // Navigate to Checkout and verify Checkout Help & Checkout tour
  await cartDialog.getByRole('link', { name: /proceed to checkout/i }).click();
  await expect(page).toHaveURL(/\/checkout/);
  await page.getByRole('button', { name: 'Checkout Help' }).click();
  const assistantDialog = page.getByRole('dialog');
  await expect(assistantDialog.getByText('Brielle Press Concierge')).toBeVisible();
  await assistantDialog.getByRole('button', { name: 'How does checkout & payment work?' }).click();
  await expect(assistantDialog.getByText(/Step 1 — Delivery Details/i)).toBeVisible();
  await assistantDialog.getByRole('button', { name: 'Close concierge' }).click();

  await page.getByRole('button', { name: 'Start guided tour' }).click();
  await expect(page.locator('.driver-popover')).toContainText(/3-Step Checkout Flow/i);
  await page.locator('.driver-popover-close-btn').click();
});

test('mobile viewport runs guided tours cleanly via header trigger and drawer without overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockPublicStore(page);

  await page.goto('/catalog/watermelon-bliss', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();

  await page.getByRole('button', { name: 'Start guided tour' }).click();
  const popover = page.locator('.driver-popover');
  await expect(popover).toBeVisible();
  await popover.getByRole('button', { name: 'Skip guided tour' }).click();
  await expect(popover).toHaveCount(0);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  expect(overflow).toBe(false);
});
