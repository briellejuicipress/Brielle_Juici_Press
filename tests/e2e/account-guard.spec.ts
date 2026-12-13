import { expect, test } from '@playwright/test';

test('unauthenticated admin routes redirect to the dedicated admin login guard', async ({ page }) => {
  await page.goto('/admin/orders', { waitUntil: 'domcontentloaded' });
  await page.waitForURL(/\/admin\/login(?:$|[?#])/, { timeout: 30_000 });

  const url = new URL(page.url());
  expect(url.pathname).toBe('/admin/login');
  expect(url.searchParams.get('next') ?? url.searchParams.get('reason') ?? url.searchParams.get('error')).toBeTruthy();
  await expect(page.getByText(/enter admin pin/i).first()).toBeHidden();
});

test('account page reports an explicit forbidden role result', async ({ page }) => {
  await page.goto('/account?error=forbidden', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/does not have permission to access the admin area/i)).toBeVisible();
});
