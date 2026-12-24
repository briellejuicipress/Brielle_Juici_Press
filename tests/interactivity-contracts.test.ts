import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  campaignInputSchema,
  createCommerceOrderSchema,
  pricingQuoteSchema,
  productInputSchema,
} from '../src/lib/commerce/schemas.ts';
import { calculateDeliveryFee } from '../src/lib/commerce/pricing-math.ts';
import {
  canTransitionPayment,
  isActivePaymentStatus,
  normalizePaymentStatus,
} from '../src/lib/payments/payment-types.ts';
import { isMutationOriginAllowed } from '../src/lib/security/origin.ts';

const VALID_PRODUCT_ID = '123e4567-e89b-42d3-a456-426614174000';

test('productInputSchema accepts full catalog editor fields and rejects invalid slugs or negative stock', () => {
  const valid = productInputSchema.safeParse({
    name: 'Pineapple Ginger Boost',
    slug: 'pineapple-ginger-boost',
    subtitle: '250ml cold-pressed blend',
    description: '100% raw cold-pressed pineapple and ginger juice.',
    category: 'Immunity',
    price: 38,
    stock: 0,
    image: '/images/pineapple.jpg',
    ingredients: ['Pineapple', 'Ginger Root'],
    nutrition: { calories: 120, carbs: 28, protein: 1, fat: 0 },
    isBestSeller: true,
    isActive: true,
  });

  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.subtitle, '250ml cold-pressed blend');
    assert.deepEqual(valid.data.ingredients, ['Pineapple', 'Ginger Root']);
    assert.equal(valid.data.isBestSeller, true);
  }

  assert.equal(
    productInputSchema.safeParse({
      name: 'Invalid Slug Product',
      slug: 'Not Valid Slug!',
      category: 'Classic',
      price: 35,
      stock: 5,
      nutrition: { calories: 100, carbs: 20, protein: 1, fat: 0 },
    }).success,
    false
  );

  assert.equal(
    productInputSchema.safeParse({
      name: 'Negative Stock Product',
      slug: 'negative-stock-product',
      category: 'Classic',
      price: 35,
      stock: -3,
      nutrition: { calories: 100, carbs: 20, protein: 1, fat: 0 },
    }).success,
    false
  );
});

test('campaignInputSchema normalizes coupon codes, enforces status lifecycle, and caps percentage at 100', () => {
  const parsed = campaignInputSchema.safeParse({
    code: ' fresh20 ',
    discount: 20,
    type: 'percentage',
    minOrder: 100,
    description: 'Midweek wellness campaign',
    status: 'scheduled',
    isActive: true,
  });

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.code, 'FRESH20');
    assert.equal(parsed.data.status, 'scheduled');
  }

  assert.equal(
    campaignInputSchema.safeParse({
      code: 'OVER100',
      discount: 120,
      type: 'percentage',
      minOrder: 0,
    }).success,
    false
  );

  assert.equal(
    campaignInputSchema.safeParse({
      code: 'BAD CODE!',
      discount: 15,
      type: 'fixed',
      minOrder: 50,
    }).success,
    false
  );
});

test('createCommerceOrderSchema enforces supported Ghana payment providers, positive quantities, and idempotency keys', () => {
  const validOrder = createCommerceOrderSchema.safeParse({
    customer: 'Nana Mensah',
    email: 'nana@example.com',
    phone: '0241234567',
    address: 'House 12, Oxford Street',
    area: 'Osu',
    deliveryInstructions: 'Call at the gate',
    couponCode: 'RESET20',
    paymentProvider: 'mtn_momo',
    items: [{ productId: VALID_PRODUCT_ID, quantity: 2 }],
    idempotencyKey: 'bjp_order_12345678',
  });
  assert.equal(validOrder.success, true);

  assert.equal(
    createCommerceOrderSchema.safeParse({
      customer: 'Nana Mensah',
      phone: '0241234567',
      address: 'House 12, Oxford Street',
      paymentProvider: 'unsupported_wallet',
      items: [{ productId: VALID_PRODUCT_ID, quantity: 1 }],
      idempotencyKey: 'bjp_order_12345678',
    }).success,
    false
  );

  assert.equal(
    createCommerceOrderSchema.safeParse({
      customer: 'Nana Mensah',
      phone: '0241234567',
      address: 'House 12, Oxford Street',
      paymentProvider: 'cod',
      items: [{ productId: VALID_PRODUCT_ID, quantity: 1 }],
      idempotencyKey: 'short',
    }).success,
    false
  );

  assert.equal(pricingQuoteSchema.safeParse({ items: [] }).success, false);
});

test('payment transitions and strict delivery boundary stay consistent across client and server math', () => {
  assert.equal(calculateDeliveryFee(150, 10, 150), 10);
  assert.equal(calculateDeliveryFee(150.5, 10, 150), 0);
  assert.equal(normalizePaymentStatus('paid'), 'successful');
  assert.equal(canTransitionPayment('successful', 'abandoned'), false);
  assert.equal(canTransitionPayment('pending', 'successful'), true);
  assert.equal(isActivePaymentStatus('pending'), true);
  assert.equal(
    isMutationOriginAllowed({
      origin: 'https://briellejuici.example',
      secFetchSite: 'same-origin',
      expectedOrigin: 'https://briellejuici.example',
    }),
    true
  );
  assert.equal(
    isMutationOriginAllowed({
      origin: 'https://evil.example',
      secFetchSite: 'cross-site',
      expectedOrigin: 'https://briellejuici.example',
    }),
    false
  );
});

test('all reauth-protected admin mutation views mount AdminReauthDialog and handle REAUTH_REQUIRED', () => {
  const guardedViews = [
    'src/app/admin/customers/view.tsx',
    'src/app/admin/dashboard/view.tsx',
    'src/app/admin/ledger/view.tsx',
    'src/app/admin/payments/view.tsx',
    'src/app/admin/products/view.tsx',
    'src/app/admin/settings/view.tsx',
  ];

  for (const relPath of guardedViews) {
    const source = readFileSync(resolve(process.cwd(), relPath), 'utf8');
    assert.match(source, /<AdminReauthDialog/, `${relPath} must mount <AdminReauthDialog />`);
    assert.match(
      source,
      /REAUTH_REQUIRED|isReauthRequiredResponse/,
      `${relPath} must handle REAUTH_REQUIRED responses`
    );
  }
});

test('admin shell, sidebar, scorecard contrast, confirmation dialogs, and chart fallbacks hold invariants', () => {
  const shell = readFileSync(resolve(process.cwd(), 'src/components/layout/AdminPageShell.tsx'), 'utf8');
  assert.match(shell, /bjp:admin:sidebar-collapsed/);
  assert.match(shell, /Admin Navigation/);
  assert.match(shell, /onOpenMobileMenu/);

  const sidebar = readFileSync(resolve(process.cwd(), 'src/components/layout/AdminSidebar.tsx'), 'utf8');
  assert.match(sidebar, /hidden md:flex/);
  assert.match(sidebar, /Collapse sidebar/);
  assert.match(sidebar, /Expand sidebar/);
  assert.doesNotMatch(sidebar, /toggle theme/i);

  const header = readFileSync(resolve(process.cwd(), 'src/components/layout/AdminHeader.tsx'), 'utf8');
  assert.match(header, /Open admin navigation/);
  assert.doesNotMatch(header, /toggle theme/i);

  const scorecard = readFileSync(resolve(process.cwd(), 'src/components/layout/Scorecard.tsx'), 'utf8');
  assert.doesNotMatch(scorecard, /text-white bg-neutral-100/);

  const confirmProtectedViews = [
    'src/app/admin/orders/view.tsx',
    'src/app/admin/fulfil/view.tsx',
    'src/app/admin/products/view.tsx',
    'src/app/admin/marketing/view.tsx',
    'src/app/admin/ledger/view.tsx',
    'src/app/admin/settings/view.tsx',
  ];
  for (const relPath of confirmProtectedViews) {
    const source = readFileSync(resolve(process.cwd(), relPath), 'utf8');
    assert.match(source, /<AdminConfirmDialog/, `${relPath} must use <AdminConfirmDialog />`);
    assert.doesNotMatch(source, /window\.confirm\(/, `${relPath} must avoid blocking window.confirm`);
  }

  const orders = readFileSync(resolve(process.cwd(), 'src/app/admin/orders/view.tsx'), 'utf8');
  assert.doesNotMatch(orders, /images\.unsplash\.com/);
  assert.match(orders, /Previous page/);
  assert.match(orders, /Next page/);

  const delivery = readFileSync(resolve(process.cwd(), 'src/app/admin/delivery/view.tsx'), 'utf8');
  assert.doesNotMatch(delivery, /className="[^"]*animate-in[^"]*"/);

  for (const chartView of [
    'src/app/admin/dashboard/view.tsx',
    'src/app/admin/analytics/view.tsx',
    'src/app/admin/ledger/view.tsx',
  ]) {
    const source = readFileSync(resolve(process.cwd(), chartView), 'utf8');
    assert.match(source, /AdminChartTooltip/, `${chartView} must render AdminChartTooltip`);
  }
});

test('customer product cards and detail view render Add to Cart without quantity counters', () => {
  for (const relPath of [
    'src/app/menu/view.tsx',
    'src/components/customer/ProductCard.tsx',
    'src/app/catalog/[slug]/view.tsx',
  ]) {
    const source = readFileSync(resolve(process.cwd(), relPath), 'utf8');
    assert.match(source, /<AddToCartButton/, `${relPath} must keep AddToCartButton`);
    assert.doesNotMatch(
      source,
      /Decrease quantity|Increase quantity/,
      `${relPath} must omit pre-add quantity counter buttons`
    );
  }
});
