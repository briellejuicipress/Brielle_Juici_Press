import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateDeliveryFee } from '../src/lib/commerce/pricing-math.ts';
import { evaluateCouponRules, type CouponRulesInput } from '../src/lib/commerce/coupon-rules.ts';
import { pricingQuoteSchema, productInputSchema } from '../src/lib/commerce/schemas.ts';
import {
  CANONICAL_CATALOG_PRODUCTS,
  CHRISTMAS_FESTIVE_PACKAGES,
  DEFAULT_DELIVERY_FEE,
  DEFAULT_FREE_DELIVERY_THRESHOLD,
} from '../src/lib/commerce/catalog-constants.ts';
import { calculatePricingTotals } from '../src/lib/commerce/pricing-math.ts';

const now = Date.parse('2026-11-24T12:00:00Z');

const couponBase: CouponRulesInput = {
  isActive: true,
  expiresAt: null,
  startsAt: null,
  status: 'active',
  maxUses: null,
  usedCount: 0,
  campaignMaxUses: null,
  campaignUsesCount: 0,
  allowedCustomerIds: [],
  maxUsesPerCustomer: null,
  customerRedemptions: null,
  customerId: 'customer-1',
  subtotal: 200,
  minOrder: 100,
  now,
};

test('coupon rules accept exact date and minimum-order boundaries', () => {
  assert.equal(evaluateCouponRules(couponBase), null);
  assert.equal(evaluateCouponRules({ ...couponBase, subtotal: 100 }), null);
  assert.equal(evaluateCouponRules({ ...couponBase, subtotal: 99.99 }), 'MINIMUM_ORDER');
  assert.equal(evaluateCouponRules({ ...couponBase, startsAt: '2026-11-24T12:00:00Z' }), null);
  assert.equal(evaluateCouponRules({ ...couponBase, expiresAt: '2026-11-24T12:00:00Z' }), 'EXPIRED_COUPON');
  assert.equal(evaluateCouponRules({ ...couponBase, expiresAt: '2026-11-24T12:00:01Z' }), null);
});

test('coupon rules enforce coupon, campaign and per-customer usage limits', () => {
  assert.equal(evaluateCouponRules({ ...couponBase, maxUses: 2, usedCount: 1 }), null);
  assert.equal(evaluateCouponRules({ ...couponBase, maxUses: 2, usedCount: 2 }), 'USAGE_LIMIT');
  assert.equal(evaluateCouponRules({ ...couponBase, campaignMaxUses: 5, campaignUsesCount: 4 }), null);
  assert.equal(evaluateCouponRules({ ...couponBase, campaignMaxUses: 5, campaignUsesCount: 5 }), 'USAGE_LIMIT');
  assert.equal(
    evaluateCouponRules({ ...couponBase, maxUsesPerCustomer: 1, customerRedemptions: 0 }),
    null
  );
  assert.equal(
    evaluateCouponRules({ ...couponBase, maxUsesPerCustomer: 1, customerRedemptions: 1 }),
    'USAGE_LIMIT'
  );
  assert.equal(
    evaluateCouponRules({ ...couponBase, allowedCustomerIds: ['customer-1'] }),
    null
  );
  assert.equal(
    evaluateCouponRules({ ...couponBase, allowedCustomerIds: ['customer-2'] }),
    'CUSTOMER_INELIGIBLE'
  );
});

test('delivery fee rules stay free at zero and above the threshold', () => {
  assert.equal(calculateDeliveryFee(0, 10, 150), 0);
  assert.equal(calculateDeliveryFee(150, 10, 150), 10);
  assert.equal(calculateDeliveryFee(150.01, 10, 150), 0);
});

test('commerce schemas guard inventory stock, quantities and product references', () => {
  const product = {
    name: 'Juice',
    slug: 'juice',
    category: 'Classic',
    price: 20,
    stock: 0,
    nutrition: { calories: 1, carbs: 1, protein: 0, fat: 0 },
  };
  const productId = '123e4567-e89b-42d3-a456-426614174000';

  assert.equal(productInputSchema.safeParse(product).success, true);
  assert.equal(productInputSchema.safeParse({ ...product, stock: -1 }).success, false);
  assert.equal(productInputSchema.safeParse({ ...product, stock: 1.5 }).success, false);
  assert.equal(pricingQuoteSchema.safeParse({ items: [{ productId, quantity: 1 }] }).success, true);
  assert.equal(pricingQuoteSchema.safeParse({ items: [{ productId, quantity: 0 }] }).success, false);
  assert.equal(pricingQuoteSchema.safeParse({ items: [{ productId, quantity: 101 }] }).success, false);
  assert.equal(pricingQuoteSchema.safeParse({ items: [{ productId: 'bad-id', quantity: 1 }] }).success, false);
});

test('canonical catalog pricing applies delivery thresholds without mock product tables', () => {
  const coolTropics = CANONICAL_CATALOG_PRODUCTS.find((p) => p.slug === 'cool-tropics');
  const gingerZing = CANONICAL_CATALOG_PRODUCTS.find((p) => p.slug === 'ginger-zing');
  assert.ok(coolTropics && gingerZing);
  assert.equal(coolTropics.rating, 0);
  assert.equal(coolTropics.reviews, 0);

  const twoBottles = calculatePricingTotals({
    subtotal: coolTropics.price * 2,
    discount: 0,
    deliveryFee: DEFAULT_DELIVERY_FEE,
    freeDeliveryThreshold: DEFAULT_FREE_DELIVERY_THRESHOLD,
  });
  assert.equal(twoBottles.subtotal, 40);
  assert.equal(twoBottles.deliveryFee, DEFAULT_DELIVERY_FEE);
  assert.equal(twoBottles.total, 50);

  const freeShippingOrder = calculatePricingTotals({
    subtotal: gingerZing.price * 8,
    discount: 0,
    deliveryFee: DEFAULT_DELIVERY_FEE,
    freeDeliveryThreshold: DEFAULT_FREE_DELIVERY_THRESHOLD,
  });
  assert.equal(freeShippingOrder.deliveryFee, 0);
  assert.equal(freeShippingOrder.total, 160);
});

test('Christmas festive packages define expected pricing, 350ml bottle counts, and free Accra delivery', () => {
  assert.deepEqual(
    CHRISTMAS_FESTIVE_PACKAGES.map((pkg) => ({
      name: pkg.name,
      slug: pkg.slug,
      category: pkg.category,
      price: pkg.price,
      subtitle: pkg.subtitle,
    })),
    [
      {
        name: 'THE ROYAL BOX',
        slug: 'the-royal-box',
        category: 'Packages',
        price: 1499,
        subtitle: '60 × 350ml Bottles',
      },
      {
        name: 'THE GOLDEN BOX',
        slug: 'the-golden-box',
        category: 'Packages',
        price: 999,
        subtitle: '40 × 350ml Bottles',
      },
      {
        name: 'THE FESTIVE BOX',
        slug: 'the-festive-box',
        category: 'Packages',
        price: 599,
        subtitle: '24 × 350ml Bottles',
      },
    ]
  );

  for (const pkg of CHRISTMAS_FESTIVE_PACKAGES) {
    assert.equal(productInputSchema.safeParse(pkg).success, true);
    const totals = calculatePricingTotals({
      subtotal: pkg.price,
      discount: 0,
      deliveryFee: DEFAULT_DELIVERY_FEE,
      freeDeliveryThreshold: DEFAULT_FREE_DELIVERY_THRESHOLD,
    });
    assert.equal(totals.deliveryFee, 0);
    assert.equal(totals.total, pkg.price);
  }
});
