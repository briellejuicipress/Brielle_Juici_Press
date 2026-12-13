import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseEnvironment } from '@/lib/supabase/config';
import { verifyAdminSession } from '@/lib/auth/get-current-user';
import { applyAdminSessionCookie, refreshAdminSessionReauth } from '@/lib/auth/admin-session';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  checkLoginProtection,
  clearLoginFailures,
  recordLoginFailure,
} from '@/lib/security/login-protection';
import { recordSecurityAudit } from '@/lib/security/server-audit';

export const dynamic = 'force-dynamic';

const reauthSchema = z.union([
  z.object({
    method: z.literal('password'),
    password: z.string().min(1).max(256),
  }),
  z.object({
    method: z.literal('totp'),
    code: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit code'),
    factorId: z.string().uuid().optional(),
  }),
]);

function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store, no-cache, must-revalidate' },
  });
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'auth:admin:reauth', 10, 300_000);
  if (limited) {
    limited.headers.set('Cache-Control', 'private, no-store');
    return limited;
  }

  const verification = await verifyAdminSession({ touchActivity: true });
  if (!verification.ok) {
    return noStoreJson({ error: 'Administrator session is invalid or expired.' }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return noStoreJson({ error: 'Invalid verification request.' }, 400);
  }

  const parsed = reauthSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: 'Invalid verification credentials.' }, 400);
  }

  const user = verification.context.user;
  const guard = await checkLoginProtection(request, 'admin_mfa', `reauth:${user.id}`);
  if (!guard.allowed) {
    return noStoreJson(
      { error: 'Too many verification attempts. Please wait before trying again.' },
      429
    );
  }

  if (parsed.data.method === 'password') {
    const env = getSupabaseEnvironment();
    const email = user.email;
    if (!env.isConfigured || !email) {
      return noStoreJson({ error: 'Verification service unavailable.' }, 503);
    }

    const checker = createClient(env.url, env.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await checker.auth.signInWithPassword({
      email,
      password: parsed.data.password,
    });

    if (error || data.user?.id !== user.id) {
      await recordLoginFailure(guard.bucketKeys, 'admin_mfa');
      await recordSecurityAudit('admin.reauth.failed', {
        actorId: user.id,
        details: { method: 'password' },
      });
      return noStoreJson({ error: 'Verification failed. Check your password and try again.' }, 401);
    }
  } else {
    const supabase = await getSupabaseServerClient();
    if (!supabase) return noStoreJson({ error: 'Verification service unavailable.' }, 503);

    let factorId = parsed.data.factorId;
    if (!factorId) {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      factorId = factors?.totp?.find((f) => f.status === 'verified')?.id;
    }
    if (!factorId) {
      return noStoreJson({ error: 'No verified authenticator factor is available.' }, 400);
    }

    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: parsed.data.code,
    });
    if (error) {
      await recordLoginFailure(guard.bucketKeys, 'admin_mfa');
      await recordSecurityAudit('admin.reauth.failed', {
        actorId: user.id,
        details: { method: 'totp' },
      });
      return noStoreJson({ error: 'Invalid authenticator code.' }, 401);
    }
  }

  await clearLoginFailures(guard.bucketKeys);

  const refreshed = await refreshAdminSessionReauth(verification.session.id, user.id);
  if (!refreshed) {
    return noStoreJson({ error: 'Unable to refresh verification timestamp.' }, 503);
  }

  await recordSecurityAudit('admin.reauth.verified', {
    actorId: user.id,
    details: { method: parsed.data.method, sessionId: verification.session.id },
  });

  const response = noStoreJson({ ok: true });
  applyAdminSessionCookie(response, refreshed.token, refreshed.expiresAtMs);
  return response;
}
