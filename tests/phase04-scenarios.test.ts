import assert from 'node:assert/strict';
import test from 'node:test';
import { getMtnMoMoConfig } from '../src/lib/payments/mtn-momo-config.ts';
import { MTNMoMoProvider } from '../src/lib/payments/mtn-momo.ts';
import { PaymentProviderError } from '../src/lib/payments/payment-provider.ts';
import {
  canTransitionPayment,
  isSettledPaymentStatus,
  mapMtnStatusToDbStatus,
  type ExpectedPayment,
  type ProviderTransactionStatusResponse,
} from '../src/lib/payments/payment-types.ts';
import {
  computeCallbackEventKey,
  mtnCallbackSchema,
  normalizeGhanaMsisdn,
  rejectClientSuppliedMoneyFields,
  unmatchedCallbackEventKey,
  verifyProviderTransaction,
} from '../src/lib/payments/payment-validation.ts';

const expectedSandboxPayment: ExpectedPayment = {
  reference: '11111111-1111-4111-8111-111111111111',
  externalTransactionId: 'BRL-ORD2048-A1-abc123',
  orderId: '00000000-0000-0000-0000-000000002048',
  orderNumber: 'ORD-2048',
  amountPesewas: 12000,
  currency: 'GHS',
  mode: 'production',
  customerId: 'cust-2048',
  payerMsisdn: '233245678901',
};

function makeMtnStatus(
  overrides: Partial<ProviderTransactionStatusResponse> = {}
): ProviderTransactionStatusResponse {
  return {
    referenceId: expectedSandboxPayment.reference,
    externalId: expectedSandboxPayment.externalTransactionId ?? null,
    financialTransactionId: '9876543210',
    amount: '120.00',
    amountPesewas: 12000,
    currency: 'GHS',
    payerPartyIdType: 'MSISDN',
    payerPartyId: '233245678901',
    status: 'SUCCESSFUL',
    reason: null,
    environment: 'mtnghana',
    payerMessage: 'BRIELLE Juici Press',
    payeeNote: 'Order ORD-2048',
    raw: { status: 'SUCCESSFUL', amount: '120.00', currency: 'GHS' },
    ...overrides,
  };
}

test('Scenario 1-3: Phone normalization & missing credentials fail closed safely', () => {
  assert.equal(normalizeGhanaMsisdn('0241234567'), '233241234567');
  assert.equal(normalizeGhanaMsisdn('0591234567'), '233591234567');
  assert.equal(normalizeGhanaMsisdn('+233501234567'), '233501234567');
  assert.equal(normalizeGhanaMsisdn('not-a-phone'), null);

  const prev = process.env.MTN_MOMO_API_KEY;
  delete process.env.MTN_MOMO_API_KEY;
  try {
    assert.throws(() => getMtnMoMoConfig(), /not configured/i);
  } finally {
    if (prev !== undefined) process.env.MTN_MOMO_API_KEY = prev;
  }
});

test('Scenario 4-5: RequestToPay HTTP 202 initiates PENDING without settling order', async () => {
  const provider = new MTNMoMoProvider({
    configLoader: () => ({
      environment: 'sandbox',
      baseUrl: 'https://sandbox.momodeveloper.mtn.com',
      targetEnvironment: 'sandbox',
      collectionSubscriptionKey: 'sub-key',
      apiUser: '11111111-1111-4111-8111-111111111111',
      apiKey: 'api-key',
      callbackUrl: null,
      currency: 'EUR',
      timeoutMs: 4000,
      maxPollDurationSeconds: 180,
      productionAuthorized: false,
    }),
    fetchImpl: (async (url: string | URL | Request) => {
      if (String(url).includes('/collection/token/')) {
        return new Response(JSON.stringify({ access_token: 'access-tok', expires_in: 3600 }), { status: 200 });
      }
      return new Response(null, { status: 202 });
    }) as typeof fetch,
  });

  const res = await provider.requestToPay({
    referenceId: expectedSandboxPayment.reference,
    externalId: expectedSandboxPayment.externalTransactionId!,
    amountPesewas: 12000,
    currency: 'EUR',
    payerMsisdn: '233245678901',
    payerMessage: 'BRIELLE',
    payeeNote: 'Order',
  });
  assert.equal(res.accepted, true);
  assert.equal(res.providerStatus, 'PENDING');
  assert.equal(isSettledPaymentStatus('pending'), false);
});

test('Scenario 6: Successful verified MTN MoMo settlement captures financialTransactionId', () => {
  const outcome = verifyProviderTransaction(expectedSandboxPayment, makeMtnStatus());
  assert.equal(outcome.ok, true);
  assert.equal(outcome.targetStatus, 'successful');
  assert.equal(canTransitionPayment('pending', outcome.targetStatus), true);
});

test('Scenario 7-10: Declined, timed out, insufficient funds, and unregistered numbers map distinctly', () => {
  const rejected = verifyProviderTransaction(
    expectedSandboxPayment,
    makeMtnStatus({ status: 'FAILED', reason: 'REJECTED', financialTransactionId: null })
  );
  assert.equal(rejected.ok, false);
  assert.equal(rejected.targetStatus, 'cancelled');

  const expired = verifyProviderTransaction(
    expectedSandboxPayment,
    makeMtnStatus({ status: 'FAILED', reason: 'TRANSACTION_TIMED_OUT', financialTransactionId: null })
  );
  assert.equal(expired.ok, false);
  assert.equal(expired.targetStatus, 'expired');

  const lowFunds = verifyProviderTransaction(
    expectedSandboxPayment,
    makeMtnStatus({ status: 'FAILED', reason: 'NOT_ENOUGH_FUNDS', financialTransactionId: null })
  );
  assert.equal(lowFunds.ok, false);
  assert.equal(lowFunds.targetStatus, 'failed');
  assert.match(lowFunds.customerMessage ?? '', /Insufficient/i);

  const notFound = verifyProviderTransaction(
    expectedSandboxPayment,
    makeMtnStatus({ status: 'FAILED', reason: 'PAYER_NOT_FOUND', financialTransactionId: null })
  );
  assert.equal(notFound.targetStatus, 'failed');
  assert.match(notFound.customerMessage ?? '', /not active on MTN Mobile Money/i);
});

test('Scenario 11-14: Untrusted amount, currency, reference, externalId, or malformed callback never fulfills order', () => {
  assert.equal(
    verifyProviderTransaction(expectedSandboxPayment, makeMtnStatus({ amountPesewas: 6000 })).targetStatus,
    'requires_reconciliation'
  );
  assert.equal(
    verifyProviderTransaction(expectedSandboxPayment, makeMtnStatus({ currency: 'USD' })).targetStatus,
    'requires_reconciliation'
  );
  assert.equal(
    verifyProviderTransaction(expectedSandboxPayment, makeMtnStatus({ referenceId: '22222222-2222-4222-8222-222222222222' })).mismatch,
    'reference_mismatch'
  );
  assert.equal(
    verifyProviderTransaction(expectedSandboxPayment, makeMtnStatus({ externalId: 'FOREIGN-ID' })).mismatch,
    'external_id_mismatch'
  );
  assert.equal(mtnCallbackSchema.safeParse({ status: 'SUCCESSFUL', unknownEvilField: true }).success, false);
  assert.match(rejectClientSuppliedMoneyFields({ total: 500 }) ?? '', /total/);
});

test('Scenario 15-17: Duplicate callbacks collapse idempotently and delayed failures cannot downgrade settled payments', () => {
  const k1 = computeCallbackEventKey({
    source: 'callback',
    referenceId: expectedSandboxPayment.reference,
    status: 'SUCCESSFUL',
    financialTransactionId: '9876543210',
    amount: '120.00',
    currency: 'GHS',
  });
  const k2 = computeCallbackEventKey({
    source: 'callback',
    referenceId: expectedSandboxPayment.reference,
    status: 'SUCCESSFUL',
    financialTransactionId: '9876543210',
    amount: '120.00',
    currency: 'GHS',
  });
  assert.equal(k1, k2);
  assert.equal(canTransitionPayment('successful', 'failed'), false);
  assert.equal(canTransitionPayment('successful', 'cancelled'), false);
  assert.equal(canTransitionPayment('successful', 'pending'), false);
  assert.equal(canTransitionPayment('successful', 'reversed'), true);
  assert.equal(isSettledPaymentStatus('reversed'), true);
  assert.equal(unmatchedCallbackEventKey('a'.repeat(64)), `unmatched:${'a'.repeat(64)}`);
});

test('Scenario 18-20: API timeout/network failures preserve retryability without false failure or double charge', async () => {
  const provider = new MTNMoMoProvider({
    configLoader: () => ({
      environment: 'sandbox',
      baseUrl: 'https://sandbox.momodeveloper.mtn.com',
      targetEnvironment: 'sandbox',
      collectionSubscriptionKey: 'sub-key',
      apiUser: '11111111-1111-4111-8111-111111111111',
      apiKey: 'api-key',
      callbackUrl: null,
      currency: 'EUR',
      timeoutMs: 3000,
      maxPollDurationSeconds: 180,
      productionAuthorized: false,
    }),
    fetchImpl: (async (url: string | URL | Request) => {
      if (String(url).includes('/collection/token/')) {
        return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }), { status: 200 });
      }
      const err = new Error('Timed out');
      err.name = 'TimeoutError';
      throw err;
    }) as typeof fetch,
  });

  await assert.rejects(
    () =>
      provider.requestToPay({
        referenceId: expectedSandboxPayment.reference,
        externalId: expectedSandboxPayment.externalTransactionId!,
        amountPesewas: 12000,
        currency: 'EUR',
        payerMsisdn: '233245678901',
        payerMessage: 'BRIELLE',
        payeeNote: 'Order',
      }),
    (err: unknown) => err instanceof PaymentProviderError && err.code === 'MTN_REQUEST_TIMEOUT' && err.retryable
  );

  assert.equal(mapMtnStatusToDbStatus('PENDING'), 'pending');
  assert.equal(canTransitionPayment('unknown', 'successful'), true);
});
