import assert from 'node:assert/strict';
import test from 'node:test';
import { getMtnMoMoConfig } from '../src/lib/payments/mtn-momo-config.ts';
import { MTNMoMoProvider } from '../src/lib/payments/mtn-momo.ts';
import {
  canTransitionPayment,
  isActivePaymentStatus,
  isRetryableFailureStatus,
  normalizePaymentStatus,
} from '../src/lib/payments/payment-types.ts';
import {
  computeCallbackEventKey,
  createExternalTransactionId,
  createMtnReferenceId,
  ghsToPesewas,
  maskPhoneForDisplay,
  mtnAmountToPesewas,
  normalizeGhanaMsisdn,
  normalizeGhanaPhone,
  pesewasToGhs,
  pesewasToMtnAmount,
  rejectClientSuppliedMoneyFields,
  verifyProviderTransaction,
} from '../src/lib/payments/payment-validation.ts';

function withTempEnv(vars: Record<string, string | undefined>, fn: () => Promise<void> | void) {
  const backup: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(vars)) {
    backup[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  const restore = () => {
    for (const [k, v] of Object.entries(backup)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  try {
    const out = fn();
    if (out && typeof (out as Promise<void>).then === 'function') {
      return (out as Promise<void>).finally(restore);
    }
    restore();
    return out;
  } catch (err) {
    restore();
    throw err;
  }
}

test('GHS and MTN monetary amounts convert to integer minor units without floating point drift', () => {
  assert.equal(ghsToPesewas('127.50'), 12750);
  assert.equal(mtnAmountToPesewas('120'), 12000);
  assert.equal(mtnAmountToPesewas('0.07'), 7);
  assert.equal(pesewasToGhs(12750), '127.50');
  assert.equal(pesewasToMtnAmount(12050), '120.50');
  assert.throws(() => ghsToPesewas('12.345'));
  assert.throws(() => ghsToPesewas('-1'));
  assert.throws(() => pesewasToMtnAmount(0));
});

test('Ghanaian phone numbers normalize to MTN MSISDN (233XXXXXXXXX) and mask safely for display', () => {
  assert.equal(normalizeGhanaMsisdn('0245678901'), '233245678901');
  assert.equal(normalizeGhanaMsisdn('0545678901'), '233545678901');
  assert.equal(normalizeGhanaMsisdn('0555678901'), '233555678901');
  assert.equal(normalizeGhanaMsisdn('0595678901'), '233595678901');
  assert.equal(normalizeGhanaMsisdn('0205678901'), '233205678901');
  assert.equal(normalizeGhanaMsisdn('0505678901'), '233505678901');
  assert.equal(normalizeGhanaMsisdn('+233 24 567 8901'), '233245678901');
  assert.equal(normalizeGhanaMsisdn('00233 54 567 8901'), '233545678901');
  assert.equal(normalizeGhanaPhone('+233 24 567 8901'), '0245678901');
  assert.equal(normalizeGhanaMsisdn('12345'), null);
  assert.equal(normalizeGhanaMsisdn('0191234567'), null);
  assert.equal(normalizeGhanaMsisdn(null), null);
  assert.equal(maskPhoneForDisplay('233245678901'), '23324****901');
});

test('MTN references generate unique UUIDv4 X-Reference-Id and bounded externalTransactionId', () => {
  const ref1 = createMtnReferenceId();
  const ref2 = createMtnReferenceId();
  assert.match(ref1, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.notEqual(ref1, ref2);

  const extId = createExternalTransactionId('BRL-012345', 2);
  assert.match(extId, /^BRL-BRL-012345-A2-[0-9a-f]{6}$/);
});

test('MTN configuration validates environment boundaries and production safety gates', () => {
  const validSandbox = {
    MTN_MOMO_ENVIRONMENT: 'sandbox',
    MTN_MOMO_BASE_URL: 'https://sandbox.momodeveloper.mtn.com',
    MTN_MOMO_TARGET_ENVIRONMENT: 'sandbox',
    MTN_MOMO_COLLECTION_SUBSCRIPTION_KEY: 'sub-key-123',
    MTN_MOMO_API_USER: '11111111-1111-4111-8111-111111111111',
    MTN_MOMO_API_KEY: 'secret-api-key',
    MTN_MOMO_CURRENCY: 'EUR',
    MTN_MOMO_ALLOW_PRODUCTION: 'false',
  };

  withTempEnv(validSandbox, () => {
    const cfg = getMtnMoMoConfig();
    assert.equal(cfg.environment, 'sandbox');
    assert.equal(cfg.currency, 'EUR');
  });

  withTempEnv({ ...validSandbox, MTN_MOMO_COLLECTION_SUBSCRIPTION_KEY: '' }, () => {
    assert.throws(() => getMtnMoMoConfig(), /not configured/i);
  });

  withTempEnv({ ...validSandbox, MTN_MOMO_ENVIRONMENT: 'production', MTN_MOMO_ALLOW_PRODUCTION: 'false' }, () => {
    assert.throws(() => getMtnMoMoConfig(), /explicit MTN_MOMO_ALLOW_PRODUCTION=true/i);
  });

  withTempEnv(
    {
      ...validSandbox,
      MTN_MOMO_ENVIRONMENT: 'production',
      MTN_MOMO_ALLOW_PRODUCTION: 'true',
      MTN_MOMO_TARGET_ENVIRONMENT: 'mtnghana',
      MTN_MOMO_BASE_URL: 'https://sandbox.momodeveloper.mtn.com',
      MTN_MOMO_CURRENCY: 'GHS',
    },
    () => {
      assert.throws(() => getMtnMoMoConfig(), /cannot point to a sandbox hostname/i);
    }
  );
});

test('MTNMoMoProvider caches tokens cleanly, coalesces concurrent token fetches, sends RequestToPay headers, and verifies status', async () => {
  let tokenCalls = 0;
  let payCalls = 0;
  let statusCalls = 0;
  let capturedPayHeaders: Record<string, string> = {};

  const provider = new MTNMoMoProvider({
    configLoader: () => ({
      environment: 'sandbox',
      baseUrl: 'https://sandbox.momodeveloper.mtn.com',
      targetEnvironment: 'sandbox',
      collectionSubscriptionKey: 'sub-key',
      apiUser: '11111111-1111-4111-8111-111111111111',
      apiKey: 'api-key',
      callbackUrl: 'https://brielle.example/api/payments/mtn/callback',
      currency: 'EUR',
      timeoutMs: 5000,
      maxPollDurationSeconds: 180,
      productionAuthorized: false,
    }),
    fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = String(url);
      if (urlStr.endsWith('/collection/token/')) {
        tokenCalls += 1;
        return new Response(JSON.stringify({ access_token: `tok-${tokenCalls}`, expires_in: 3600 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.endsWith('/collection/v1_0/requesttopay')) {
        payCalls += 1;
        capturedPayHeaders = Object.fromEntries(new Headers(init?.headers).entries());
        return new Response(null, { status: 202 });
      }
      if (urlStr.includes('/collection/v1_0/requesttopay/')) {
        statusCalls += 1;
        return new Response(
          JSON.stringify({
            financialTransactionId: 'FIN-998877',
            externalId: 'BRL-ORD100-A1-abcdef',
            amount: '120.50',
            currency: 'EUR',
            payer: { partyIdType: 'MSISDN', partyId: '233245678901' },
            status: 'SUCCESSFUL',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not Found', { status: 404 });
    }) as typeof fetch,
  });

  const [t1, t2] = await Promise.all([provider.getAccessToken(), provider.getAccessToken()]);
  assert.equal(t1, t2);
  assert.equal(tokenCalls, 1);

  const ref = createMtnReferenceId();
  const rtp = await provider.requestToPay({
    referenceId: ref,
    externalId: 'BRL-ORD100-A1-abcdef',
    amountPesewas: 12050,
    currency: 'EUR',
    payerMsisdn: '233245678901',
    payerMessage: 'BRIELLE Juici Press',
    payeeNote: 'Order BRL-ORD100',
  });

  assert.equal(payCalls, 1);
  assert.equal(rtp.accepted, true);
  assert.equal(rtp.providerStatus, 'PENDING');
  assert.equal(capturedPayHeaders['x-reference-id'], ref);
  assert.equal(capturedPayHeaders['x-target-environment'], 'sandbox');
  assert.equal(capturedPayHeaders['ocp-apim-subscription-key'], 'sub-key');
  assert.equal(capturedPayHeaders['x-callback-url'], 'https://brielle.example/api/payments/mtn/callback');

  const status = await provider.getTransactionStatus(ref);
  assert.equal(statusCalls, 1);
  assert.equal(tokenCalls, 1);
  assert.equal(status.status, 'SUCCESSFUL');
  assert.equal(status.financialTransactionId, 'FIN-998877');
  assert.equal(status.amountPesewas, 12050);
});

test('payment state machine, client field rejection, and callback dedupe keys behave strictly', () => {
  assert.equal(normalizePaymentStatus('paid'), 'successful');
  assert.equal(canTransitionPayment('pending', 'successful'), true);
  assert.equal(canTransitionPayment('successful', 'failed'), false);
  assert.equal(isActivePaymentStatus('pending'), true);
  assert.equal(isRetryableFailureStatus('cancelled'), true);

  assert.match(rejectClientSuppliedMoneyFields({ amount: 100 }) ?? '', /amount/);
  assert.equal(rejectClientSuppliedMoneyFields({ orderId: 'x', phone: '024' }), null);

  const k1 = computeCallbackEventKey({
    source: 'callback',
    referenceId: '11111111-1111-4111-8111-111111111111',
    status: 'SUCCESSFUL',
    financialTransactionId: 'FIN-1',
    amount: '100.00',
    currency: 'GHS',
  });
  const k2 = computeCallbackEventKey({
    source: 'callback',
    referenceId: '11111111-1111-4111-8111-111111111111',
    status: 'SUCCESSFUL',
    financialTransactionId: 'FIN-1',
    amount: '100.00',
    currency: 'GHS',
  });
  assert.equal(k1, k2);
  assert.ok(verifyProviderTransaction !== undefined);
});
