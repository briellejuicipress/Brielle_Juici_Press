import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateDeliveryFee,
  calculateDiscount,
  calculatePricingTotals,
  calculateSubtotal,
  roundMoney,
} from '../src/lib/commerce/pricing-math.ts';

test('roundMoney rounds monetary values to two decimals', () => {
  assert.equal(roundMoney(10.126), 10.13);
  assert.equal(roundMoney(10.124), 10.12);
  assert.equal(roundMoney(0), 0);
  assert.equal(roundMoney(-1.126), -1.13);
});

test('calculateSubtotal rounds each price before multiplying and accumulating', () => {
  assert.equal(calculateSubtotal([]), 0);
  assert.equal(
    calculateSubtotal([
      { price: 10.125, quantity: 2 },
      { price: 4.99, quantity: 3 },
    ]),
    35.23
  );
});

test('calculateSubtotal guards zero, negative and fractional quantities', () => {
  assert.equal(
    calculateSubtotal([
      { price: 10, quantity: 0 },
      { price: 10, quantity: -2 },
      { price: 10, quantity: Number.NaN },
      { price: 10, quantity: 2.9 },
    ]),
    20
  );
});

test('calculateDiscount applies percentage discounts with rounding', () => {
  assert.equal(calculateDiscount({ subtotal: 200, type: 'percentage', discount: 15, caps: [] }), 30);
  assert.equal(calculateDiscount({ subtotal: 33.33, type: 'percentage', discount: 10, caps: [] }), 3.33);
});

test('calculateDiscount applies fixed discounts and the lowest active cap', () => {
  assert.equal(calculateDiscount({ subtotal: 200, type: 'fixed', discount: 35, caps: [] }), 35);
  assert.equal(
    calculateDiscount({ subtotal: 500, type: 'percentage', discount: 20, caps: [40, 60] }),
    40
  );
  assert.equal(
    calculateDiscount({ subtotal: 500, type: 'percentage', discount: 20, caps: [null, 200] }),
    100
  );
  assert.equal(calculateDiscount({ subtotal: 100, type: 'fixed', discount: 300, caps: [] }), 100);
  assert.equal(calculateDiscount({ subtotal: 0, type: 'fixed', discount: 10, caps: [] }), 0);
});

test('calculateDeliveryFee uses the strict greater-than free-delivery boundary', () => {
  assert.equal(calculateDeliveryFee(0, 10, 150), 0);
  assert.equal(calculateDeliveryFee(-5, 10, 150), 0);
  assert.equal(calculateDeliveryFee(149.99, 10, 150), 10);
  assert.equal(calculateDeliveryFee(150, 10, 150), 10);
  assert.equal(calculateDeliveryFee(150.01, 10, 150), 0);
});

test('calculatePricingTotals derives a non-negative subtotal, fee and total', () => {
  assert.deepEqual(
    calculatePricingTotals({ subtotal: 149.99, discount: 0, deliveryFee: 10, freeDeliveryThreshold: 150 }),
    { subtotal: 149.99, deliveryFee: 10, total: 159.99 }
  );
  assert.deepEqual(
    calculatePricingTotals({ subtotal: 160, discount: 10, deliveryFee: 10, freeDeliveryThreshold: 150 }),
    { subtotal: 150, deliveryFee: 10, total: 160 }
  );
  assert.deepEqual(
    calculatePricingTotals({ subtotal: 20, discount: 30, deliveryFee: 10, freeDeliveryThreshold: 150 }),
    { subtotal: 0, deliveryFee: 0, total: 0 }
  );
});
