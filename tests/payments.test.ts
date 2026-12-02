import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import {
  canTransitionPayment,
  normalizePaymentStatus,
  PAYSTACK_MOBILE_MONEY_PROVIDERS,
} from '../src/lib/payments/payment-types.ts';
import {
  computeWebhookEventKey,
  createPaymentReference,
  ghsToPesewas,
  normalizeGhanaPhone,
  pesewasToGhs,
  rejectClientSuppliedMoneyFields,
  resolvePaystackProviderCode,
  verifyProviderTransaction,
} from '../src/lib/payments/payment-validation.ts';
import { verifyPaystackSignature } from '../src/lib/payments/webhook-signature.ts';

test('GHS amounts convert to integer pesewas without floating point drift', () => {
  assert.equal(ghsToPesewas('127.50'), 12750);
  assert.equal(ghsToPesewas('0.07'), 7);
  assert.equal(ghsToPesewas(15), 1500);
  assert.equal(pesewasToGhs(12750), '127.50');
  assert.throws(() => ghsToPesewas('12.345'));
  assert.throws(() => ghsToPesewas('-1'));
});

test('Ghanaian phone numbers normalize to local 10-digit format', () => {
  assert.equal(normalizeGhanaPhone('0245678901'), '0245678901');
  assert.equal(normalizeGhanaPhone('+233 24 567 8901'), '0245678901');
  assert.equal(normalizeGhanaPhone('00233545678901'), '0545678901');
  assert.equal(normalizeGhanaPhone('12345'), null);
  assert.equal(normalizeGhanaPhone(null), null);
});

test('payment references only use Paystack-safe characters', () => {
  const reference = createPaymentReference('BRL-012345');
  assert.match(reference, /^brl-[a-z0-9]+-[0-9a-f]{16}$/);
  assert.match(reference, /^[A-Za-z0-9._=-]+$/);
  assert.notEqual(reference, createPaymentReference('BRL-012345'));
});

test('mobile money providers map to Paystack provider codes', () => {
  assert.deepEqual(PAYSTACK_MOBILE_MONEY_PROVIDERS, {
    mtn_momo: 'mtn',
    telecel_cash: 'vod',
    at_money: 'atl',
  });
  assert.equal(resolvePaystackProviderCode('at_money'), 'atl');
  assert.equal(resolvePaystackProviderCode('card'), null);
});

test('payment state machine prevents downgrading settled payments', () => {
  assert.equal(normalizePaymentStatus('paid'), 'successful');
  assert.equal(canTransitionPayment('pending', 'successful'), true);
  assert.equal(canTransitionPayment('processing', 'successful'), true);
  assert.equal(canTransitionPayment('successful', 'failed'), false);
  assert.equal(canTransitionPayment('successful', 'refunded'), true);
  assert.equal(canTransitionPayment('reversed', 'successful'), false);
  assert.equal(canTransitionPayment('pending', 'pending'), true);
});

test('client-supplied money fields are rejected', () => {
  assert.deepEqual(rejectClientSuppliedMoneyFields({ amount: 100 }), ['amount']);
  assert.deepEqual(rejectClientSuppliedMoneyFields({ orderId: 'x', phone: '024' }), []);
});

test('provider verification validates reference, amount, currency, mode and metadata', () => {
  const expected = {
    reference: 'brl-brl000123-0123456789abcdef',
    orderId: 'order-1',
    orderNumber: 'BRL-000123',
    amountPesewas: 12750,
    currency: 'GHS' as const,
    mode: 'test' as const,
    customerId: 'customer-1',
  };

  const valid = {
    reference: expected.reference,
    status: 'success',
    amount: 12750,
    currency: 'GHS',
    domain: 'test',
    paid_at: '2026-11-23T10:00:00Z',
    gateway_response: 'Successful',
    metadata: { brielleReference: expected.reference, orderId: expected.orderId },
    raw: {
      reference: expected.reference,
      status: 'success',
      amount: 12750,
      currency: 'GHS',
      domain: 'test',
      paid_at: '2026-11-23T10:00:00Z',
      gateway_response: 'Successful',
      metadata: { brielleReference: expected.reference, orderId: expected.orderId },
    },
  };

  const outcome = verifyProviderTransaction(expected, valid);
  assert.equal(outcome.ok, true);
  if (outcome.ok) {
    assert.equal(outcome.status, 'successful');
    assert.equal(outcome.paidAt, '2026-11-23T10:00:00Z');
  }

  assert.equal(
    verifyProviderTransaction(expected, { ...valid, amount: 12500, raw: { ...valid.raw, amount: 12500 } }).ok,
    false
  );
  assert.equal(
    verifyProviderTransaction(expected, { ...valid, currency: 'USD', raw: { ...valid.raw, currency: 'USD' } }).ok,
    false
  );
  assert.equal(
    verifyProviderTransaction(expected, { ...valid, domain: 'live', raw: { ...valid.raw, domain: 'live' } }).ok,
    false
  );
  assert.equal(
    verifyProviderTransaction(expected, { ...valid, status: 'pay_offline', raw: { ...valid.raw, status: 'pay_offline' } }).ok,
    false
  );
  assert.equal(
    verifyProviderTransaction(expected, { ...valid, metadata: null, raw: { ...valid.raw, metadata: null } }).ok,
    false
  );
});

test('webhook event keys dedupe identical events but not status changes', () => {
  const data = { id: 123, reference: 'brl-abc', status: 'success', amount: 12750, currency: 'GHS' };
  assert.equal(computeWebhookEventKey('charge.success', data), computeWebhookEventKey('charge.success', data));
  assert.notEqual(
    computeWebhookEventKey('charge.success', data),
    computeWebhookEventKey('charge.success', { ...data, amount: 1 })
  );
});

test('current Paystack signature format verifies and rejects stale or bad signatures', () => {
  const rawBody = '{"event":"charge.success"}';
  const timestamp = Math.floor(Date.now() / 1000);
  const secret = 'whsec_test_secret';
  const signature = createHmac('sha512', secret).update(`${timestamp}.`).update(rawBody).digest('hex');
  const header = `t=${timestamp},v1=whk_test:${signature}`;
  const secrets = { webhookSecrets: [secret], secretKeys: ['sk_test_secret'] };

  const valid = verifyPaystackSignature(rawBody, { signing: header }, secrets, timestamp);
  assert.equal(valid.valid, true);
  assert.equal(valid.mode, 'signing-secret');
  assert.equal(valid.keyId, 'whk_test');

  const stale = verifyPaystackSignature(rawBody, { signing: header }, secrets, timestamp + 301);
  assert.equal(stale.valid, false);
  assert.equal(stale.reason, 'stale-timestamp');

  const bad = verifyPaystackSignature(rawBody, { signing: `t=${timestamp},v1=whk_test:${'0'.repeat(128)}` }, secrets, timestamp);
  assert.equal(bad.valid, false);
  assert.equal(bad.reason, 'invalid-signature');
});

test('new signature header invalid does not fall back to legacy header', () => {
  const rawBody = '{"event":"charge.success"}';
  const legacySignature = createHmac('sha512', 'sk_test_secret').update(rawBody).digest('hex');
  const secrets = { webhookSecrets: ['whsec_test_secret'], secretKeys: ['sk_test_secret'] };

  const legacy = verifyPaystackSignature(rawBody, { legacy: legacySignature }, secrets);
  assert.equal(legacy.valid, true);
  assert.equal(legacy.mode, 'secret-key');

  const noFallback = verifyPaystackSignature(
    rawBody,
    { signing: `t=${Math.floor(Date.now() / 1000)},v1=whk_bad:${'0'.repeat(128)}`, legacy: legacySignature },
    secrets
  );
  assert.equal(noFallback.valid, false);
  assert.equal(noFallback.reason, 'invalid-signature');
});
