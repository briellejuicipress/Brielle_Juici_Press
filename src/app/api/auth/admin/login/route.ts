import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getConfiguredOwnerServer } from '@/lib/auth/owner';
import { isConfiguredOwnerUser } from '@/lib/auth/owner-policy';
import { ADMIN_ROLES, hasAnyRole, type AppRole } from '@/lib/auth/roles';
import { clearAdminSessionCookie } from '@/lib/auth/admin-session';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  checkLoginProtection,
  clearLoginFailures,
  recordLoginFailure,
  verifyOptionalTurnstile,
} from '@/lib/security/login-protection';
import { hashSecurityIdentifier } from '@/lib/security/login-protection-policy';
import { resolveAdminSessionSecretMaterial } from '@/lib/auth/admin-session-policy';
import { recordSecurityAudit } from '@/lib/security/server-audit';
import { logWarn } from '@/lib/logging';

export const dynamic = 'force-dynamic';

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256),
  captchaToken: z.string().trim().max(4096).optional(),
});

const GENERIC_ERROR_MESSAGE = 'Invalid credentials or unauthorized access.';

function noStoreJson(body: unknown, status = 200, retryAfterSeconds?: number): NextResponse {
  const response = NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
      ...(retryAfterSeconds && retryAfterSeconds > 0
        ? { 'Retry-After': String(retryAfterSeconds) }
        : {}),
    },
  });
  return response;
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'auth:admin:login', 10, 300_000);
  if (limited) {
    limited.headers.set('Cache-Control', 'private, no-store');
    return limited;
  }

  if (!isSupabaseConfigured()) {
    return noStoreJson({ error: 'Authentication service is unavailable', code: 'AUTH_UNAVAILABLE' }, 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return noStoreJson({ error: GENERIC_ERROR_MESSAGE }, 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: GENERIC_ERROR_MESSAGE }, 400);
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const guard = await checkLoginProtection(request, 'admin_login', normalizedEmail);
  if (!guard.allowed) {
    await recordSecurityAudit('admin.login.rate_limited', {
      details: { cooldownSeconds: guard.retryAfterSeconds },
    });
    return noStoreJson(
      {
        error: 'Too many sign-in attempts. Please wait briefly before trying again.',
        code: 'RATE_LIMITED',
        retryAfterSeconds: guard.retryAfterSeconds,
      },
      429,
      guard.retryAfterSeconds
    );
  }

  const turnstile = await verifyOptionalTurnstile(parsed.data.captchaToken);
  if (!turnstile.ok) {
    return noStoreJson({ error: 'Verification check is required before continuing.', code: 'CAPTCHA_REQUIRED' }, 400);
  }

  const ownerState = await getConfiguredOwnerServer();
  const salt = resolveAdminSessionSecretMaterial() ?? 'bjp-audit';
  const emailHash = await hashSecurityIdentifier(normalizedEmail, salt);

  if (!ownerState.configured || ownerState.mismatch) {
    const failure = await recordLoginFailure(guard.bucketKeys, 'admin_login');
    await recordSecurityAudit('admin.login.blocked_unprovisioned', {
      details: { emailHash, mismatch: ownerState.mismatch, attempts: failure.failedAttempts },
    });
    logWarn('Admin sign-in blocked because owner is not provisioned cleanly', {
      scope: 'auth.admin.login',
      mismatch: ownerState.mismatch,
    });
    const res = noStoreJson(
      {
        error: GENERIC_ERROR_MESSAGE,
        retryAfterSeconds: failure.retryAfterSeconds,
      },
      401,
      failure.retryAfterSeconds
    );
    clearAdminSessionCookie(res);
    return res;
  }

  const supabase = await getSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin) {
    return noStoreJson({ error: 'Authentication service is unavailable', code: 'AUTH_UNAVAILABLE' }, 503);
  }

  const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password: parsed.data.password,
  });

  if (signInError || !authData.user) {
    const failure = await recordLoginFailure(guard.bucketKeys, 'admin_login');
    await recordSecurityAudit('admin.login.failed', {
      details: { emailHash, reason: 'invalid_credentials', attempts: failure.failedAttempts },
    });
    const res = noStoreJson(
      {
        error: GENERIC_ERROR_MESSAGE,
        retryAfterSeconds: failure.retryAfterSeconds,
      },
      failure.retryAfterSeconds > 0 ? 429 : 401,
      failure.retryAfterSeconds
    );
    clearAdminSessionCookie(res);
    return res;
  }

  const signedInUser = authData.user;
  const isOwner = isConfiguredOwnerUser(signedInUser.id, ownerState);

  const [{ data: profile }, { data: roleRows }] = await Promise.all([
    admin.from('profiles').select('account_status').eq('id', signedInUser.id).maybeSingle(),
    admin.from('user_roles').select('role').eq('user_id', signedInUser.id),
  ]);

  const roles: AppRole[] = (roleRows ?? []).map((row) => row.role);
  const isActive = profile?.account_status === 'active';
  const hasAdminRole = hasAnyRole(roles, ADMIN_ROLES);

  if (!isOwner || !isActive || !hasAdminRole) {
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    const failure = await recordLoginFailure(guard.bucketKeys, 'admin_login');
    await recordSecurityAudit('admin.login.unauthorized_rejected', {
      targetUserId: signedInUser.id,
      details: {
        emailHash,
        isOwner,
        isActive,
        hasAdminRole,
        attempts: failure.failedAttempts,
      },
    });
    logWarn('Unauthorized user attempted admin login', {
      scope: 'auth.admin.login',
      isOwner,
      isActive,
      hasAdminRole,
    });
    const res = noStoreJson(
      {
        error: GENERIC_ERROR_MESSAGE,
        retryAfterSeconds: failure.retryAfterSeconds,
      },
      401,
      failure.retryAfterSeconds
    );
    clearAdminSessionCookie(res);
    return res;
  }

  await clearLoginFailures(guard.bucketKeys);

  const { data: factorsData } = await supabase.auth.mfa.listFactors();
  const verifiedFactors = (factorsData?.all ?? [])
    .filter((factor) => factor.status === 'verified' && (factor.factor_type === 'totp' || factor.factor_type === 'webauthn'))
    .map((factor) => ({
      id: factor.id,
      type: factor.factor_type,
      friendlyName: factor.friendly_name ?? 'Authenticator',
    }));

  if (verifiedFactors.length === 0) {
    await recordSecurityAudit('admin.login.mfa_enrollment_required', {
      actorId: signedInUser.id,
    });
    const res = noStoreJson({
      ok: true,
      step: 'mfa_enroll',
      factors: [],
    });
    clearAdminSessionCookie(res);
    return res;
  }

  await recordSecurityAudit('admin.login.password_verified', {
    actorId: signedInUser.id,
    details: { factorCount: verifiedFactors.length },
  });

  const res = noStoreJson({
    ok: true,
    step: 'mfa_verify',
    factors: verifiedFactors,
  });
  clearAdminSessionCookie(res);
  return res;
}
