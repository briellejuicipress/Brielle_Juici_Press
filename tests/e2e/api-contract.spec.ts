import { expect, test } from '@playwright/test';

function forbiddenKeys(value: unknown, path = '$'): string[] {
  if (value === null || typeof value !== 'object') return [];

  if (Array.isArray(value)) {
    return value.flatMap((item, index) => forbiddenKeys(item, `${path}[${index}]`));
  }

  const found: string[] = [];
  for (const [key, nested] of Object.entries(value)) {
    if (key === 'pin' || key === 'pin_hash') found.push(`${path}.${key}`);
    found.push(...forbiddenKeys(nested, `${path}.${key}`));
  }
  return found;
}

test('GET /api/store config does not expose PIN fields', async ({ request }) => {
  const response = await request.get('/api/store?key=bjp%3Aconfig');

  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/json');

  const body = await response.json();
  let parsed: unknown = body;
  const value = (body as { value?: unknown })?.value;
  if (typeof value === 'string') {
    parsed = JSON.parse(value);
  }

  expect(forbiddenKeys(parsed)).toEqual([]);
});

test('GET /api/config returns non-500 JSON', async ({ request }) => {
  const response = await request.get('/api/config');

  expect(response.status()).toBeLessThan(500);
  expect(response.headers()['content-type']).toContain('application/json');
  expect(await response.json()).toBeDefined();
});

test('GET a nonsense route returns 404', async ({ request }) => {
  const response = await request.get('/__bjp_no_such_route__');

  expect(response.status()).toBe(404);
});
