import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isSettledDisplayStatus,
  normalizeDisplayPaymentStatus,
  paymentMethodFromDisplay,
} from '../src/lib/payments/payment-view.ts';

test('payment display status normalizes provider aliases', () => {
  assert.equal(normalizeDisplayPaymentStatus('successful'), 'successful');
  assert.equal(normalizeDisplayPaymentStatus('paid'), 'successful');
  assert.equal(normalizeDisplayPaymentStatus('SETTLED'), 'successful');
  assert.equal(normalizeDisplayPaymentStatus('failed'), 'failed');
});

test('settled display statuses include successful, reversed and refunded', () => {
  assert.equal(isSettledDisplayStatus('paid'), true);
  assert.equal(isSettledDisplayStatus('refunded'), true);
  assert.equal(isSettledDisplayStatus('pending'), false);
});

test('payment method resolves both raw providers and display labels', () => {
  assert.equal(paymentMethodFromDisplay('Cash on Delivery'), 'cod');
  assert.equal(paymentMethodFromDisplay('MTN Mobile Money'), 'mtn_momo');
  assert.equal(paymentMethodFromDisplay('card'), 'card');
});
