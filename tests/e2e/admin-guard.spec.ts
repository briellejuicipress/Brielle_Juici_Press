import { expect, test } from '@playwright/test';

test('unauthenticated /admin does not expose a client PIN prompt', async ({ page }) => {
  const response = await page.goto('/admin', { waitUntil: 'domcontentloaded' });

  expect(response).not.toBeNull();

  await page.waitForURL(/\/account(?:$|[?#])/, { timeout: 30_000 }).catch(() => undefined);

  const redirected = new URL(page.url()).pathname === '/account';
  if (!redirected) {
    expect(response!.status()).toBeLessThan(500);
  }

  await expect(page.getByText(/enter admin pin/i).first()).toBeHidden();
});
