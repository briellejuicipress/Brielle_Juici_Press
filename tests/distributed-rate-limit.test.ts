import assert from 'node:assert/strict';
import test from 'node:test';
import type { NextRequest } from 'next/server';
import { evaluateRateLimit, rateLimit, rateLimitKey } from '../src/lib/security/rate-limit.ts';

const ENV_KEYS = [
  'NODE_ENV',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'RATE_LIMIT_TRUSTED_HEADER',
  'RATE_LIMIT_TRUST_PROXY',
] as const;

type EnvKey = (typeof ENV_KEYS)[number];

const mutableEnv = process.env as Record<string, string | undefined>;

function snapshotEnv(): Map<EnvKey, string | undefined> {
  return new Map(ENV_KEYS.map((key) => [key, mutableEnv[key]]));
}

function clearEnv(): void {
  for (const key of ENV_KEYS) delete mutableEnv[key];
}

function restoreEnv(snapshot: Map<EnvKey, string | undefined>): void {
  for (const [key, value] of snapshot) {
    if (value === undefined) delete mutableEnv[key];
    else mutableEnv[key] = value;
  }
}

function request(headers: Record<string, string> = {}): NextRequest {
  const normalized = Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value])
  );
  return {
    headers: {
      get: (name: string) => normalized[name.toLowerCase()] ?? null,
    },
  } as unknown as NextRequest;
}

test('rate limit decision math tracks remaining and retryAfter', () => {
  const now = Date.parse('2026-11-25T12:00:00Z');
  const first = evaluateRateLimit(null, 3, 60_000, now);

  assert.deepEqual(first.decision, {
    allowed: true,
    limit: 3,
    remaining: 2,
    retryAfter: 0,
    resetAt: now + 60_000,
  });
  assert.deepEqual(first.counter, { count: 1, resetAt: now + 60_000 });

  const secondAllowed = evaluateRateLimit(first.counter, 3, 60_000, now);
  assert.equal(secondAllowed.decision.allowed, true);
  assert.equal(secondAllowed.decision.remaining, 1);

  const lastAllowed = evaluateRateLimit(secondAllowed.counter, 3, 60_000, now);
  assert.equal(lastAllowed.decision.allowed, true);
  assert.equal(lastAllowed.decision.remaining, 0);

  const blocked = evaluateRateLimit(lastAllowed.counter, 3, 60_000, now);
  assert.equal(blocked.decision.allowed, false);
  assert.equal(blocked.decision.remaining, 0);
  assert.equal(blocked.decision.retryAfter, 60);

  const nearReset = evaluateRateLimit({ count: 1, resetAt: now + 1_500 }, 1, 60_000, now);
  assert.equal(nearReset.decision.allowed, false);
  assert.equal(nearReset.decision.retryAfter, 2);
});

test('rate limit window resets at the aligned boundary', () => {
  const now = Date.parse('2026-11-25T12:00:30Z');
  const stale = { count: 99, resetAt: now };
  const reset = evaluateRateLimit(stale, 2, 60_000, now);

  assert.equal(reset.decision.allowed, true);
  assert.equal(reset.decision.remaining, 1);
  assert.deepEqual(reset.counter, { count: 1, resetAt: now + 30_000 });
});

test('local fallback separates identities and scopes without a datastore', async () => {
  const snapshot = snapshotEnv();
  clearEnv();
  mutableEnv.NODE_ENV = 'development';
  const scope = `test:local:${Date.now()}`;

  try {
    const firstIdentity = request({ authorization: 'Bearer token-a' });
    const secondIdentity = request({ authorization: 'Bearer token-b' });

    assert.notEqual(
      rateLimitKey(scope, 'token:a'),
      rateLimitKey(scope, 'token:b')
    );
    assert.notEqual(
      rateLimitKey(scope, 'token:a'),
      rateLimitKey(`${scope}:other`, 'token:a')
    );

    assert.equal(await rateLimit(firstIdentity, scope, 1, 60_000), null);

    const blocked = await rateLimit(firstIdentity, scope, 1, 60_000);
    assert.ok(blocked);
    assert.equal(blocked.status, 429);
    const retryAfter = Number(blocked.headers.get('Retry-After'));
    assert.ok(retryAfter >= 1 && retryAfter <= 60);
    assert.equal(blocked.headers.get('x-rate-limit-limit'), '1');
    assert.equal(blocked.headers.get('x-rate-limit-remaining'), '0');
    assert.ok(blocked.headers.get('x-rate-limit-reset'));

    assert.equal(await rateLimit(secondIdentity, scope, 1, 60_000), null);
    assert.equal(await rateLimit(firstIdentity, `${scope}:other`, 1, 60_000), null);
  } finally {
    restoreEnv(snapshot);
  }
});

test('production fails closed when Supabase is not configured', async () => {
  const snapshot = snapshotEnv();
  clearEnv();
  mutableEnv.NODE_ENV = 'production';

  try {
    const response = await rateLimit(request(), `test:closed:${Date.now()}`, 5, 60_000);

    assert.ok(response);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('Retry-After'), '1');
    assert.equal(response.headers.get('x-rate-limit-remaining'), '0');
  } finally {
    restoreEnv(snapshot);
  }
});
