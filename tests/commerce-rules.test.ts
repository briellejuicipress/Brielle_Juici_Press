import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateDeliveryFee } from '../src/lib/commerce/pricing-math.ts';
import { evaluateCouponRules, type CouponRulesInput } from '../src/lib/commerce/coupon-rules.ts';
import { pricingQuoteSchema, productInputSchema } from '../src/lib/commerce/schemas.ts';
import { calculateOrderPricing } from '../src/lib/data.ts';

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

test('demo order pricing applies coupon thresholds and guards quantities without a database', () => {
  assert.equal(calculateOrderPricing([{ name: 'Watermelon Bliss', qty: 2 }]).rawSubtotal, 70);
  assert.throws(() => calculateOrderPricing([{ name: 'Watermelon Bliss', qty: 0 }]), /Invalid item quantity/);
  assert.throws(() => calculateOrderPricing([{ name: 'No Such Juice', qty: 1 }]), /Unknown product/);

  const discounted = calculateOrderPricing([{ name: 'Green Detox', qty: 3 }], 'reset20');
  assert.equal(discounted.discount, 25.2);
  assert.equal(discounted.subtotal, 100.8);
  assert.equal(discounted.deliveryFee, 10);
  assert.equal(discounted.total, 110.8);
  assert.equal(calculateOrderPricing([{ name: 'Green Detox', qty: 5 }]).deliveryFee, 0);
});
