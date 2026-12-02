import assert from 'node:assert/strict';
import test from 'node:test';
import {
  REDACTED,
  getSharedDataCollectionOptions,
  resolveSentryEnvironment,
  resolveTraceSampleRate,
  scrubSentryLog,
  scrubSentrySpan,
  scrubSentryString,
  scrubSentryValue,
} from '../src/lib/sentry/config-helpers.ts';

test('resolveTraceSampleRate defaults to 1.0 in development and 0.1 in production', () => {
  assert.equal(resolveTraceSampleRate(undefined, 'development'), 1.0);
  assert.equal(resolveTraceSampleRate('', 'development'), 1.0);
  assert.equal(resolveTraceSampleRate(undefined, 'production'), 0.1);
  assert.equal(resolveTraceSampleRate('invalid', 'production'), 0.1);
  assert.equal(resolveTraceSampleRate('2', 'production'), 0.1);
  assert.equal(resolveTraceSampleRate('-0.1', 'development'), 1.0);
  assert.equal(resolveTraceSampleRate('0.25', 'production'), 0.25);
  assert.equal(resolveTraceSampleRate('0', 'development'), 0);
});

test('resolveSentryEnvironment trims overrides and falls back cleanly', () => {
  assert.equal(resolveSentryEnvironment(' staging ', 'production'), 'staging');
  assert.equal(resolveSentryEnvironment('', 'production'), 'production');
  assert.equal(resolveSentryEnvironment(undefined, undefined), 'development');
});

test('scrubSentryString redacts secrets, tokens, emails, phones, and sensitive query parameters', () => {
  assert.equal(
    scrubSentryString('Auth header Bearer abc.def.ghi failed'),
    `Auth header Bearer ${REDACTED} failed`
  );
  assert.equal(
    scrubSentryString('Paystack sk_test_abc123 and whsec_xyz987 leaked'),
    `Paystack ${REDACTED} and ${REDACTED} leaked`
  );
  assert.equal(
    scrubSentryString('Customer jane.doe@example.com on 0244123456 or +233 54 987 6543'),
    `Customer ${REDACTED} on ${REDACTED} or ${REDACTED}`
  );
  assert.equal(
    scrubSentryString('https://brielle.test/checkout?reference=brl-123&status=ok&token=secret99'),
    `https://brielle.test/checkout?reference=${REDACTED}&status=ok&token=${REDACTED}`
  );
  assert.equal(scrubSentryString('Order BRL-000123 completed in 12ms'), 'Order BRL-000123 completed in 12ms');
});

test('scrubSentryValue redacts sensitive object keys recursively while keeping safe metadata', () => {
  const input = {
    request_id: 'req-123',
    scope: 'payments.initialize',
    authorization: 'Bearer secret',
    customer: {
      email: 'a@b.com',
      phone: '0244000000',
      address: 'Osu, Accra',
    },
    paystackSignature: 'sig_123',
    nested: {
      order_number: 'BRL-0001',
      access_token: 'tok-999',
    },
  };

  const scrubbed = scrubSentryValue(input);
  assert.equal(scrubbed.request_id, 'req-123');
  assert.equal(scrubbed.scope, 'payments.initialize');
  assert.equal(scrubbed.authorization, REDACTED);
  assert.equal(scrubbed.customer as unknown, REDACTED);
  assert.equal(scrubbed.paystackSignature, REDACTED);
  assert.equal(scrubbed.nested.order_number, 'BRL-0001');
  assert.equal(scrubbed.nested.access_token, REDACTED);
});

test('scrubSentryLog drops noisy debug logs in production and scrubs log attributes', () => {
  assert.equal(
    scrubSentryLog({ level: 'debug', message: 'Trace detail', attributes: {} }, 'production'),
    null
  );
  assert.equal(
    scrubSentryLog({ level: 'trace', message: 'Trace detail', attributes: {} }, 'production'),
    null
  );

  const prodInfo = scrubSentryLog(
    {
      level: 'info',
      message: 'Webhook failed for 0244123456',
      attributes: {
        request_id: 'req-42',
        email: 'user@example.com',
        paystack_payload: { secret: '123' },
      },
    },
    'production'
  );
  assert.ok(prodInfo);
  assert.equal(prodInfo.message, `Webhook failed for ${REDACTED}`);
  assert.equal(prodInfo.attributes?.request_id, 'req-42');
  assert.equal(prodInfo.attributes?.email, REDACTED);
  assert.equal(prodInfo.attributes?.paystack_payload, REDACTED);
});

test('scrubSentrySpan scrubs sensitive span names and attributes', () => {
  const span = scrubSentrySpan({
    trace_id: 'trace-1',
    span_id: 'span-1',
    name: 'GET /api/payments/verify?reference=brl-123&email=user@example.com',
    start_timestamp: 1,
    end_timestamp: 2,
    status: 'ok',
    is_segment: true,
    attributes: {
      'http.route': '/api/payments/verify',
      'http.request.header.authorization': 'Bearer tok',
    },
  });

  assert.equal(
    span.name,
    `GET /api/payments/verify?reference=${REDACTED}&email=${REDACTED}`
  );
  assert.equal(span.attributes['http.route'], '/api/payments/verify');
  assert.equal(span.attributes['http.request.header.authorization'], REDACTED);
});

test('getSharedDataCollectionOptions disables PII, cookies, bodies, and query data collection', () => {
  const options = getSharedDataCollectionOptions();
  assert.equal(options.userInfo, false);
  assert.equal(options.cookies, false);
  assert.deepEqual(options.httpBodies, []);
  assert.equal(options.databaseQueryData, false);
});
