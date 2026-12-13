import { expect, test } from '@playwright/test';

test('admin APIs reject unauthenticated callers', async ({ request }) => {
  for (const endpoint of [
    '/api/admin/analytics/overview',
    '/api/admin/users',
    '/api/admin/analytics/ledger',
  ]) {
    const response = await request.get(endpoint);
    expect([401, 403, 503]).toContain(response.status());

    const body = await response.json();
    expect(body.error).toBeTruthy();
    expect(JSON.stringify(body)).not.toMatch(/pin_hash|password_hash/);
  }
});

test('admin settings route redirects unauthenticated visitors to the admin login guard', async ({ page }) => {
  await page.goto('/admin/settings', { waitUntil: 'domcontentloaded' });
  await page.waitForURL(/\/admin\/login(?:$|[?#])/, { timeout: 30_000 });

  const url = new URL(page.url());
  expect(url.pathname).toBe('/admin/login');
  expect(url.searchParams.get('next') ?? url.searchParams.get('reason') ?? url.searchParams.get('error')).toBeTruthy();
});
