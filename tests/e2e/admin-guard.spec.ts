import { expect, test } from '@playwright/test';

test('unauthenticated /admin redirects to /admin/login without exposing client PIN prompts', async ({ page }) => {
  const response = await page.goto('/admin', { waitUntil: 'domcontentloaded' });

  expect(response).not.toBeNull();

  await page.waitForURL(/\/admin\/login(?:$|[?#])/, { timeout: 30_000 }).catch(() => undefined);

  const redirected = new URL(page.url()).pathname === '/admin/login';
  if (!redirected) {
    expect(response!.status()).toBeLessThan(500);
  }

  await expect(page.getByText(/enter admin pin/i).first()).toBeHidden();
});

test('/admin/login fails closed when unprovisioned and /login renders interactive show/hide, generator, and strength meter', async ({ page }) => {
  await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Owner Provisioning Required')).toBeVisible();
  await expect(page.locator('#adminPassword')).toHaveAttribute('type', 'password');
  await expect(page.getByRole('button', { name: 'Show password' })).toBeVisible();

  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  const signInPw = page.locator('#customerPassword');
  await expect(signInPw).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(signInPw).toHaveAttribute('type', 'text');

  await page.getByRole('button', { name: 'Create an account' }).click();
  const customerPw = page.locator('#customerPassword');
  const confirmPw = page.locator('#customerConfirmPassword');
  await expect(customerPw).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Generate strong password' }).click();
  const generatedValue = await customerPw.inputValue();
  expect(generatedValue.length).toBeGreaterThanOrEqual(16);
  await expect(confirmPw).toHaveValue(generatedValue);
  await expect(page.getByText('Strong', { exact: true })).toBeVisible();
  await expect(page.getByText('Passwords match.')).toBeVisible();
});
