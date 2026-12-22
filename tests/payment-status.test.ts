import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canTransitionPayment,
  isActivePaymentStatus,
  isRetryableFailureStatus,
  isSettledPaymentStatus,
  LIFECYCLE_STATES,
  mapMtnStatusToDbStatus,
  normalizePaymentStatus,
  PAYMENT_STATUSES,
  resolveMtnFailureMapping,
  toLifecycleState,
  type ExpectedPayment,
  type ProviderTransactionStatusResponse,
} from '../src/lib/payments/payment-types.ts';
import { verifyProviderTransaction } from '../src/lib/payments/payment-validation.ts';

test('normalizePaymentStatus maps all current MTN statuses and legacy paid alias strictly', () => {
  for (const status of PAYMENT_STATUSES) {
    assert.equal(normalizePaymentStatus(status), status);
  }
  assert.equal(normalizePaymentStatus('paid'), 'successful');
  assert.equal(normalizePaymentStatus('settled'), 'successful');
  assert.equal(normalizePaymentStatus('timeout'), 'expired');
  assert.equal(normalizePaymentStatus('canceled'), 'cancelled');
  assert.equal(normalizePaymentStatus(''), null);
  assert.equal(normalizePaymentStatus('PAID'), null);
  assert.equal(normalizePaymentStatus(null), null);
  assert.equal(normalizePaymentStatus(undefined), null);
});

test('lifecycle states and allowed transitions protect settled records and allow valid forward paths', () => {
  assert.ok(LIFECYCLE_STATES.includes('CREATED'));
  assert.ok(LIFECYCLE_STATES.includes('REQUIRES_RECONCILIATION'));
  assert.equal(toLifecycleState('successful'), 'SUCCESSFUL');
  assert.equal(toLifecycleState('pending'), 'PENDING');
  assert.equal(toLifecycleState('expired'), 'EXPIRED');

  assert.equal(canTransitionPayment('created', 'initiating'), true);
  assert.equal(canTransitionPayment('initiating', 'pending'), true);
  assert.equal(canTransitionPayment('pending', 'successful'), true);
  assert.equal(canTransitionPayment('successful', 'failed'), false);
  assert.equal(canTransitionPayment('successful', 'pending'), false);
  assert.equal(canTransitionPayment('successful', 'reversed'), true);
  assert.equal(canTransitionPayment('successful', 'refunded'), true);
  assert.equal(canTransitionPayment('reversed', 'successful'), false);
  assert.equal(canTransitionPayment('refunded', 'pending'), false);
  assert.equal(canTransitionPayment('failed', 'pending'), false);
  assert.equal(canTransitionPayment('failed', 'requires_reconciliation'), true);
  assert.equal(canTransitionPayment('unknown', 'pending'), true);
  assert.equal(canTransitionPayment('unrecognized_status', 'pending'), false);
  assert.equal(canTransitionPayment('pending', null), false);
});

test('status predicates identify settled, active, and retryable failure states accurately', () => {
  assert.equal(isSettledPaymentStatus('successful'), true);
  assert.equal(isSettledPaymentStatus('paid'), true);
  assert.equal(isSettledPaymentStatus('reversed'), true);
  assert.equal(isSettledPaymentStatus('refunded'), true);
  assert.equal(isSettledPaymentStatus('pending'), false);
  assert.equal(isSettledPaymentStatus('expired'), false);

  assert.equal(isActivePaymentStatus('initiating'), true);
  assert.equal(isActivePaymentStatus('pending'), true);
  assert.equal(isActivePaymentStatus('failed'), false);

  assert.equal(isRetryableFailureStatus('failed'), true);
  assert.equal(isRetryableFailureStatus('cancelled'), true);
  assert.equal(isRetryableFailureStatus('expired'), true);
  assert.equal(isRetryableFailureStatus('pending'), false);
});

test('MTN provider status and reason codes map accurately without hallucinating success', () => {
  assert.equal(mapMtnStatusToDbStatus('SUCCESSFUL'), 'successful');
  assert.equal(mapMtnStatusToDbStatus('PENDING'), 'pending');
  assert.equal(mapMtnStatusToDbStatus('FAILED', 'REJECTED'), 'cancelled');
  assert.equal(mapMtnStatusToDbStatus('FAILED', 'EXPIRED'), 'expired');
  assert.equal(mapMtnStatusToDbStatus('FAILED', 'TRANSACTION_TIMED_OUT'), 'expired');
  assert.equal(mapMtnStatusToDbStatus('FAILED', 'NOT_ENOUGH_FUNDS'), 'failed');
  assert.equal(mapMtnStatusToDbStatus('FAILED', 'PAYER_NOT_FOUND'), 'failed');
  assert.equal(mapMtnStatusToDbStatus('UNEXPECTED_STATE'), 'unknown');

  assert.match(resolveMtnFailureMapping('NOT_ENOUGH_FUNDS').customerMessage, /Insufficient/i);
  assert.match(resolveMtnFailureMapping('REJECTED').customerMessage, /declined/i);
});

test('verifyProviderTransaction rejects unknown MTN status or mismatches cleanly', () => {
  const expected: ExpectedPayment = {
    reference: '11111111-1111-4111-8111-111111111111',
    externalTransactionId: 'BRL-000123-A1-abcdef',
    orderId: 'order-1',
    orderNumber: 'BRL-000123',
    amountPesewas: 12750,
    currency: 'GHS',
    mode: 'production',
    customerId: 'customer-1',
  };

  const makeTx = (overrides: Partial<ProviderTransactionStatusResponse>): ProviderTransactionStatusResponse => ({
    referenceId: expected.reference,
    externalId: expected.externalTransactionId ?? null,
    financialTransactionId: 'FIN-123',
    amount: '127.50',
    amountPesewas: 12750,
    currency: 'GHS',
    payerPartyIdType: 'MSISDN',
    payerPartyId: '233245678901',
    status: 'SUCCESSFUL',
    reason: null,
    environment: 'mtnghana',
    payerMessage: 'BRIELLE',
    payeeNote: 'Order',
    raw: {},
    ...overrides,
  });

  assert.equal(verifyProviderTransaction(expected, makeTx({})).ok, true);
  assert.equal(verifyProviderTransaction(expected, makeTx({ status: 'WEIRD_STATE' })).targetStatus, 'unknown');
  assert.equal(verifyProviderTransaction(expected, makeTx({ currency: 'USD' })).mismatch, 'currency_mismatch');
  assert.equal(verifyProviderTransaction(expected, makeTx({ amountPesewas: 5000 })).mismatch, 'amount_mismatch');
});
