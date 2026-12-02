import assert from 'node:assert/strict';
import test from 'node:test';
import { unmatchedWebhookEventKey } from '../src/lib/payments/payment-validation.ts';
import { isSettledPaymentStatus } from '../src/lib/payments/payment-types.ts';
import { evaluateCouponRules, type CouponRulesInput } from '../src/lib/commerce/coupon-rules.ts';
import { clientIdentifier } from '../src/lib/security/client-identity.ts';

function request(headers: Record<string, string>) {
  const normalized = Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value])
  );
  return {
    headers: {
      get: (name: string) => normalized[name.toLowerCase()] ?? null,
    },
  };
}

test('unmatched webhook events never claim the normal event key', () => {
  const bodyHash = 'a'.repeat(64);
  const unmatched = unmatchedWebhookEventKey(bodyHash);
  assert.equal(unmatched, `unmatched:${bodyHash}`);
  assert.notEqual(unmatched, 'charge.success|123|brl-1|success|1000|GHS');
  assert.equal(unmatchedWebhookEventKey('b'.repeat(600)).length, 500);
});

test('settled payment statuses are recognized consistently', () => {
  assert.equal(isSettledPaymentStatus('successful'), true);
  assert.equal(isSettledPaymentStatus('paid'), true);
  assert.equal(isSettledPaymentStatus('reversed'), true);
  assert.equal(isSettledPaymentStatus('refunded'), true);
  assert.equal(isSettledPaymentStatus('pending'), false);
  assert.equal(isSettledPaymentStatus('failed'), false);
  assert.equal(isSettledPaymentStatus(null), false);
});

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
  now: Date.parse('2026-11-24T12:00:00Z'),
};

test('coupon rules accept an eligible customer and reject every mismatch', () => {
  assert.equal(evaluateCouponRules(couponBase), null);
  assert.equal(evaluateCouponRules({ ...couponBase, isActive: false }), 'INACTIVE_COUPON');
  assert.equal(
    evaluateCouponRules({ ...couponBase, expiresAt: '2026-11-24T11:59:59Z' }),
    'EXPIRED_COUPON'
  );
  assert.equal(
    evaluateCouponRules({ ...couponBase, startsAt: '2026-11-25T00:00:00Z' }),
    'CAMPAIGN_UNAVAILABLE'
  );
  assert.equal(evaluateCouponRules({ ...couponBase, status: 'paused' }), 'CAMPAIGN_UNAVAILABLE');
  assert.equal(evaluateCouponRules({ ...couponBase, maxUses: 10, usedCount: 10 }), 'USAGE_LIMIT');
  assert.equal(
    evaluateCouponRules({ ...couponBase, campaignMaxUses: 50, campaignUsesCount: 50 }),
    'USAGE_LIMIT'
  );
  assert.equal(
    evaluateCouponRules({ ...couponBase, allowedCustomerIds: ['customer-2'] }),
    'CUSTOMER_INELIGIBLE'
  );
  assert.equal(
    evaluateCouponRules({
      ...couponBase,
      maxUsesPerCustomer: 1,
      customerRedemptions: 1,
    }),
    'USAGE_LIMIT'
  );
  assert.equal(evaluateCouponRules({ ...couponBase, subtotal: 99 }), 'MINIMUM_ORDER');
});

test('rate limit identity ignores spoofed proxy headers by default', () => {
  const trustedHeader = process.env.RATE_LIMIT_TRUSTED_HEADER;
  const trustProxy = process.env.RATE_LIMIT_TRUST_PROXY;
  delete process.env.RATE_LIMIT_TRUSTED_HEADER;
  delete process.env.RATE_LIMIT_TRUST_PROXY;

  try {
    assert.equal(clientIdentifier(request({ 'x-forwarded-for': '203.0.113.9' })), 'anonymous');
    assert.equal(clientIdentifier(request({ 'x-real-ip': '203.0.113.9' })), 'anonymous');

    const tokenClient = clientIdentifier(request({ authorization: 'Bearer super-secret-token' }));
    assert.match(tokenClient, /^token:[0-9a-f]{32}$/);
    assert.ok(!tokenClient.includes('super-secret-token'));
  } finally {
    if (trustedHeader === undefined) delete process.env.RATE_LIMIT_TRUSTED_HEADER;
    else process.env.RATE_LIMIT_TRUSTED_HEADER = trustedHeader;
    if (trustProxy === undefined) delete process.env.RATE_LIMIT_TRUST_PROXY;
    else process.env.RATE_LIMIT_TRUST_PROXY = trustProxy;
  }
});

test('rate limit identity uses only explicitly trusted proxy headers', () => {
  const trustedHeader = process.env.RATE_LIMIT_TRUSTED_HEADER;
  const trustProxy = process.env.RATE_LIMIT_TRUST_PROXY;
  process.env.RATE_LIMIT_TRUSTED_HEADER = 'cf-connecting-ip';
  delete process.env.RATE_LIMIT_TRUST_PROXY;

  try {
    assert.equal(
      clientIdentifier(request({ 'cf-connecting-ip': '203.0.113.9', 'x-forwarded-for': '198.51.100.4' })),
      'ip:203.0.113.9'
    );
    process.env.RATE_LIMIT_TRUSTED_HEADER = '';
    process.env.RATE_LIMIT_TRUST_PROXY = 'true';
    assert.equal(clientIdentifier(request({ 'x-forwarded-for': '198.51.100.4, 10.0.0.1' })), 'ip:198.51.100.4');
  } finally {
    if (trustedHeader === undefined) delete process.env.RATE_LIMIT_TRUSTED_HEADER;
    else process.env.RATE_LIMIT_TRUSTED_HEADER = trustedHeader;
    if (trustProxy === undefined) delete process.env.RATE_LIMIT_TRUST_PROXY;
    else process.env.RATE_LIMIT_TRUST_PROXY = trustProxy;
  }
});
