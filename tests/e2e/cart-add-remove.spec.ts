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

test('menu add-to-cart and cart sheet remove update the cart without checkout', async ({ page }) => {
  await page.route('**/api/products*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ products: [catalogProduct] }),
    });
  });

  await page.goto('/menu', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: /fresh juices/i }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'E2E Test Juice' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Add to Cart' }).first().click();
  const cartButton = page.getByRole('button', { name: /shopping cart, 1 items/i });
  await expect(cartButton).toBeVisible();
  await cartButton.click();

  const cart = page.getByRole('dialog');
  await expect(cart.getByText('E2E Test Juice')).toBeVisible();
  await cart.getByRole('button', { name: 'Remove E2E Test Juice' }).click();

  await expect(cart.getByText('Your cart is empty')).toBeVisible();
  await cart.getByRole('button', { name: 'Close cart' }).click();
  await expect(page.getByRole('button', { name: /shopping cart, 0 items/i })).toBeVisible();
});
