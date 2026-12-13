import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { verifyConfiguredOwnerUser } from '@/lib/auth/owner';
import { ADMIN_ROLES, hasAnyRole } from '@/lib/auth/roles';
import { applyAdminSessionCookie, createAdminSessionRecord } from '@/lib/auth/admin-session';
import { safeRedirectPath } from '@/lib/auth/safe-redirect';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  checkLoginProtection,
  clearLoginFailures,
  recordLoginFailure,
} from '@/lib/security/login-protection';
import { recordSecurityAudit } from '@/lib/security/server-audit';
import { logInfo, logWarn } from '@/lib/logging';

export const dynamic = 'force-dynamic';

const verifyMfaSchema = z.object({
  factorId: z.string().uuid(),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit verification code'),
  next: z.string().max(300).optional(),
});

function noStoreJson(body: unknown, status = 200, retryAfterSeconds?: number): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
      ...(retryAfterSeconds && retryAfterSeconds > 0
        ? { 'Retry-After': String(retryAfterSeconds) }
        : {}),
    },
  });
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'auth:admin:mfa:verify', 10, 300_000);
  if (limited) {
    limited.headers.set('Cache-Control', 'private, no-store');
    return limited;
  }

  if (!isSupabaseConfigured()) {
    return noStoreJson({ error: 'Authentication service is unavailable' }, 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return noStoreJson({ error: 'Invalid verification request.' }, 400);
  }

  const parsed = verifyMfaSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: 'Enter a valid 6-digit authenticator code.' }, 400);
  }

  const supabase = await getSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin) {
    return noStoreJson({ error: 'Authentication service is unavailable' }, 503);
  }

  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) {
    return noStoreJson({ error: 'Primary authentication session expired. Please sign in again.' }, 401);
  }

  const ownerCheck = await verifyConfiguredOwnerUser(user.id);
  const [{ data: profile }, { data: roleRows }] = await Promise.all([
    admin.from('profiles').select('account_status').eq('id', user.id).maybeSingle(),
    admin.from('user_roles').select('role').eq('user_id', user.id),
  ]);

  const roles = (roleRows ?? []).map((row) => row.role);
  if (
    !ownerCheck.state.configured ||
    ownerCheck.state.mismatch ||
    !ownerCheck.ok ||
    profile?.account_status !== 'active' ||
    !hasAnyRole(roles, ADMIN_ROLES)
  ) {
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    await recordSecurityAudit('admin.mfa.unauthorized_rejected', { targetUserId: user.id });
    return noStoreJson({ error: 'Unauthorized access.' }, 403);
  }

  const guard = await checkLoginProtection(request, 'admin_mfa', user.id);
  if (!guard.allowed) {
    return noStoreJson(
      {
        error: 'Too many verification attempts. Please wait before trying again.',
        code: 'RATE_LIMITED',
        retryAfterSeconds: guard.retryAfterSeconds,
      },
      429,
      guard.retryAfterSeconds
    );
  }

  const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
    factorId: parsed.data.factorId,
    code: parsed.data.code,
  });

  if (verifyError) {
    const failure = await recordLoginFailure(guard.bucketKeys, 'admin_mfa');
    await recordSecurityAudit('admin.mfa.failed', {
      actorId: user.id,
      details: { attempts: failure.failedAttempts },
    });
    logWarn('Admin MFA challenge failed', {
      scope: 'auth.admin.mfa',
      attempts: failure.failedAttempts,
    });
    return noStoreJson(
      {
        error: 'Invalid or expired authenticator code.',
        retryAfterSeconds: failure.retryAfterSeconds,
      },
      failure.retryAfterSeconds > 0 ? 429 : 401,
      failure.retryAfterSeconds
    );
  }

  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aalData?.currentLevel !== 'aal2') {
    return noStoreJson({ error: 'Authenticator assurance level could not be upgraded.' }, 403);
  }

  await clearLoginFailures(guard.bucketKeys);

  const created = await createAdminSessionRecord({
    userId: user.id,
    sessionEpoch: ownerCheck.state.sessionEpoch,
    request,
  });
  if (!created) {
    return noStoreJson({ error: 'Unable to establish secure admin session.' }, 503);
  }

  await recordSecurityAudit('admin.login.success', {
    actorId: user.id,
    details: { aal: 'aal2', sessionId: created.session.id },
  });
  logInfo('Owner admin AAL2 session established', {
    scope: 'auth.admin.login',
    sessionId: created.session.id,
  });

  const redirectTo = safeRedirectPath(parsed.data.next, '/admin/dashboard');
  const safeAdminRedirect =
    redirectTo.startsWith('/admin') && !redirectTo.startsWith('/admin/login')
      ? redirectTo
      : '/admin/dashboard';

  const response = noStoreJson({
    ok: true,
    redirectTo: safeAdminRedirect,
  });
  applyAdminSessionCookie(response, created.token, created.session.expiresAtMs);
  return response;
}
