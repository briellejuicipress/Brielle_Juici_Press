import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { getSupabaseEnvironment } from '@/lib/supabase/config';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { evaluatePasswordStrength } from '@/lib/auth/password-policy';
import { invalidateOwnerSessionsServer } from '@/lib/auth/owner';
import {
  applyAdminSessionCookie,
  createAdminSessionRecord,
} from '@/lib/auth/admin-session';
import { rateLimit } from '@/lib/security/rate-limit';
import { recordSecurityAudit } from '@/lib/security/server-audit';
import { logWarn } from '@/lib/logging';

export const dynamic = 'force-dynamic';

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(256),
  newPassword: z.string().min(12).max(256),
});

function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store, no-cache, must-revalidate' },
  });
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'auth:admin:password', 5, 300_000);
  if (limited) {
    limited.headers.set('Cache-Control', 'private, no-store');
    return limited;
  }

  const auth = await authorizeApi({ requireOwner: true, requireRecentReauth: true });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return noStoreJson({ error: 'Invalid password update payload.' }, 400);
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: 'Password must be at least 12 characters.' }, 400);
  }

  const strength = evaluatePasswordStrength(parsed.data.newPassword, {
    email: auth.user.email ?? undefined,
  });
  if (!strength.isCompliant) {
    return noStoreJson(
      { error: strength.failedRules[0] ?? 'Choose a stronger password.' },
      400
    );
  }

  const env = getSupabaseEnvironment();
  const admin = createSupabaseAdminClient();
  const email = auth.user.email;
  if (!env.isConfigured || !admin || !email) {
    return noStoreJson({ error: 'Password service unavailable.' }, 503);
  }

  const checker = createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: verifyData, error: verifyError } = await checker.auth.signInWithPassword({
    email,
    password: parsed.data.currentPassword,
  });
  if (verifyError || verifyData.user?.id !== auth.userId) {
    return noStoreJson({ error: 'Current password verification failed.' }, 401);
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(auth.userId, {
    password: parsed.data.newPassword,
  });
  if (updateError) {
    logWarn('Owner password rotation failed', { scope: 'auth.admin.password' });
    return noStoreJson({ error: 'Unable to update password.' }, 400);
  }

  const nextEpoch = await invalidateOwnerSessionsServer(auth.userId, 'password_changed');
  const nextSession = await createAdminSessionRecord({
    userId: auth.userId,
    sessionEpoch: nextEpoch,
    request,
  });

  await recordSecurityAudit('admin.password.changed', {
    actorId: auth.userId,
    details: { invalidatedPriorSessions: true, sessionEpoch: nextEpoch },
  });

  const response = noStoreJson({ ok: true });
  if (nextSession) {
    applyAdminSessionCookie(response, nextSession.token, nextSession.session.expiresAtMs);
  }
  return response;
}
