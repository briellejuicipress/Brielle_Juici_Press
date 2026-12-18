import { expect, test, type Page } from '@playwright/test';

const stockedProduct = {
  id: '123e4567-e89b-42d3-a456-426614174101',
  name: 'Pineapple Ginger Boost',
  slug: 'pineapple-ginger-boost',
  subtitle: 'Cold-pressed 250ml immunity shot',
  description: 'Pure pineapple pressed with fresh Ghanaian ginger.',
  category: 'Immunity',
  price: 80,
  stock: 2,
  status: 'In Stock',
  isBestSeller: true,
  isActive: true,
  ingredients: ['Pineapple', 'Ginger'],
  nutrition: { calories: 120, carbs: 28, protein: 1, fat: 0 },
  image: '/products/pineapple-glow.png',
  rating: 4.9,
  reviews: 12,
};

const detoxProduct = {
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
};

const soldOutProduct = {
  id: '123e4567-e89b-42d3-a456-426614174103',
  name: 'Sold Out Blend',
  slug: 'sold-out-blend',
  subtitle: 'Seasonal hibiscus press',
  description: 'Currently out of stock.',
  category: 'Classic',
  price: 60,
  stock: 0,
  status: 'Out of Stock',
  isBestSeller: false,
  isActive: true,
  ingredients: ['Hibiscus'],
  nutrition: { calories: 80, carbs: 18, protein: 0, fat: 0 },
  image: '/products/beet-balance.png',
  rating: 4.7,
  reviews: 4,
};

async function waitForNavbarHydration(page: Page) {
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();
  await expect(page.getByRole('button', { name: /toggle theme/i })).toHaveCount(0);
}

async function mockCatalog(page: Page, products = [stockedProduct, detoxProduct, soldOutProduct]) {
  await page.route('**/api/products*', async (route) => {
    const reqUrl = new URL(route.request().url());
    if (reqUrl.pathname === '/api/products') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ products }),
      });
      return;
    }
    await route.continue();
  });
}

test('menu search, category filter, wishlist persistence, stock limits, and single CartSheet close work end-to-end', async ({
  page,
}) => {
  await mockCatalog(page);
  await page.goto('/menu?search=Ginger', { waitUntil: 'domcontentloaded' });
  await waitForNavbarHydration(page);

  await expect(page.locator('h3', { hasText: 'Pineapple Ginger Boost' })).toBeVisible();
  await expect(page.locator('h3', { hasText: 'Detox Green Blend' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get('search')).toBeNull();
  await expect(page.locator('h3', { hasText: 'Detox Green Blend' })).toBeVisible();

  await expect(page.locator('h3', { hasText: 'Sold Out Blend' })).toBeVisible();
  const soldOutButtons = page.getByRole('button', { name: 'Out of Stock' });
  await expect(soldOutButtons.first()).toBeDisabled();

  await page.getByRole('button', { name: 'Add to wishlist' }).first().click();
  await expect(page.getByRole('button', { name: 'Remove from wishlist' }).first()).toBeVisible();

  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForNavbarHydration(page);
  await expect(page.getByRole('button', { name: 'Remove from wishlist' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Detox', exact: true }).click();
  await expect(page.locator('h3', { hasText: 'Detox Green Blend' })).toBeVisible();
  await expect(page.locator('h3', { hasText: 'Pineapple Ginger Boost' })).toHaveCount(0);

  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.locator('h3', { hasText: 'Pineapple Ginger Boost' })).toBeVisible();

  const boostCard = page
    .locator('div.group')
    .filter({ has: page.locator('h3', { hasText: 'Pineapple Ginger Boost' }) })
    .filter({ has: page.getByRole('button', { name: 'Increase quantity' }) })
    .first();
  await boostCard.getByRole('button', { name: 'Increase quantity' }).click();
  await expect(boostCard.getByRole('button', { name: 'Increase quantity' })).toBeDisabled();
  await boostCard.getByRole('button', { name: 'Add to Cart' }).click();

  await page.getByRole('button', { name: /shopping cart, 2 items/i }).click();
  const cart = page.getByRole('dialog');
  await expect(cart.getByRole('button', { name: 'Close cart' })).toHaveCount(1);
  await expect(cart.getByRole('button', { name: 'Increase Pineapple Ginger Boost quantity' })).toBeDisabled();
  await expect(cart.getByText('Free delivery unlocked')).toBeVisible();
  await expect(cart.getByText('FREE', { exact: true })).toBeVisible();
  await cart.getByRole('button', { name: 'Close cart' }).click();
  await expect(cart).toHaveCount(0);
});

test('navbar search palette fetches live catalog matches and closes with Escape', async ({ page }) => {
  await mockCatalog(page);
  await page.goto('/menu', { waitUntil: 'domcontentloaded' });
  await waitForNavbarHydration(page);
  await expect(page.locator('h3', { hasText: 'Detox Green Blend' })).toBeVisible();

  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const paletteInput = page.getByPlaceholder('Search fresh cold-pressed juices...');
  await expect(paletteInput).toBeVisible();
  await paletteInput.fill('Detox');
  await expect(page.getByRole('link', { name: /Detox Green Blend/i }).first()).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(paletteInput).toHaveCount(0);
});

test('cart sheet maintains strict greater-than free-delivery threshold on 150 GHS subtotal', async ({ page }) => {
  const thresholdProduct = {
    ...detoxProduct,
    id: '123e4567-e89b-42d3-a456-426614174199',
    name: 'Threshold Cleanser Pack',
    slug: 'threshold-cleanser-pack',
    price: 150,
    stock: 4,
    isBestSeller: true,
  };
  await mockCatalog(page, [thresholdProduct]);
  await page.goto('/menu', { waitUntil: 'domcontentloaded' });
  await waitForNavbarHydration(page);

  await page.getByRole('button', { name: 'Add to Cart' }).first().click();
  await page.getByRole('button', { name: /shopping cart, 1 items/i }).click();
  const cart = page.getByRole('dialog');
  await expect(cart.getByText('GH₵ 10.00')).toBeVisible();

  await cart.getByRole('button', { name: 'Increase Threshold Cleanser Pack quantity' }).click();
  await expect(cart.getByText('FREE', { exact: true })).toBeVisible();
});

test('contact form validates blank input and prepares honest mailto and WhatsApp drafts', async ({ page }) => {
  await page.goto('/contact', { waitUntil: 'domcontentloaded' });
  await waitForNavbarHydration(page);

  await page.getByPlaceholder('Nana Kwame').fill('   ');
  await page.getByPlaceholder('+233 24 000 0000').fill('0241234567');
  await page.getByPlaceholder('nana@example.com').fill('kwame@example.com');
  await page.getByPlaceholder("Tell us what you'd like to know...").fill('Please quote 20 bottles for Friday.');
  await page.getByRole('button', { name: /send message/i }).click();
  await expect(page.getByText(/please complete all required fields/i)).toBeVisible();
  await expect(page.getByText(/message sent successfully/i)).toHaveCount(0);

  await page.getByPlaceholder('Nana Kwame').fill('Kwame Mensah');
  await page.getByRole('button', { name: /send message/i }).click();

  await expect(page.getByText(/message draft opened for your email app/i)).toBeVisible();
  const waLink = page.getByRole('link', { name: /send via whatsapp instead/i });
  const mailLink = page.getByRole('link', { name: /re-open email draft/i });
  await expect(waLink).toHaveAttribute('href', /https:\/\/wa\.me\/233593953835/);
  await expect(mailLink).toHaveAttribute('href', /^mailto:/);
});

test('custom wholesale order form renders without hydration error and exposes sign-in link when unauthenticated', async ({
  page,
}) => {
  await mockCatalog(page);
  await page.goto('/order', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#neededBy')).toHaveAttribute('min', /^\d{4}-\d{2}-\d{2}$/);

  await page.locator('#custName').fill('Abena Osei');
  await page.locator('#phone').fill('0245556677');
  await page.locator('#neededBy').fill('2030-01-15');
  await page.locator('#address').fill('24 Ring Road East, Osu');
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await page.locator('#paymentMethod').selectOption({ index: 1 });

  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByText(/please sign in to submit this order form/i)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in to place your order' })).toHaveAttribute(
    'href',
    '/account?next=/order'
  );
});

test('checkout validates MoMo phone, re-quotes invalid follow-up coupon, and preserves cart when order creation fails', async ({
  page,
}) => {
  await mockCatalog(page, [stockedProduct]);
  await page.route('**/api/payments/channels*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        paystackConfigured: true,
        mode: 'test',
        mobileMoney: true,
        card: true,
        cashOnDelivery: true,
      }),
    });
  });

  await page.route('**/api/pricing/quote*', async (route) => {
    const payload = route.request().postDataJSON() as { couponCode?: string | null };
    if (payload.couponCode === 'RESET20') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          rawSubtotal: 80,
          discount: 20,
          subtotal: 60,
          deliveryFee: 10,
          total: 70,
          couponCode: 'RESET20',
        }),
      });
      return;
    }
    if (payload.couponCode === 'BADCODE') {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Coupon BADCODE is invalid or expired.' }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        rawSubtotal: 80,
        discount: 0,
        subtotal: 80,
        deliveryFee: 10,
        total: 90,
        couponCode: null,
      }),
    });
  });

  await page.route('**/api/orders*', async (route) => {
    if (route.request().method() === 'POST') {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Order queue busy during test' }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto('/menu', { waitUntil: 'domcontentloaded' });
  await waitForNavbarHydration(page);
  await page.getByRole('button', { name: 'Add to Cart' }).first().click();
  await page.getByRole('button', { name: /shopping cart, 1 items/i }).click();
  await page.getByRole('link', { name: /proceed to checkout/i }).click();

  await waitForNavbarHydration(page);
  await expect(page.getByRole('heading', { name: /complete your order/i })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute(
    'href',
    '/account?next=/checkout'
  );

  await page.getByPlaceholder('e.g. Nana Mensah').fill('Kofi Boateng');
  await page.getByPlaceholder('+233 24 XXX XXXX').fill('0241234567');
  await page.getByPlaceholder('nana@example.com').fill('kofi@example.com');
  await page.getByPlaceholder('House/Plot number, street name, close to landmark').fill('15 Cantonments Crescent');
  await page.getByRole('button', { name: /proceed to payment/i }).click();

  await expect(page.getByRole('heading', { name: /select payment method/i })).toBeVisible();

  await page.getByPlaceholder('Promo Code (e.g. RESET20)').fill('RESET20');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('Coupon RESET20 applied!')).toBeVisible();

  await page.getByPlaceholder('Promo Code (e.g. RESET20)').fill('BADCODE');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText(/Coupon BADCODE is invalid or expired/i)).toBeVisible();
  await expect(page.getByText('Coupon RESET20 applied!')).toHaveCount(0);

  await page.getByPlaceholder('024 XXX XXXX').fill('123');
  await page.getByRole('button', { name: /review order/i }).click();
  await expect(page.getByText(/valid 10-digit ghanaian mobile money number/i)).toBeVisible();
  await expect(page.getByRole('button', { name: /place order/i })).toHaveCount(0);

  await page.getByPlaceholder('024 XXX XXXX').fill('0241234567');
  await page.getByRole('button', { name: /review order/i }).click();
  await page.getByRole('button', { name: /place order/i }).click();

  await expect(page.getByText('Order queue busy during test')).toBeVisible();
  await expect(page.getByRole('button', { name: /shopping cart, 1 items/i })).toBeVisible();
});

test('confirmation page verifies Paystack return parameters cleanly', async ({ page }) => {
  await page.route('**/api/orders*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        order: {
          id: 'BRL-RET100',
          uuid: '123e4567-e89b-42d3-a456-426614174901',
          orderNumber: 'BRL-RET100',
          customer: 'Ama Serwaa',
          phone: '0241234567',
          address: '10 Independence Ave',
          area: 'Osu',
          subtotal: 80,
          deliveryFee: 10,
          discount: 0,
          total: 90,
          payment: 'mtn_momo',
          paymentMethod: 'MTN Mobile Money',
          paymentStatus: 'pending',
          status: 'Pending',
          date: '10 Dec 2026',
          time: '10:00 AM',
          itemDetails: [{ name: stockedProduct.name, price: 80, quantity: 1 }],
        },
      }),
    });
  });

  let verifyCalled = false;
  await page.route('**/api/payments/verify*', async (route) => {
    verifyCalled = true;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        payment: {
          verified: true,
          reference: 'brl-ret100-1234567890abcdef',
          orderNumber: 'BRL-RET100',
          status: 'successful',
          providerStatus: 'success',
          channel: 'mtn_momo',
          method: 'mtn_momo',
          amountPesewas: 9000,
          currency: 'GHS',
          mode: 'test',
          displayText: 'Verified via Paystack',
          paidAt: '2026-12-10T10:05:00Z',
          updatedAt: '2026-12-10T10:05:00Z',
        },
      }),
    });
  });

  await page.goto(
    '/checkout/confirmation/BRL-RET100?returned=true&trxref=brl-ret100-1234567890abcdef',
    { waitUntil: 'domcontentloaded' }
  );
  await waitForNavbarHydration(page);

  await expect.poll(() => verifyCalled).toBe(true);
  await expect(page.getByText('PAYMENT CONFIRMED', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Order Confirmed!' })).toBeVisible();
});

test('orders page displays callback notice, retries failed fetch, and account switches auth modes cleanly', async ({
  page,
}) => {
  let attempt = 0;
  await page.route('**/api/orders?mine=true*', async (route) => {
    attempt += 1;
    if (attempt === 1) {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Temporary orders outage' }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ orders: [] }),
    });
  });

  await page.goto('/orders?payment=cancelled', { waitUntil: 'domcontentloaded' });
  await waitForNavbarHydration(page);
  await expect(page.getByText(/payment was cancelled before completion/i)).toBeVisible();
  await expect(page.getByText('Temporary orders outage')).toBeVisible();

  await page.getByRole('button', { name: 'Try Again' }).click();
  await expect(page.getByText('Temporary orders outage')).toHaveCount(0);

  await page.goto('/account', { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Create an account' }).click();
  await expect(page.getByRole('heading', { name: 'Create Account' })).toBeVisible();
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Reset Password' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign in instead' }).click();
  await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible();
});

test('legacy /auth/login redirects to /login and /auth/update-password shows expired recovery CTA when signed out', async ({
  page,
}) => {
  await page.goto('/auth/login?next=/checkout', { waitUntil: 'load' });
  await page.waitForURL(/\/login\?next=%2Fcheckout/);
  await expect(page.getByRole('heading', { name: 'Customer Sign In' })).toBeVisible();

  await page.goto('/auth/update-password', { waitUntil: 'load' });
  await expect(page.getByRole('heading', { name: 'Set New Password' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Return to Sign In' })).toHaveAttribute('href', '/login');
});

test('mobile viewport renders customer catalog, search, and cart sheet cleanly without horizontal overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockCatalog(page);

  await page.goto('/menu', { waitUntil: 'domcontentloaded' });
  await waitForNavbarHydration(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  expect(overflow).toBe(false);

  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const paletteInput = page.getByPlaceholder('Search fresh cold-pressed juices...');
  await paletteInput.fill('Pineapple');
  await expect(page.getByRole('link', { name: /Pineapple Ginger Boost/i }).first()).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Add to Cart' }).first().click();
  await page.getByRole('button', { name: /shopping cart, 1 items/i }).click();
  const cart = page.getByRole('dialog');
  await expect(cart.getByRole('button', { name: 'Close cart' })).toHaveCount(1);
  await cart.getByRole('button', { name: 'Close cart' }).click();
});

test('admin ledger, inventory, delivery, campaign, and reconciliation mutations reject unauthenticated callers', async ({
  request,
}) => {
  const mutationChecks: Array<{ method: 'POST' | 'PATCH' | 'DELETE'; url: string; data?: Record<string, unknown> }> = [
    {
      method: 'POST',
      url: '/api/admin/ledger',
      data: { type: 'expense', category: 'Produce', description: 'Unauth test', amount: 10 },
    },
    {
      method: 'PATCH',
      url: '/api/admin/ledger',
      data: {
        id: '00000000-0000-4000-8000-000000000001',
        type: 'expense',
        category: 'Produce',
        description: 'Unauth update test',
        amount: 15,
        occurredAt: '2026-12-18T12:00:00.000Z',
      },
    },
    { method: 'DELETE', url: '/api/admin/ledger?id=00000000-0000-4000-8000-000000000001' },
    {
      method: 'DELETE',
      url: '/api/admin/ledger',
      data: { ids: ['00000000-0000-4000-8000-000000000001'] },
    },
    {
      method: 'POST',
      url: '/api/admin/inventory/adjust',
      data: {
        productId: stockedProduct.id,
        movementType: 'restock',
        quantityChange: 5,
        reason: 'Test',
      },
    },
    {
      method: 'PATCH',
      url: '/api/admin/delivery/00000000-0000-4000-8000-000000000001',
      data: { status: 'assigned' },
    },
    {
      method: 'POST',
      url: '/api/campaigns',
      data: { code: 'TEST20', discount: 20, type: 'percentage', minOrder: 50 },
    },
    { method: 'POST', url: '/api/payments/reconcile', data: { limit: 10 } },
    {
      method: 'PATCH',
      url: '/api/payments/admin',
      data: { id: '00000000-0000-4000-8000-000000000001', status: 'resolved' },
    },
    { method: 'POST', url: '/api/auth/admin/reauth', data: { method: 'totp', code: '000000' } },
    {
      method: 'POST',
      url: '/api/auth/admin/password',
      data: { currentPassword: 'old', newPassword: 'LongEnoughPassword1!' },
    },
    { method: 'POST', url: '/api/auth/admin/mfa/enroll' },
  ];

  for (const check of mutationChecks) {
    const response = await request.fetch(check.url, {
      method: check.method,
      ...(check.data ? { data: check.data } : {}),
    });
    expect([401, 403, 503]).toContain(response.status());
  }
});

test('guided tour, assistant-ui concierge, and theme-free dark branding work on desktop and mobile', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await mockCatalog(page);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await waitForNavbarHydration(page);

  await expect(page.locator('h1')).toContainText('100% Cold-Pressed');
  await expect(page.locator('h3', { hasText: 'Pineapple Ginger Boost' })).toBeVisible();

  await page.getByRole('button', { name: 'Start guided tour' }).click();
  const tourPopover = page.locator('.driver-popover');
  await expect(tourPopover).toBeVisible();
  await page.locator('.driver-popover-close-btn').click();
  await expect(tourPopover).toHaveCount(0);

  await page.getByRole('button', { name: 'Open BRIELLE juice concierge' }).click();
  const conciergeDialog = page.getByRole('dialog');
  await expect(conciergeDialog.getByText('Brielle Press Concierge')).toBeVisible();
  await conciergeDialog.getByRole('button', { name: 'What is the delivery fee in Accra?' }).click();
  await expect(conciergeDialog.getByText(/Free delivery threshold/i)).toBeVisible();
  await conciergeDialog.getByRole('button', { name: 'Close concierge' }).click();
  await expect(conciergeDialog).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileNav = page.getByRole('navigation', { name: 'Customer mobile navigation' });
  await expect(mobileNav).toBeVisible();
  await expect(mobileNav.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  await expect(mobileNav.getByRole('link', { name: 'Shop' })).toHaveAttribute('href', '/menu');
  await expect(mobileNav.getByRole('link', { name: 'Orders' })).toHaveAttribute('href', '/orders');
  await expect(mobileNav.getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/account');

  const overflowHome = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  expect(overflowHome).toBe(false);
  expect(pageErrors).toEqual([]);
});

test('product detail gallery tabs, related blends, mobile nav drawer, and checkout obstruction guard work end-to-end', async ({
  page,
}) => {
  await page.route('**/api/products*', async (route) => {
    const reqUrl = new URL(route.request().url());
    if (reqUrl.pathname === '/api/products') {
      const slug = reqUrl.searchParams.get('slug');
      if (slug) {
        const match = [stockedProduct, detoxProduct, soldOutProduct].find((p) => p.slug === slug);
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
        body: JSON.stringify({ products: [stockedProduct, detoxProduct, soldOutProduct] }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto('/catalog/pineapple-ginger-boost', { waitUntil: 'domcontentloaded' });
  await waitForNavbarHydration(page);
  await expect(page.getByRole('heading', { name: 'Pineapple Ginger Boost' })).toBeVisible();

  await page.getByRole('tab', { name: /craft & blend/i }).click();
  await expect(page.getByText('Batch Breakdown')).toBeVisible();
  await expect(page.getByText('Pineapple', { exact: true }).first()).toBeVisible();

  await expect(page.getByRole('heading', { name: 'More Cold-Pressed Blends' })).toBeVisible();
  await page.getByRole('button', { name: 'Increase quantity' }).click();
  await expect(page.getByText(/Subtotal \(2 bottles\)/i)).toBeVisible();
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(page.getByRole('button', { name: /shopping cart, 2 items/i })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await expect(page.getByRole('navigation', { name: 'Mobile drawer navigation' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/checkout', { waitUntil: 'domcontentloaded' });
  await waitForNavbarHydration(page);
  await expect(page.getByRole('navigation', { name: 'Customer mobile navigation' })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Checkout progress' })).toBeVisible();
});

test('admin login step indicators render without horizontal overflow and protected console redirects safely', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('1. Owner Credentials')).toBeVisible();
  await expect(page.getByText('2. AAL2 Verification')).toBeVisible();
  await expect(page.getByRole('button', { name: /toggle theme/i })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  expect(mobileOverflow).toBe(false);

  await page.goto('/admin/dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/admin\/login/);
  expect(pageErrors).toEqual([]);
});
