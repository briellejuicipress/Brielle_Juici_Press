import { expect, test } from '@playwright/test';

test('unauthenticated admin routes redirect to the account guard', async ({ page }) => {
  await page.goto('/admin/orders', { waitUntil: 'domcontentloaded' });
  await page.waitForURL(/\/account(?:$|[?#])/, { timeout: 30_000 });

  const url = new URL(page.url());
  expect(url.pathname).toBe('/account');
  expect(url.searchParams.get('next') ?? url.searchParams.get('error')).toBeTruthy();
  await expect(page.getByText(/enter admin pin/i).first()).toBeHidden();
});

test('account page reports an explicit forbidden role result', async ({ page }) => {
  await page.goto('/account?error=forbidden', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/does not have permission to access the admin area/i)).toBeVisible();
});
