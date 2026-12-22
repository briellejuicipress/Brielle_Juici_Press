import { expect, test, type Page } from '@playwright/test';

const testProduct = {
  id: '123e4567-e89b-42d3-a456-426614174501',
  name: 'Pineapple Glow Cold-Press',
  slug: 'pineapple-glow-cold-press',
  subtitle: 'Cold-pressed 250ml immunity blend',
  description: 'Pure Ghanaian pineapple pressed fresh.',
  category: 'Classic',
  price: 45,
  stock: 8,
  status: 'In Stock',
  isBestSeller: true,
  isActive: true,
  ingredients: ['Pineapple', 'Lemon'],
  nutrition: { calories: 110, carbs: 25, protein: 1, fat: 0 },
  image: '/products/pineapple-glow.png',
  rating: 4.9,
  reviews: 18,
};

async function mockProducts(page: Page) {
  await page.route('**/api/products*', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/products') {
      const slug = url.searchParams.get('slug');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(slug ? { product: testProduct } : { products: [testProduct] }),
      });
      return;
    }
    await route.continue();
  });

  await page.route('**/api/pricing/quote*', async (route) => {
    const payload = route.request().postDataJSON() as { items?: Array<{ quantity?: number }> } | null;
    const totalQty = (payload?.items ?? []).reduce((sum, item) => sum + Math.max(1, Number(item.quantity ?? 1)), 0);
    const subtotal = totalQty * testProduct.price;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        rawSubtotal: subtotal,
        discount: 0,
        subtotal,
        deliveryFee: 0,
        total: subtotal,
        couponCode: null,
      }),
    });
  });
}

test('desktop CTA interactions preserve keyboard accessibility, tactile touch geometry, and checkout flow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockProducts(page);

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();

  const cartTrigger = page.getByRole('button', { name: /shopping cart, 0 items/i });
  const cartBox = await cartTrigger.boundingBox();
  expect(cartBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(cartBox?.width ?? 0).toBeGreaterThanOrEqual(44);

  const heroCta = page.getByRole('link', { name: /order now/i }).first();
  const heroBox = await heroCta.boundingBox();
  expect(heroBox?.height ?? 0).toBeGreaterThanOrEqual(44);

  await heroCta.focus();
  await expect(heroCta).toBeFocused();
  await heroCta.press('Enter');
  await expect(page).toHaveURL(/\/menu/, { timeout: 30_000 });

  await expect(page.locator('h3', { hasText: testProduct.name })).toBeVisible();
  const addButton = page.getByRole('button', { name: 'Add to Cart' }).first();
  await addButton.focus();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('button', { name: /shopping cart, 1 items/i })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: testProduct.name })).toBeVisible();

  await page.getByRole('button', { name: /shopping cart, 1 items/i }).click();
  const checkoutLink = page.getByRole('dialog').getByRole('link', { name: /proceed to checkout/i });
  const checkoutBox = await checkoutLink.boundingBox();
  expect(checkoutBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  await checkoutLink.click();
  await expect(page).toHaveURL(/\/checkout/);
});

test('tablet viewport preserves hero CTA geometry and checkout button duplicate-submit protection', async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await mockProducts(page);

  await page.goto('/menu', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();
  await page.getByRole('button', { name: 'Add to Cart' }).first().click();

  await page.goto('/checkout', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: /complete your order/i })).toBeVisible();

  await page.getByPlaceholder('e.g. Nana Mensah').fill('Nana Mensah');
  await page.getByPlaceholder('+233 24 XXX XXXX').fill('0241234567');
  await page.getByPlaceholder('House/Plot number, street name, close to landmark').fill('15 East Legon Street');

  const proceedPaymentBtn = page.getByRole('button', { name: /proceed to payment/i });
  const proceedBox = await proceedPaymentBtn.boundingBox();
  expect(proceedBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  await proceedPaymentBtn.click();

  await expect(page.getByRole('heading', { name: /select payment method/i })).toBeVisible();
  await page.getByText('Cash / POS on Delivery').click();
  await page.getByRole('button', { name: /review order/i }).click();
  await expect(page.getByRole('heading', { name: /review & confirm order/i })).toBeVisible();

  const deferred: { release?: () => void } = {};
  let orderAttempts = 0;
  await page.route('**/api/orders', async (route) => {
    if (route.request().method() === 'POST') {
      orderAttempts += 1;
      await new Promise<void>((resolve) => {
        deferred.release = resolve;
      });
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Authentication required' }),
      });
      return;
    }
    await route.continue();
  });

  const placeOrderBtn = page
    .locator('button[data-cta-state]')
    .filter({ hasText: /place order|placing order/i })
    .first();
  await placeOrderBtn.click();

  await expect(placeOrderBtn).toBeDisabled();
  await expect(placeOrderBtn).toHaveAttribute('aria-busy', 'true');
  await expect(placeOrderBtn).toHaveAttribute('data-cta-state', 'loading');
  await expect(placeOrderBtn).toContainText(/placing order/i);

  await placeOrderBtn.click({ force: true });
  expect(orderAttempts).toBe(1);

  deferred.release?.();
  await expect(page.getByText(/please sign in to your account/i)).toBeVisible();
  await expect(placeOrderBtn).toHaveAttribute('data-cta-state', 'error');
  await expect(placeOrderBtn).toContainText(/place order/i);
});

test.describe('mobile touch viewport CTAs', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('touch targets meet 44px minimum height on mobile nav, FAB, and product cards', async ({ page }) => {
    await mockProducts(page);
    await page.goto('/menu', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();

    const fab = page.getByRole('button', { name: 'Open BRIELLE juice concierge' });
    const fabBox = await fab.boundingBox();
    expect(fabBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(fabBox?.width ?? 0).toBeGreaterThanOrEqual(44);

    const mobileLinks = page.getByRole('navigation', { name: 'Customer mobile navigation' }).getByRole('link');
    const linkCount = await mobileLinks.count();
    expect(linkCount).toBe(4);
    for (let i = 0; i < linkCount; i++) {
      const box = await mobileLinks.nth(i).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    const addButtons = page.getByRole('button', { name: 'Add to Cart' });
    const addButton = addButtons.first();
    await expect.poll(async () => (await addButton.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    const gridAddButton = addButtons.nth(1);
    await expect.poll(async () => (await gridAddButton.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);

    await addButton.tap();
    await expect(page.getByRole('button', { name: /shopping cart, 1 items/i })).toBeVisible();
  });
});

test.describe('prefers-reduced-motion CTAs', () => {
  test.use({ reducedMotion: 'reduce' });

  test('reduced-motion mode preserves Add to Cart action and state transitions without obstruction', async ({
    page,
  }) => {
    await mockProducts(page);
    await page.goto(`/catalog/${testProduct.slug}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();

    const detailAdd = page.locator('button[data-cta-state]').filter({ hasText: /add to cart|added/i }).first();
    await expect(detailAdd).toContainText('Add to Cart');
    await detailAdd.click();

    await expect(detailAdd).toHaveAttribute('data-cta-state', 'success');
    await expect(detailAdd).toContainText('Added');
    await expect(page.getByRole('button', { name: /shopping cart, 1 items/i })).toBeVisible();
  });
});
