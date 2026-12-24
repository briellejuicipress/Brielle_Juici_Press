import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { buildContentSecurityPolicy } from '../src/lib/security/csp.ts';
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  clearPurchaseDedupeForTesting,
  isNonTrackableRoute,
  resolveGaMeasurementId,
  sanitizeAnalyticsPagePath,
  trackAddToCart,
  trackBeginCheckout,
  trackPageView,
  trackPurchaseOnce,
  trackRemoveFromCart,
  trackSelectItem,
  trackViewItem,
  trackViewItemList,
} from '../src/lib/analytics/ga4.ts';

function readWorkspace(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), 'utf8');
}

function withMockBrowser(consent: 'unset' | 'granted' | 'denied', pathname = '/menu') {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const originalGa = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const storage = new Map<string, string>();
  if (consent !== 'unset') {
    storage.set(ANALYTICS_CONSENT_STORAGE_KEY, consent);
  }
  const calls: unknown[][] = [];

  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = 'G-BRIELLE2026';
  clearPurchaseDedupeForTesting();

  (globalThis as { window?: unknown }).window = {
    location: { pathname, origin: 'https://briellejuicipress.com' },
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, val: string) => storage.set(key, val),
    },
    dispatchEvent: () => true,
    gtag: (...args: unknown[]) => {
      calls.push(args);
    },
  };

  return {
    calls,
    restore: () => {
      clearPurchaseDedupeForTesting();
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
      if (originalGa === undefined) {
        delete process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
      } else {
        process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = originalGa;
      }
    },
  };
}

test('CSP allows GA4 origins only when a valid Measurement ID is configured', () => {
  const baseline = buildContentSecurityPolicy({ nonce: 'n1' });
  assert.doesNotMatch(baseline, /googletagmanager\.com/);
  assert.doesNotMatch(baseline, /google-analytics\.com/);

  const invalidGa = buildContentSecurityPolicy({ nonce: 'n2', gaMeasurementId: 'invalid<script>' });
  assert.doesNotMatch(invalidGa, /googletagmanager\.com/);

  const enabled = buildContentSecurityPolicy({ nonce: 'n3', gaMeasurementId: 'G-BRIELLE2026' });
  assert.match(enabled, /script-src[^;]*https:\/\/www\.googletagmanager\.com/);
  assert.match(enabled, /connect-src[^;]*https:\/\/www\.google-analytics\.com/);
  assert.match(enabled, /img-src[^;]*https:\/\/www\.googletagmanager\.com/);
});

test('GA4 helpers enforce strict ID validation, route exclusion, and PII stripping', () => {
  assert.equal(resolveGaMeasurementId(undefined), null);
  assert.equal(resolveGaMeasurementId('G-BAD'), null);
  assert.equal(resolveGaMeasurementId('G-BRIELLE26'), 'G-BRIELLE26');

  assert.equal(isNonTrackableRoute('/admin'), true);
  assert.equal(isNonTrackableRoute('/admin/analytics'), true);
  assert.equal(isNonTrackableRoute('/api/payments/initialize'), true);
  assert.equal(isNonTrackableRoute('/menu'), false);
  assert.equal(isNonTrackableRoute('/catalog/the-royal-box'), false);

  const sanitized = sanitizeAnalyticsPagePath(
    '/menu',
    '?search=pineapple&email=user@example.com&phone=0240000000&token=secret&category=Packages'
  );
  assert.equal(sanitized, '/menu?search=pineapple&category=Packages');
  assert.equal(sanitizeAnalyticsPagePath('/checkout', '?contact=a@b.com'), '/checkout');
});

test('GA4 events respect consent, block admin routes, avoid PII, and deduplicate purchases', () => {
  const deniedEnv = withMockBrowser('denied', '/menu');
  try {
    trackPageView('/menu', '', 'Menu');
    trackAddToCart({ id: 'p1', name: 'THE ROYAL BOX', price: 1499, quantity: 1 });
    assert.equal(deniedEnv.calls.length, 0);
  } finally {
    deniedEnv.restore();
  }

  const adminEnv = withMockBrowser('granted', '/admin/orders');
  try {
    trackPageView('/admin/orders', '', 'Orders');
    assert.equal(adminEnv.calls.length, 0);
  } finally {
    adminEnv.restore();
  }

  const grantedEnv = withMockBrowser('granted', '/checkout/confirmation/ord-1');
  try {
    trackPageView('/menu', '?search=festive', 'Menu');
    trackViewItemList('menu_catalog', 'Menu - All', [
      { id: 'p1', name: 'THE ROYAL BOX', category: 'Packages', price: 1499, quantity: 1 },
    ]);
    trackSelectItem('menu_catalog', 'Menu - All', {
      id: 'p1',
      name: 'THE ROYAL BOX',
      category: 'Packages',
      price: 1499,
      quantity: 1,
    });
    trackViewItem({ id: 'p1', name: 'THE ROYAL BOX', category: 'Packages', price: 1499, quantity: 1 });
    trackAddToCart({ id: 'p1', name: 'THE ROYAL BOX', category: 'Packages', price: 1499, quantity: 1 });
    trackRemoveFromCart({ id: 'p1', name: 'THE ROYAL BOX', category: 'Packages', price: 1499, quantity: 1 });
    trackBeginCheckout(
      [{ id: 'p1', name: 'THE ROYAL BOX', category: 'Packages', price: 1499, quantity: 1 }],
      1499
    );

    const firstPurchase = trackPurchaseOnce({
      transactionId: 'BJP-1042',
      value: 1499,
      shipping: 0,
      paymentType: 'mtn_momo',
      items: [{ id: 'p1', name: 'THE ROYAL BOX', price: 1499, quantity: 1 }],
    });
    const duplicatePurchase = trackPurchaseOnce({
      transactionId: 'BJP-1042',
      value: 1499,
      shipping: 0,
      paymentType: 'mtn_momo',
      items: [{ id: 'p1', name: 'THE ROYAL BOX', price: 1499, quantity: 1 }],
    });

    assert.equal(firstPurchase, true);
    assert.equal(duplicatePurchase, false);

    const eventNames = grantedEnv.calls.map((args) => args[1]);
    assert.deepEqual(eventNames, [
      'page_view',
      'view_item_list',
      'select_item',
      'view_item',
      'add_to_cart',
      'remove_from_cart',
      'begin_checkout',
      'purchase',
    ]);

    const purchasePayload = grantedEnv.calls[7][2] as Record<string, unknown>;
    assert.equal(purchasePayload.transaction_id, 'BJP-1042');
    assert.equal(purchasePayload.currency, 'GHS');
    assert.equal(purchasePayload.value, 1499);
    assert.equal(purchasePayload.payment_type, 'mtn_momo');
    assert.equal('email' in purchasePayload, false);
    assert.equal('phone' in purchasePayload, false);
  } finally {
    grantedEnv.restore();
  }
});

test('Search Console, Bing, GA4 consent UI, reporting API, and documentation contracts hold', () => {
  const layoutSrc = readWorkspace('src/app/layout.tsx');
  assert.match(layoutSrc, /NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION/);
  assert.match(layoutSrc, /NEXT_PUBLIC_BING_SITE_VERIFICATION/);
  assert.match(layoutSrc, /msvalidate\.01/);
  assert.doesNotMatch(layoutSrc, /verification:\s*\{\s*google:\s*['"][A-Za-z0-9_-]{10,}/);

  const proxySrc = readWorkspace('src/proxy.ts');
  assert.match(proxySrc, /gaMeasurementId:\s*process\.env\.NEXT_PUBLIC_GA_MEASUREMENT_ID/);

  const readinessSrc = readWorkspace('src/app/api/admin/analytics/seo-readiness/route.ts');
  assert.match(readinessSrc, /authorizeApi\(\{ permission: 'analytics\.read' \}\)/);
  assert.match(readinessSrc, /rateLimit/);

  const analyticsView = readWorkspace('src/app/admin/analytics/view.tsx');
  assert.match(analyticsView, /AdminSeoReportingSection/);

  const confirmationSrc = readWorkspace('src/app/checkout/confirmation/[orderId]/page.tsx');
  assert.match(confirmationSrc, /trackPurchaseOnce/);

  assert.equal(existsSync(resolve(process.cwd(), 'docs/SEARCH_CONSOLE_AND_GA4_GUIDE.md')), true);
});
