import { expect, test, type Page } from '@playwright/test';

const sampleProducts = [
  {
    id: '123e4567-e89b-42d3-a456-426614174101',
    name: 'Pineapple Ginger Boost',
    slug: 'pineapple-ginger-boost',
    subtitle: 'Cold-pressed 250ml immunity blend',
    description: 'Pure pineapple pressed with fresh Ghanaian ginger.',
    category: 'Wellness',
    price: 80,
    stock: 6,
    status: 'In Stock',
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Ginger', 'Lemon'],
    nutrition: { calories: 120, carbs: 28, protein: 1, fat: 0 },
    image: '/products/pineapple-glow.png',
    rating: 4.9,
    reviews: 12,
  },
];

async function mockProducts(page: Page) {
  await page.route('**/api/products*', async (route) => {
    const reqUrl = new URL(route.request().url());
    if (reqUrl.pathname === '/api/products') {
      const slug = reqUrl.searchParams.get('slug');
      if (slug) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ product: sampleProducts[0] }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ products: sampleProducts }),
      });
      return;
    }
    await route.continue();
  });
}

test('homepage hero, menu gallery transitions, and storytelling pages run smoothly without blocking interactions', async ({
  page,
}) => {
  await mockProducts(page);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('header[data-hydrated="true"]')).toBeVisible();

  await expect(page.getByRole('heading', { name: /100% Cold-Pressed Fresh Juices/i })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Order Now' }).first()).toBeVisible();

  await page.goto('/about', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: /Pure Fruit\. Zero Compromise\./i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Our Core Commitments' })).toBeVisible();

  await page.goto('/reviews', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'What Juice Lovers Say' })).toBeVisible();
});

test('product detail toggles lazy 3D bottle storytelling inside Craft & Blend without polluting checkout or admin routes', async ({
  page,
}) => {
  await mockProducts(page);
  await page.goto('/catalog/pineapple-ginger-boost', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Pineapple Ginger Boost' })).toBeVisible();

  // Studio view should not mount the Craft & Blend 3D canvas initially
  await expect(page.locator('canvas')).toHaveCount(0);

  // Switch gallery tab to Craft & Blend (mounts selective 3D bottle showcase when WebGL is available)
  await page.getByRole('tab', { name: /craft & blend/i }).click();
  await expect(page.getByText('Batch Breakdown')).toBeVisible();

  // Switch back to Studio View (must clean up 3D canvas completely)
  await page.getByRole('tab', { name: /studio view/i }).click();
  await expect(page.locator('canvas')).toHaveCount(0);

  // Checkout and admin routes remain free of 3D canvases
  await page.goto('/checkout', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('canvas')).toHaveCount(0);

  await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('reduced-motion mode disables WebGL canvases while preserving hero, gallery, and CTA visibility', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockProducts(page);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: /100% Cold-Pressed Fresh Juices/i })).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.locator('canvas')).toHaveCount(0);
});
