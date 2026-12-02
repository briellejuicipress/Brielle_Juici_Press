import { expect, test } from '@playwright/test';

const catalogProduct = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  name: 'E2E Test Juice',
  slug: 'e2e-test-juice',
  subtitle: 'Smoke test juice',
  description: 'Deterministic product used only in browser smoke tests.',
  category: 'Classic',
  price: 35,
  stock: 5,
  status: 'In Stock',
  isBestSeller: true,
  isActive: true,
  ingredients: ['Juice'],
  nutrition: { calories: 100, carbs: 20, protein: 1, fat: 0 },
  image: '',
  rating: 5,
  reviews: 0,
};

test('checkout blocks step two until required delivery fields are filled', async ({ page }) => {
  await page.route('**/api/products*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ products: [catalogProduct] }),
    });
  });

  await page.goto('/menu', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'E2E Test Juice' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Add to Cart' }).first().click();
  await page.getByRole('button', { name: /shopping cart, 1 items/i }).click();
  await page.getByRole('link', { name: /proceed to checkout/i }).click();
  await expect(page.getByRole('heading', { name: /complete your order/i })).toBeVisible();
  await expect(page.getByText('E2E Test Juice')).toBeVisible();

  const dialogs: string[] = [];
  page.on('dialog', async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.accept();
  });

  await page.getByPlaceholder('e.g. Nana Mensah').fill('');
  await page.getByPlaceholder('+233 24 XXX XXXX').fill('');
  await page.getByPlaceholder('House/Plot number, street name, close to landmark').fill('');

  await page.getByRole('button', { name: /proceed to payment/i }).click();

  await expect.poll(() => dialogs[0]).toBe('Please fill in your name, phone, and delivery address.');
  await expect(page.getByRole('heading', { name: /accra delivery address/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /select payment method/i })).toHaveCount(0);
});
