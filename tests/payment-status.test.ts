import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canTransitionPayment,
  HANDLED_WEBHOOK_EVENTS,
  isSettledPaymentStatus,
  LEGACY_PAYMENT_STATUS,
  normalizePaymentStatus,
  PAYMENT_STATUSES,
  type ExpectedPayment,
} from '../src/lib/payments/payment-types.ts';
import {
  deriveEventState,
  providerStatusToState,
  verifyProviderTransaction,
} from '../src/lib/payments/payment-validation.ts';

test('normalizePaymentStatus maps current statuses and the legacy paid alias only', () => {
  for (const status of PAYMENT_STATUSES) {
    assert.equal(normalizePaymentStatus(status), status);
  }
  assert.equal(LEGACY_PAYMENT_STATUS, 'paid');
  assert.equal(normalizePaymentStatus('paid'), 'successful');
  assert.equal(normalizePaymentStatus('settled'), null);
  assert.equal(normalizePaymentStatus('PAID'), null);
  assert.equal(normalizePaymentStatus(''), null);
  assert.equal(normalizePaymentStatus(null), null);
  assert.equal(normalizePaymentStatus(undefined), null);
});

test('canTransitionPayment allows forward settlement but blocks downgrades and terminal exits', () => {
  assert.equal(canTransitionPayment('pending', 'processing'), true);
  assert.equal(canTransitionPayment('pending', 'successful'), true);
  assert.equal(canTransitionPayment('processing', 'pending'), false);
  assert.equal(canTransitionPayment('successful', 'failed'), false);
  assert.equal(canTransitionPayment('successful', 'reversed'), true);
  assert.equal(canTransitionPayment('successful', 'refunded'), true);
  assert.equal(canTransitionPayment('reversed', 'successful'), false);
  assert.equal(canTransitionPayment('refunded', 'pending'), false);
  assert.equal(canTransitionPayment('failed', 'pending'), true);
  assert.equal(canTransitionPayment('abandoned', 'processing'), true);
  assert.equal(canTransitionPayment('paid', 'successful'), true);
  assert.equal(canTransitionPayment('successful', 'successful'), true);
  assert.equal(canTransitionPayment('unknown', 'pending'), false);
  assert.equal(canTransitionPayment('pending', null), false);
});

test('isSettledPaymentStatus recognizes successful, reversed and refunded only', () => {
  assert.equal(isSettledPaymentStatus('successful'), true);
  assert.equal(isSettledPaymentStatus('paid'), true);
  assert.equal(isSettledPaymentStatus('reversed'), true);
  assert.equal(isSettledPaymentStatus('refunded'), true);
  assert.equal(isSettledPaymentStatus('pending'), false);
  assert.equal(isSettledPaymentStatus('processing'), false);
  assert.equal(isSettledPaymentStatus('failed'), false);
  assert.equal(isSettledPaymentStatus('abandoned'), false);
  assert.equal(isSettledPaymentStatus('settled'), false);
});

test('provider status mapping covers current aliases without inventing settled or paid statuses', () => {
  assert.equal(providerStatusToState('success'), 'successful');
  assert.equal(providerStatusToState('SUCCESS'), 'successful');
  assert.equal(providerStatusToState('failed'), 'failed');
  assert.equal(providerStatusToState('timeout'), 'failed');
  assert.equal(providerStatusToState('abandoned'), 'abandoned');
  assert.equal(providerStatusToState('reversed'), 'reversed');
  for (const status of ['pending', 'ongoing', 'processing', 'queued', 'pay_offline']) {
    assert.equal(providerStatusToState(status), 'processing');
  }
  assert.equal(providerStatusToState('settled'), null);
  assert.equal(providerStatusToState('paid'), null);
  assert.equal(providerStatusToState('unknown'), null);
});

test('deriveEventState settles refund events and ignores repeat success events', () => {
  const transaction = { reference: 'brl-e2e', status: 'success', raw: { status: 'success' } };
  const params = { ...transaction, amount: 1000, currency: 'GHS' };

  assert.deepEqual(deriveEventState('pending', 'refund.processed', params), { status: 'refunded' });
  assert.deepEqual(deriveEventState('successful', 'charge.dispute.create', params), { status: 'refunded' });
  assert.deepEqual(deriveEventState('pending', 'charge.success', params), { status: 'successful' });
  assert.deepEqual(deriveEventState('successful', 'charge.success', params), {
    status: null,
    reason: 'ALREADY_SETTLED',
  });
  assert.deepEqual(deriveEventState('paid', 'charge.success', params), {
    status: null,
    reason: 'ALREADY_SETTLED',
  });
  assert.deepEqual(deriveEventState('pending', 'charge.failed', params), {
    status: null,
    reason: 'UNSUPPORTED_EVENT',
  });
  assert.deepEqual([...HANDLED_WEBHOOK_EVENTS], ['charge.success', 'refund.processed', 'charge.dispute.create']);
});

test('provider verification rejects unsettled aliases settled and paid', () => {
  const expected: ExpectedPayment = {
    reference: 'brl-e2e-0123456789abcdef',
    orderId: 'order-1',
    orderNumber: 'BRL-000123',
    amountPesewas: 12750,
    currency: 'GHS',
    mode: 'test',
    customerId: 'customer-1',
  };

  const transaction = (status: string) => ({
    reference: expected.reference,
    status,
    amount: expected.amountPesewas,
    currency: expected.currency,
    domain: expected.mode,
    metadata: { brielleReference: expected.reference, orderId: expected.orderId },
    raw: {
      reference: expected.reference,
      status,
      amount: expected.amountPesewas,
      currency: expected.currency,
      domain: expected.mode,
      metadata: { brielleReference: expected.reference, orderId: expected.orderId },
    },
  });

  assert.equal(verifyProviderTransaction(expected, transaction('success')).ok, true);
  assert.deepEqual(verifyProviderTransaction(expected, transaction('settled')), {
    ok: false,
    reason: 'UNKNOWN_STATUS',
  });
  assert.deepEqual(verifyProviderTransaction(expected, transaction('paid')), {
    ok: false,
    reason: 'UNKNOWN_STATUS',
  });
});
