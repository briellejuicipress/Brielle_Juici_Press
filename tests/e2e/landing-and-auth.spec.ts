import { expect, test, type Page } from '@playwright/test';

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
];

async function mockCatalogAndProviders(
  page: Page,
  providerOverrides: Partial<Record<'google' | 'apple' | 'facebook', boolean>> = {}
) {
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

  await page.route('**/api/auth/providers', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        configured: true,
        providers: {
          google: Boolean(providerOverrides.google),
          apple: Boolean(providerOverrides.apple),
          facebook: Boolean(providerOverrides.facebook),
          email: true,
        },
        emailSignupEnabled: true,
        emailConfirmationRequired: true,
        passwordlessEnabled: false,
      }),
    });
  });
}

test('mobile landing page renders BRIELLE identity, GET STARTED, social buttons, collapsed email CTA, and legal links with zero overflow', async ({
  page,
}) => {
  await mockCatalogAndProviders(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();

  await expect(page.getByText('PURE. FRESH. POWERFUL.')).toBeVisible();

  const getStarted = page.getByRole('link', { name: /get started/i });
  await expect(getStarted).toBeVisible();
  await expect(getStarted).toHaveAttribute('href', '/menu');
  const ctaBox = await getStarted.boundingBox();
  expect(ctaBox?.height ?? 0).toBeGreaterThanOrEqual(44);

  const googleBtn = page.getByRole('button', { name: /continue with google/i });
  const appleBtn = page.getByRole('button', { name: /continue with apple/i });
  const facebookBtn = page.getByRole('button', { name: /continue with facebook/i });
  const emailBtn = page.getByRole('button', { name: /continue with email/i });

  for (const btn of [googleBtn, appleBtn, facebookBtn, emailBtn]) {
    await expect(btn).toBeVisible();
    const box = await btn.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }

  // Registration/password fields must remain collapsed until Continue with Email is selected
  await expect(page.locator('#customerEmail')).toHaveCount(0);
  await expect(page.locator('#customerPassword')).toHaveCount(0);
  await expect(page.locator('#customerFullName')).toHaveCount(0);

  // Legal links sit beneath auth actions and point to real pages
  const privacyLink = page.getByRole('link', { name: 'Privacy Policy' }).first();
  const termsLink = page.getByRole('link', { name: 'Terms of Service' }).first();
  await expect(privacyLink).toHaveAttribute('href', '/privacy-policy');
  await expect(termsLink).toHaveAttribute('href', '/terms-of-service');

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(391);
});

test('selecting Continue with Email opens the email auth experience with Sign In, Create Account, and Reset Password', async ({
  page,
}) => {
  await mockCatalogAndProviders(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();

  await page.getByRole('button', { name: /continue with email/i }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#customerEmail')).toBeVisible();
  await expect(dialog.locator('#customerPassword')).toBeVisible();

  await dialog.getByRole('button', { name: 'Create Account' }).first().click();
  await expect(dialog.locator('#customerFullName')).toBeVisible();
  await expect(dialog.locator('#customerConfirmPassword')).toBeVisible();

  await dialog.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(dialog.getByRole('button', { name: 'Send Reset Link' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('unconfigured social provider gives honest feedback instead of faking auth; enabled Google, Apple, and Facebook initiate real OAuth redirects', async ({
  page,
}) => {
  await mockCatalogAndProviders(page, { google: false, apple: false, facebook: false });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();

  await page.getByRole('button', { name: /continue with google/i }).click();
  await expect(
    page.getByText(/google sign-in is not yet configured by the store owner/i)
  ).toBeVisible();

  await page.getByRole('button', { name: /continue with apple/i }).click();
  await expect(
    page.getByText(/apple sign-in is not yet configured by the store owner/i)
  ).toBeVisible();

  await page.getByRole('button', { name: /continue with facebook/i }).click();
  await expect(
    page.getByText(/facebook sign-in is not yet configured by the store owner/i)
  ).toBeVisible();

  // Simulate all three OAuth providers enabled in Supabase Auth and verify OAuth redirect parameters
  await page.unroute('**/api/auth/providers');
  await mockCatalogAndProviders(page, { google: true, apple: true, facebook: true });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();

  for (const provider of ['google', 'apple', 'facebook'] as const) {
    let oauthAuthorizeUrl: string | null = null;
    await page.route('**/auth/v1/authorize*', async (route) => {
      oauthAuthorizeUrl = route.request().url();
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `<html><body>OAuth Redirect Intercepted (${provider})</body></html>`,
      });
    });

    await page.getByRole('button', { name: new RegExp(`continue with ${provider}`, 'i') }).click();
    await expect.poll(() => oauthAuthorizeUrl).not.toBeNull();
    expect(oauthAuthorizeUrl).toContain(`provider=${provider}`);
    expect(oauthAuthorizeUrl).toContain('redirect_to=');
    expect(oauthAuthorizeUrl).toContain('%2Fauth%2Fcallback');

    await page.unroute('**/auth/v1/authorize*');
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();
  }
});

test('callback error mapping, expired session errors, open-redirect blocking, and logout endpoint work safely', async ({
  page,
  request,
}) => {
  await mockCatalogAndProviders(page);

  await page.goto('/auth/callback?error=access_denied&next=https%3A%2F%2Fevil.example', {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForURL(/\/login\?error=oauth_cancelled/);
  await expect(page.getByText(/sign-in was cancelled before completion/i)).toBeVisible();
  expect(new URL(page.url()).searchParams.get('next')).toBeNull();

  await page.goto('/login?error=oauth_state_expired', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/your sign-in session expired during verification/i)).toBeVisible();

  await page.goto('/login?error=account_exists_link_required', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/an account with this email already exists/i)).toBeVisible();

  // /login renders social buttons and CustomerAuthForm with legal links
  await expect(page.getByRole('button', { name: /continue with google/i })).toBeVisible();
  await expect(page.locator('#customerEmail')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Privacy Policy' }).first()).toHaveAttribute(
    'href',
    '/privacy-policy'
  );
  await expect(page.getByRole('link', { name: 'Terms of Service' }).first()).toHaveAttribute(
    'href',
    '/terms-of-service'
  );

  const crossOriginLogout = await request.post('/api/auth/logout', {
    headers: { origin: 'https://evil.example' },
  });
  expect(crossOriginLogout.status()).toBe(403);

  const sameOriginLogoutStatus = await page.evaluate(async () => {
    const res = await fetch('/api/auth/logout', { method: 'POST' });
    return res.status;
  });
  expect(sameOriginLogoutStatus).toBe(200);
});

test('Privacy Policy and Terms of Service pages load cleanly and OAuth callback cancellation renders helpful feedback', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });

  await page.goto('/privacy-policy', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible();
  await expect(page.getByText(/Owner & Legal Review Required/i)).toBeVisible();
  const privacyOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1
  );
  expect(privacyOverflow).toBe(true);

  await page.goto('/terms-of-service', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Terms of Service' })).toBeVisible();
  await expect(page.getByText(/Owner & Legal Review Required/i)).toBeVisible();
  const termsOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1
  );
  expect(termsOverflow).toBe(true);

  await page.goto('/auth/callback?error=access_denied&error_description=User+denied', {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForURL(/\/login\?error=oauth_cancelled/);
  await expect(page.getByText(/sign-in was cancelled before completion/i)).toBeVisible();
});
