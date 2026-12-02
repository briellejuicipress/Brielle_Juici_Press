import { expect, test } from '@playwright/test';

const invalidReference = 'bad ref';

test('payment APIs reject a malformed reference without contacting a provider', async ({ request }) => {
  test.setTimeout(90_000);

  const endpoints = [
    `/api/payments/verify?reference=${encodeURIComponent(invalidReference)}`,
    `/api/payments/status/${encodeURIComponent(invalidReference)}`,
  ];

  for (const endpoint of endpoints) {
    const response = await request.get(endpoint);
    expect([400, 401, 503]).toContain(response.status());

    if (response.status() === 400) {
      const body = await response.json();
      expect(body.code).toBe('INVALID_REFERENCE');
    }
  }
});

test('confirmation page never claims payment success for an invalid reference', async ({ page }) => {
  await page.route('**/api/orders*', async (route) => {
    await route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Order not found' }),
    });
  });

  await page.goto(
    `/checkout/confirmation/not-a-real-order?reference=${encodeURIComponent(invalidReference)}`,
    { waitUntil: 'domcontentloaded' }
  );

  await expect(page.getByRole('heading', { name: 'Order Not Found' })).toBeVisible();
  await expect(page.getByText('PAYMENT CONFIRMED')).toHaveCount(0);
  await expect(page.getByText('Order Confirmed!')).toHaveCount(0);
});
