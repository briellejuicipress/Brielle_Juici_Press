import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import {
  canTransitionPayment,
  isSettledPaymentStatus,
  normalizePaymentStatus,
  type ExpectedPayment,
  type ProviderTransaction,
} from '../src/lib/payments/payment-types.ts';
import {
  computeWebhookEventKey,
  deriveEventState,
  ghsToPesewas,
  providerStatusToState,
  verifyProviderTransaction,
} from '../src/lib/payments/payment-validation.ts';
import { verifyPaystackSignature } from '../src/lib/payments/webhook-signature.ts';

// Reusable fixtures for testing Phase 04 financial scenarios
const defaultExpected: ExpectedPayment = {
  reference: 'brl-ord1048-0123456789abcdef',
  orderId: '00000000-0000-0000-0000-000000001048',
  orderNumber: 'ORD-1048',
  amountPesewas: 12000, // GH₵ 120.00
  currency: 'GHS',
  mode: 'test',
  customerId: 'cust-123',
};

const baseSuccessfulTransaction: ProviderTransaction = {
  reference: defaultExpected.reference,
  status: 'success',
  amount: 12000,
  currency: 'GHS',
  domain: 'test',
  channel: 'card',
  gatewayResponse: 'Successful',
  paidAt: '2026-11-27T10:00:00.000Z',
  metadata: {
    brielleReference: defaultExpected.reference,
    orderId: defaultExpected.orderId,
  },
  raw: {
    reference: defaultExpected.reference,
    status: 'success',
    amount: 12000,
    currency: 'GHS',
    domain: 'test',
    metadata: {
      brielleReference: defaultExpected.reference,
      orderId: defaultExpected.orderId,
    },
  },
};

// Scenario 1: Successful card payment
test('Scenario 1: Successful card payment verifies authoritative amount, reference, currency, and mode', () => {
  const outcome = verifyProviderTransaction(defaultExpected, baseSuccessfulTransaction);
  assert.equal(outcome.ok, true);
  if (outcome.ok) {
    assert.equal(outcome.status, 'successful');
    assert.equal(outcome.providerStatus, 'success');
    assert.equal(outcome.providerReference, defaultExpected.reference);
    assert.equal(canTransitionPayment('pending', outcome.status), true);
  }
});

// Scenario 2: Failed payment
test('Scenario 2: Failed payment is correctly recognized and does NOT mark order as successful', () => {
  const failedTx: ProviderTransaction = {
    ...baseSuccessfulTransaction,
    status: 'failed',
    gatewayResponse: 'Declined: Insufficient Funds',
    raw: { ...baseSuccessfulTransaction.raw, status: 'failed' },
  };

  const outcome = verifyProviderTransaction(defaultExpected, failedTx);
  assert.equal(outcome.ok, false);
  if (!outcome.ok) {
    assert.equal(outcome.reason, 'UNSUCCESSFUL');
  }

  const mappedState = providerStatusToState(failedTx.status);
  assert.equal(mappedState, 'failed');
  assert.equal(canTransitionPayment('pending', mappedState!), true);
  // An order cannot be fulfilled when payment state is 'failed'
  assert.notEqual(mappedState, 'successful');
});

// Scenario 3: Abandoned checkout
test('Scenario 3: Abandoned checkout maps to abandoned status and preserves unfulfilled order', () => {
  const abandonedTx: ProviderTransaction = {
    ...baseSuccessfulTransaction,
    status: 'abandoned',
    raw: { ...baseSuccessfulTransaction.raw, status: 'abandoned' },
  };

  const outcome = verifyProviderTransaction(defaultExpected, abandonedTx);
  assert.equal(outcome.ok, false);
  const mappedState = providerStatusToState(abandonedTx.status);
  assert.equal(mappedState, 'abandoned');
  // Order remains unpaid/unfulfilled
  assert.equal(isSettledPaymentStatus(mappedState!), false);
});

// Scenario 4: Pending Mobile Money authorization (e.g. pay_offline)
test('Scenario 4: Pending Mobile Money authorization (pay_offline) does NOT fulfill order', () => {
  const pendingMoMoTx: ProviderTransaction = {
    ...baseSuccessfulTransaction,
    status: 'pay_offline',
    channel: 'mobile_money',
    raw: { ...baseSuccessfulTransaction.raw, status: 'pay_offline' },
  };

  const outcome = verifyProviderTransaction(defaultExpected, pendingMoMoTx);
  // pay_offline is NOT a completed transaction; must NOT pass as ok
  assert.equal(outcome.ok, false);
  const state = providerStatusToState(pendingMoMoTx.status);
  assert.equal(state, 'processing');
  // Order cannot be fulfilled while processing
  assert.equal(isSettledPaymentStatus(state!), false);
});

// Scenario 5: Successful Mobile Money authorization
test('Scenario 5: Successful Mobile Money authorization verifies and fulfills order', () => {
  const successMoMoTx: ProviderTransaction = {
    ...baseSuccessfulTransaction,
    channel: 'mobile_money',
    gatewayResponse: 'Approved by MoMo Subscriber',
  };

  const outcome = verifyProviderTransaction(defaultExpected, successMoMoTx);
  assert.equal(outcome.ok, true);
  if (outcome.ok) {
    assert.equal(outcome.status, 'successful');
    assert.equal(canTransitionPayment('processing', outcome.status), true);
  }
});

// Scenario 6: Duplicate webhook
test('Scenario 6: Duplicate webhook event keys are strictly identical for deduplication', () => {
  const webhookData = {
    id: 998877,
    reference: defaultExpected.reference,
    amount: 12000,
    currency: 'GHS',
    status: 'success',
    paid_at: '2026-11-27T10:00:00Z',
  };

  const key1 = computeWebhookEventKey('charge.success', webhookData);
  const key2 = computeWebhookEventKey('charge.success', webhookData);
  assert.equal(key1, key2);

  // If repeat charge.success arrives for an already settled payment, deriveEventState returns ALREADY_SETTLED
  const derived = deriveEventState('successful', 'charge.success', baseSuccessfulTransaction);
  assert.equal(derived.status, null);
  assert.equal(derived.reason, 'ALREADY_SETTLED');
});

// Scenario 7: Invalid webhook signature
test('Scenario 7: Invalid webhook signature is rejected with constant-time security', () => {
  const rawBody = Buffer.from(JSON.stringify({ event: 'charge.success', data: { reference: defaultExpected.reference } }));
  const secrets = { webhookSecrets: ['whsec_valid_secret_key_123'], secretKeys: ['sk_test_valid_secret'] };
  const timestamp = Math.floor(Date.now() / 1000);

  // Valid signature
  const validHmac = createHmac('sha512', 'whsec_valid_secret_key_123').update(`${timestamp}.`).update(rawBody).digest('hex');
  const validHeader = `t=${timestamp},v1=whk_prod:${validHmac}`;
  const validResult = verifyPaystackSignature(rawBody, { signing: validHeader }, secrets, timestamp);
  assert.equal(validResult.valid, true);

  // Tampered payload with valid header
  const tamperedBody = Buffer.from(JSON.stringify({ event: 'charge.success', data: { amount: 1 } }));
  const tamperedResult = verifyPaystackSignature(tamperedBody, { signing: validHeader }, secrets, timestamp);
  assert.equal(tamperedResult.valid, false);
  assert.equal(tamperedResult.reason, 'invalid-signature');

  // Bad signature string
  const badHeader = `t=${timestamp},v1=whk_prod:${'0'.repeat(128)}`;
  const badResult = verifyPaystackSignature(rawBody, { signing: badHeader }, secrets, timestamp);
  assert.equal(badResult.valid, false);
  assert.equal(badResult.reason, 'invalid-signature');
});

// Scenario 8: Incorrect transaction amount
test('Scenario 8: Incorrect transaction amount is rejected and prevents order fulfillment', () => {
  const wrongAmountTx: ProviderTransaction = {
    ...baseSuccessfulTransaction,
    amount: 6000, // Attempted to pay 60 GHS instead of 120 GHS
    raw: { ...baseSuccessfulTransaction.raw, amount: 6000 },
  };

  const outcome = verifyProviderTransaction(defaultExpected, wrongAmountTx);
  assert.equal(outcome.ok, false);
  if (!outcome.ok) {
    assert.equal(outcome.reason, 'AMOUNT_MISMATCH');
  }
});

// Scenario 9: Incorrect currency
test('Scenario 9: Incorrect currency (e.g. USD instead of GHS) is rejected', () => {
  const wrongCurrencyTx: ProviderTransaction = {
    ...baseSuccessfulTransaction,
    currency: 'USD',
    raw: { ...baseSuccessfulTransaction.raw, currency: 'USD' },
  };

  const outcome = verifyProviderTransaction(defaultExpected, wrongCurrencyTx);
  assert.equal(outcome.ok, false);
  if (!outcome.ok) {
    assert.equal(outcome.reason, 'CURRENCY_MISMATCH');
  }
});

// Scenario 10: Unknown transaction reference
test('Scenario 10: Provider transaction with mismatched reference is rejected', () => {
  const mismatchedRefTx: ProviderTransaction = {
    ...baseSuccessfulTransaction,
    reference: 'brl-unknown-reference-999',
    raw: { ...baseSuccessfulTransaction.raw, reference: 'brl-unknown-reference-999' },
  };

  const outcome = verifyProviderTransaction(defaultExpected, mismatchedRefTx);
  assert.equal(outcome.ok, false);
  if (!outcome.ok) {
    assert.equal(outcome.reason, 'REFERENCE_MISMATCH');
  }
});

// Scenario 11: Delayed webhook / stale event
test('Scenario 11: Delayed webhook cannot downgrade an already verified successful payment', () => {
  // An older event arriving late trying to move from 'successful' back to 'pending' or 'failed'
  assert.equal(canTransitionPayment('successful', 'pending'), false);
  assert.equal(canTransitionPayment('successful', 'failed'), false);
  assert.equal(canTransitionPayment('successful', 'abandoned'), false);
  assert.equal(canTransitionPayment('successful', 'processing'), false);
});

// Scenario 12: Reversed payment
test('Scenario 12: Reversed or refunded payment transitions properly and is recognized as settled', () => {
  assert.equal(canTransitionPayment('successful', 'reversed'), true);
  assert.equal(canTransitionPayment('successful', 'refunded'), true);
  assert.equal(isSettledPaymentStatus('reversed'), true);
  assert.equal(isSettledPaymentStatus('refunded'), true);
  // Reversed payments cannot be transitioned back to successful
  assert.equal(canTransitionPayment('reversed', 'successful'), false);
});

// Scenario 13: Repeated verification request
test('Scenario 13: Repeated verification request returns already settled without double fulfillment', () => {
  const derived = deriveEventState('successful', 'charge.success', baseSuccessfulTransaction);
  assert.equal(derived.status, null);
  assert.equal(derived.reason, 'ALREADY_SETTLED');
  assert.equal(isSettledPaymentStatus('successful'), true);
});

// Scenario 14: Customer returning before payment completion
test('Scenario 14: Customer returning before payment completion remains pending/processing and unfulfilled', () => {
  const pendingTx: ProviderTransaction = {
    ...baseSuccessfulTransaction,
    status: 'pending',
    raw: { ...baseSuccessfulTransaction.raw, status: 'pending' },
  };

  const outcome = verifyProviderTransaction(defaultExpected, pendingTx);
  assert.equal(outcome.ok, false);
  const state = providerStatusToState(pendingTx.status);
  assert.equal(state, 'processing');
  assert.equal(isSettledPaymentStatus(state!), false);
  // Payment is not marked successful simply because customer returned to the site
  assert.notEqual(state, 'successful');
});
