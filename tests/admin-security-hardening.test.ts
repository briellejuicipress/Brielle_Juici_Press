import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  evaluatePasswordStrength,
  generateStrongPassword,
  PASSWORD_MIN_LENGTH,
} from '../src/lib/auth/password-policy.ts';
import {
  isConfiguredOwnerUser,
  normalizeUuid,
  resolveConfiguredOwnerFromSources,
} from '../src/lib/auth/owner-policy.ts';
import {
  ADMIN_REAUTH_WINDOW_MS,
  ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS,
  ADMIN_SESSION_IDLE_TIMEOUT_MS,
  evaluateAdminSessionTiming,
  resolveAdminSessionSecretMaterial,
  signAdminSessionToken,
  verifyAdminSessionToken,
} from '../src/lib/auth/admin-session-policy.ts';
import {
  getAdminRoutePermission,
  isAdminLoginPath,
  isProtectedAdminPath,
} from '../src/lib/auth/route-permissions.ts';
import {
  computeBackoffSeconds,
  evaluateLockoutRecord,
  LOGIN_LOCKOUT_MAX_SECONDS,
} from '../src/lib/security/login-protection-policy.ts';

const OWNER_UUID = '11111111-2222-4333-8444-555555555555';
const OTHER_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const SECRET_MATERIAL = 'test-server-only-hmac-secret-material-123456';

function readWorkspaceFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
}

test('single-owner resolution fails closed on missing, invalid, or mismatched UUIDs', () => {
  const unconfigured = resolveConfiguredOwnerFromSources({});
  assert.equal(unconfigured.configured, false);
  assert.equal(unconfigured.ownerUserId, null);
  assert.equal(isConfiguredOwnerUser(OWNER_UUID, unconfigured), false);

  const invalidEnv = resolveConfiguredOwnerFromSources({ envOwnerId: 'not-a-uuid' });
  assert.equal(invalidEnv.configured, false);
  assert.equal(invalidEnv.mismatch, true);
  assert.equal(isConfiguredOwnerUser(OWNER_UUID, invalidEnv), false);

  const mismatch = resolveConfiguredOwnerFromSources({
    envOwnerId: OWNER_UUID,
    dbOwnerId: OTHER_UUID,
  });
  assert.equal(mismatch.configured, false);
  assert.equal(mismatch.mismatch, true);
  assert.equal(isConfiguredOwnerUser(OWNER_UUID, mismatch), false);
  assert.equal(isConfiguredOwnerUser(OTHER_UUID, mismatch), false);

  const envOnly = resolveConfiguredOwnerFromSources({
    envOwnerId: ` ${OWNER_UUID.toUpperCase()} `,
  });
  assert.equal(envOnly.configured, true);
  assert.equal(envOnly.mismatch, false);
  assert.equal(envOnly.source, 'env');
  assert.equal(isConfiguredOwnerUser(OWNER_UUID, envOnly), true);
  assert.equal(isConfiguredOwnerUser(OTHER_UUID, envOnly), false);
  assert.equal(normalizeUuid(null), null);

  const bothMatch = resolveConfiguredOwnerFromSources({
    envOwnerId: OWNER_UUID,
    dbOwnerId: OWNER_UUID.toUpperCase(),
  });
  assert.equal(bothMatch.configured, true);
  assert.equal(bothMatch.source, 'both');
  assert.equal(isConfiguredOwnerUser(OWNER_UUID, bothMatch), true);
  assert.equal(isConfiguredOwnerUser(OTHER_UUID, bothMatch), false);
});

test('password strength checks enforce complexity, weak-pattern denial, and context exclusion', () => {
  assert.equal(PASSWORD_MIN_LENGTH, 12);

  const short = evaluatePasswordStrength('Ab1!short');
  assert.equal(short.isCompliant, false);
  assert.ok(short.score <= 2);

  const missingSymbol = evaluatePasswordStrength('StrongAlpha1234');
  assert.equal(missingSymbol.isCompliant, false);

  const brandWord = evaluatePasswordStrength('BriellePress2026!');
  assert.equal(brandWord.isCompliant, false);

  const sequential = evaluatePasswordStrength('SuperAbcd!56789');
  assert.equal(sequential.isCompliant, false);

  const repetitive = evaluatePasswordStrength('ValidPassaaaa99!');
  assert.equal(repetitive.isCompliant, false);

  const personal = evaluatePasswordStrength('KwameCustom#2026!', {
    email: 'kwame@example.com',
    fullName: 'Kwame Asante',
  });
  assert.equal(personal.isCompliant, false);

  const strong = evaluatePasswordStrength('K9!mP4$vL8@qR2#w');
  assert.equal(strong.isCompliant, true);
  assert.equal(strong.score, 4);
  assert.equal(strong.label, 'Strong');
});

test('generateStrongPassword produces compliant, non-repeating high-entropy passwords', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 40; i += 1) {
    const pw = generateStrongPassword(20);
    assert.equal(pw.length, 20);
    const check = evaluatePasswordStrength(pw);
    assert.equal(check.isCompliant, true);
    assert.equal(check.score, 4);
    seen.add(pw);
  }
  assert.equal(seen.size, 40);
});

test('admin session token signing rejects tampered payloads, wrong secrets, and expired windows', async () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  const claims = {
    v: 1 as const,
    sid: '22222222-3333-4444-8555-666666666666',
    uid: OWNER_UUID,
    epoch: 2,
    iat: now,
    lat: now,
    reauthAt: now,
    exp: now + ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS,
  };

  const token = await signAdminSessionToken(claims, SECRET_MATERIAL);
  assert.ok(token);

  const verified = await verifyAdminSessionToken(token, SECRET_MATERIAL, now + 1000);
  assert.ok(verified);
  assert.equal(verified.uid, OWNER_UUID);
  assert.equal(verified.epoch, 2);

  const [payload, sig] = token.split('.');
  const tamperedPayload = `${Buffer.from(JSON.stringify({ ...claims, uid: OTHER_UUID })).toString('base64url')}.${sig}`;
  assert.equal(await verifyAdminSessionToken(tamperedPayload, SECRET_MATERIAL, now + 1000), null);
  assert.equal(await verifyAdminSessionToken(`${payload}.tampered`, SECRET_MATERIAL, now + 1000), null);
  assert.equal(await verifyAdminSessionToken(token, 'different-secret-material-xyz', now + 1000), null);
  assert.equal(
    await verifyAdminSessionToken(token, SECRET_MATERIAL, now + ADMIN_SESSION_IDLE_TIMEOUT_MS + 1000),
    null
  );

  assert.equal(resolveAdminSessionSecretMaterial({} as NodeJS.ProcessEnv), null);
  assert.equal(
    resolveAdminSessionSecretMaterial({ ADMIN_SESSION_SECRET: 'a'.repeat(32) } as unknown as NodeJS.ProcessEnv),
    'a'.repeat(32)
  );
});

test('admin session timing enforces idle timeout, absolute timeout, revocation, epoch, and reauth window', () => {
  const start = Date.parse('2026-12-01T08:00:00Z');
  const base = {
    revokedAt: null,
    sessionEpoch: 1,
    expectedEpoch: 1,
    createdAtMs: start,
    lastActiveAtMs: start,
    reauthAtMs: start,
    expiresAtMs: start + ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS,
  };

  const fresh = evaluateAdminSessionTiming(base, start + 60_000);
  assert.deepEqual(fresh, { valid: true, reason: 'ok', reauthFresh: true });

  const staleReauth = evaluateAdminSessionTiming(
    { ...base, lastActiveAtMs: start + ADMIN_REAUTH_WINDOW_MS + 1000 },
    start + ADMIN_REAUTH_WINDOW_MS + 2000
  );
  assert.deepEqual(staleReauth, { valid: true, reason: 'ok', reauthFresh: false });

  const idleExpired = evaluateAdminSessionTiming(base, start + ADMIN_SESSION_IDLE_TIMEOUT_MS + 1);
  assert.equal(idleExpired.valid, false);
  assert.equal(idleExpired.reason, 'idle_timeout');

  const absExpired = evaluateAdminSessionTiming(
    { ...base, lastActiveAtMs: start + ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS - 1000 },
    start + ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS
  );
  assert.equal(absExpired.valid, false);
  assert.equal(absExpired.reason, 'session_expired');

  const epochMismatch = evaluateAdminSessionTiming({ ...base, expectedEpoch: 2 }, start + 1000);
  assert.equal(epochMismatch.valid, false);
  assert.equal(epochMismatch.reason, 'epoch_mismatch');

  const revoked = evaluateAdminSessionTiming({ ...base, revokedAt: new Date(start + 500).toISOString() }, start + 1000);
  assert.equal(revoked.valid, false);
  assert.equal(revoked.reason, 'revoked');
});

test('brute-force protection applies bounded backoff without permanent owner lockout DoS', () => {
  assert.equal(computeBackoffSeconds(1), 0);
  assert.equal(computeBackoffSeconds(2), 0);
  assert.equal(computeBackoffSeconds(3), 2);
  assert.equal(computeBackoffSeconds(5), 15);
  assert.equal(computeBackoffSeconds(6), 60);
  assert.equal(computeBackoffSeconds(999), LOGIN_LOCKOUT_MAX_SECONDS);
  assert.equal(LOGIN_LOCKOUT_MAX_SECONDS, 300);

  const now = Date.parse('2026-12-01T12:00:00Z');
  const locked = evaluateLockoutRecord(
    { failedAttempts: 5, lastFailedAtMs: now - 5_000, lockedUntilMs: now + 10_000 },
    now
  );
  assert.equal(locked.allowed, false);
  assert.equal(locked.retryAfterSeconds, 10);
  assert.equal(locked.anomalyDetected, true);

  const decayed = evaluateLockoutRecord(
    { failedAttempts: 10, lastFailedAtMs: now - 31 * 60 * 1000, lockedUntilMs: now - 1000 },
    now
  );
  assert.equal(decayed.allowed, true);
  assert.equal(decayed.failedAttempts, 0);
});

test('route permission mapping isolates /admin/login while protecting console routes', () => {
  assert.equal(isAdminLoginPath('/admin/login'), true);
  assert.equal(isProtectedAdminPath('/admin/login'), false);
  assert.equal(getAdminRoutePermission('/admin/login'), null);
  assert.equal(isProtectedAdminPath('/admin'), true);
  assert.equal(isProtectedAdminPath('/admin/settings'), true);
  assert.equal(getAdminRoutePermission('/admin/settings'), 'settings.manage');
});

test('repository security invariants: no client owner exposure, server guards intact, admin APIs hardened', () => {
  const proxyCode = readWorkspaceFile('src/proxy.ts');
  assert.match(proxyCode, /isAdminLoginPath/);
  assert.match(proxyCode, /isProtectedAdminPath/);
  assert.match(proxyCode, /mfaVerified/);
  assert.match(proxyCode, /redirectToAdminLogin/);
  assert.match(proxyCode, /isMutationOriginAllowed/);

  const adminLayout = readWorkspaceFile('src/app/admin/layout.tsx');
  assert.match(adminLayout, /requireOwner/);

  const apiAuth = readWorkspaceFile('src/lib/api-auth.ts');
  assert.match(apiAuth, /verifyAdminSession/);
  assert.match(apiAuth, /REAUTH_REQUIRED/);
  assert.match(apiAuth, /MFA_REQUIRED/);

  const srcFiles = [
    'src/app/admin/login/view.tsx',
    'src/app/login/page.tsx',
    'src/app/account/page.tsx',
    'src/components/auth/CustomerAuthForm.tsx',
    'src/lib/auth/auth-context.tsx',
  ];
  for (const rel of srcFiles) {
    const content = readWorkspaceFile(rel);
    assert.ok(!content.includes('NEXT_PUBLIC_APP_OWNER'), `${rel} must not reference NEXT_PUBLIC_APP_OWNER`);
    assert.ok(!content.includes('SUPABASE_SERVICE_ROLE_KEY'), `${rel} must not reference SUPABASE_SERVICE_ROLE_KEY`);
    assert.ok(!content.includes('demoUser'), `${rel} must not include demo user fallback bypasses`);
  }
});
