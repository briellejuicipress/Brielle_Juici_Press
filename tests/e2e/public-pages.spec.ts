import { expect, test } from '@playwright/test';

const publicRoutes = ['/', '/menu', '/catalog', '/contact', '/about', '/order', '/checkout', '/account'];

for (const route of publicRoutes) {
  test(`GET ${route} returns a non-error response with a body`, async ({ request }) => {
    const response = await request.get(route);

    expect(response.status()).toBeLessThan(500);

    const body = await response.body();
    expect(body.length).toBeGreaterThan(0);
  });
}
