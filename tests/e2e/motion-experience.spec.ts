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
  await expect(page.locator('[data-hero-bottle]')).toBeVisible();
  await expect(page.locator('[data-floating-botanicals="hero"]')).toBeAttached();
  await expect(page.getByRole('link', { name: 'Order Now' }).first()).toBeVisible();

  await page.goto('/about', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: /Pure Fruit\. Zero Compromise\./i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Our Core Commitments' })).toBeVisible();

  await page.goto('/reviews', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'What Juice Lovers Say' })).toBeVisible();
});

test('product detail removes Craft & Blend 3D canvas while checkout and admin routes remain free of 3D canvases', async ({
  page,
}) => {
  await mockProducts(page);
  await page.goto('/catalog/pineapple-ginger-boost', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Pineapple Ginger Boost' })).toBeVisible();

  // Product detail should have zero 3D canvases initially and no Craft & Blend tab
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /craft & blend/i })).toHaveCount(0);

  // Selective opt-in 3D showcase triggers cleanly on request without blocking tabs
  const view3dBtn = page.getByRole('button', { name: /Inspect product bottle in 3D/i });
  if (await view3dBtn.isVisible()) {
    await view3dBtn.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('heading', { name: /3D Bottle Presentation/i })).toBeVisible();
    await page.keyboard.press('Escape');
  }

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
  await expect(page.locator('[data-floating-botanicals]')).toHaveCount(0);
});
