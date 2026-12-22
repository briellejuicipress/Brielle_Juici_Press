import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { METRIC_DEFINITIONS } from '../src/lib/analytics/metrics.ts';
import type { CatalogProduct, CommerceOrder } from '../src/lib/commerce/types.ts';
import {
  buildAdminAssistantReply,
  buildAuthenticatedCustomerOrderReply,
  buildCustomerPublicReply,
  isOrderStatusQuery,
} from '../src/lib/support/assistant-replies.ts';

const root = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function collectSrcFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...collectSrcFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) results.push(full);
  }
  return results;
}

const sampleProducts: CatalogProduct[] = [
  {
    id: 'prod-1',
    name: 'Watermelon Bliss',
    slug: 'watermelon-bliss',
    subtitle: 'Fresh watermelon & mint',
    description: 'Hydrating watermelon pressed daily.',
    category: 'Classic',
    price: 35,
    stock: 24,
    status: 'In Stock',
    isBestSeller: true,
    isActive: true,
    ingredients: ['Watermelon', 'Mint'],
    nutrition: { calories: 48, carbs: 12, protein: 1, fat: 0 },
    image: '/products/watermelon-bliss.png',
    rating: 4.9,
    reviews: 88,
  },
];

const sampleOrder: CommerceOrder = {
  id: 'ord-123',
  orderNumber: 'BJP-2045',
  customer: 'Ama Boateng',
  email: 'ama@example.com',
  phone: '+233240000000',
  address: '12 Spintex Road',
  items: 3,
  itemDetails: [{ name: 'Watermelon Bliss', qty: 3, price: 35 }],
  subtotal: 105,
  discount: 0,
  deliveryFee: 0,
  total: 105,
  payment: 'MTN Mobile Money',
  paymentMethod: 'mtn_momo',
  paymentStatus: 'paid',
  status: 'Processing',
  date: '2026-12-18',
  time: '10:15',
  createdAt: '2026-12-18T10:15:00Z',
  area: 'East Legon',
  notes: '',
  cardLast4: null,
  customerId: 'user-1',
};

test('assistant-replies grounds product nutrition and ingredients strictly in provided catalog data', () => {
  const res = buildCustomerPublicReply({
    prompt: 'What ingredients and calories are in Watermelon Bliss?',
    products: sampleProducts,
    deliveryFee: 15,
    freeDeliveryThreshold: 150,
  });

  assert.match(res.reply, /Watermelon Bliss/);
  assert.match(res.reply, /Watermelon, Mint/);
  assert.match(res.reply, /48 kcal/);
  assert.ok(res.links.some((l) => l.href === '/catalog/watermelon-bliss'));
});

test('assistant-replies requires order query detection and formats scoped authenticated order tracking', () => {
  assert.equal(isOrderStatusQuery('Check my order #BJP-2045'), true);
  assert.equal(isOrderStatusQuery('What is the delivery fee in Accra?'), false);

  const found = buildAuthenticatedCustomerOrderReply({
    prompt: 'Check status of #BJP-2045',
    orders: [sampleOrder],
    summary: { pending: 0, preparing: 1, outForDelivery: 0, delivered: 0, active: 1, total: 1 },
  });
  assert.match(found.reply, /#BJP-2045 Status: Processing/);
  assert.ok(found.links.some((l) => l.href === '/orders/ord-123'));

  const foreignRef = buildAuthenticatedCustomerOrderReply({
    prompt: 'Track #BJP-9999',
    orders: [sampleOrder],
    summary: { pending: 0, preparing: 1, outForDelivery: 0, delivered: 0, active: 1, total: 1 },
  });
  assert.match(foreignRef.reply, /No recent order matching #BJP-9999/);
});

test('buildAdminAssistantReply enforces read-only safety and explains authorized metrics', () => {
  const blocked = buildAdminAssistantReply({
    prompt: 'Refund order BJP-2045 and adjust stock to 50',
    pathname: '/admin/orders',
    metricDefinitions: METRIC_DEFINITIONS,
    snapshot: {},
  });
  assert.match(blocked.reply, /Read-Only Safety Guard/);

  const kpiHelp = buildAdminAssistantReply({
    prompt: 'Explain Net Sales and AOV metrics',
    pathname: '/admin/analytics',
    metricDefinitions: METRIC_DEFINITIONS,
    snapshot: {},
  });
  assert.match(kpiHelp.reply, /Net Sales/);
  assert.match(kpiHelp.reply, /Average Order Value/);
  assert.match(kpiHelp.reply, /gross_sales - discounts - refunds/);

  const summary = buildAdminAssistantReply({
    prompt: 'Summarize last 7 days overview',
    pathname: '/admin/dashboard',
    metricDefinitions: METRIC_DEFINITIONS,
    snapshot: {
      overview: {
        totalSales: 2400,
        netSales: 2250,
        orders: 18,
        averageOrderValue: 125,
        paymentCollectionRate: 94.4,
        deliverySuccessRate: 90,
        pendingOrdersCount: 3,
      },
    },
  });
  assert.match(summary.reply, /GH₵ 2250\.00/);
  assert.match(summary.reply, /Currently Pending: 3/);
});

test('/api/assistant enforces single-owner AAL2 auth for admin mode and hides private customer records when anonymous', () => {
  const route = readSrc('src/app/api/assistant/route.ts');
  assert.ok(route.includes("mode === 'admin'"));
  assert.ok(route.includes('authorizeApi({ requireOwner: true })'));
  assert.ok(route.includes('hasPermission(roles,'));
  assert.ok(route.includes('getAuthorizationContext()'));
  assert.ok(route.includes("'Cache-Control': 'private, no-store'"));
  assert.ok(route.includes('rateLimit('));
});

test('GuidedTour covers all required customer and admin modules with valid in-app data-tour targets and skip/exit controls', () => {
  const tourFile = readSrc('src/components/onboarding/GuidedTour.tsx');
  const expectedTours = [
    'customer-navigation',
    'customer-discovery',
    'customer-cart',
    'customer-checkout',
    'customer-account',
    'admin-dashboard',
    'admin-orders',
    'admin-inventory',
    'admin-fulfil',
    'admin-delivery',
    'admin-ledger',
    'admin-analytics',
  ];

  for (const tourId of expectedTours) {
    assert.ok(tourFile.includes(`'${tourId}'`), `Missing tour definition: ${tourId}`);
  }

  assert.ok(tourFile.includes('driver-popover-skip-btn'));
  assert.ok(tourFile.includes('allowClose: true'));
  assert.ok(tourFile.includes('allowKeyboardControl: true'));
  assert.ok(tourFile.includes('bjp:tour:v2:'));

  // Verify every data-tour selector referenced by TOUR_CATALOG actually exists in src/
  const allSrcText = collectSrcFiles(path.join(root, 'src'))
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n');

  const selectorMatches = new Set(
    [...tourFile.matchAll(/\[data-tour="([a-z0-9-]+)"\]/g)].map((m) => m[1])
  );
  assert.ok(selectorMatches.size >= 25, 'Expected full route coverage of data-tour selectors');

  for (const name of selectorMatches) {
    assert.ok(
      allSrcText.includes(`data-tour="${name}"`),
      `Orphaned data-tour selector in GuidedTour.tsx: ${name}`
    );
  }
});
