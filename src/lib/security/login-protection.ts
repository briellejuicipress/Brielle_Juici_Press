import 'server-only';
import type { NextRequest } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { resolveAdminSessionSecretMaterial } from '@/lib/auth/admin-session-policy';
import { clientIdentifier } from '@/lib/security/client-identity';
import { logWarn } from '@/lib/logging';
import {
  LOGIN_ANOMALY_ALERT_THRESHOLD,
  LOGIN_FAILURE_DECAY_WINDOW_MS,
  LOGIN_LOCKOUT_MAX_SECONDS,
  hashSecurityIdentifier,
} from './login-protection-policy';

export interface LoginAttemptGuardResult {
  allowed: boolean;
  retryAfterSeconds: number;
  bucketKeys: string[];
}

async function resolveBuckets(
  request: NextRequest,
  scope: 'admin_login' | 'admin_mfa' | 'customer_login',
  identifier: string
): Promise<string[]> {
  const salt = resolveAdminSessionSecretMaterial() ?? 'bjp-lockout-v1';
  const ipId = clientIdentifier(request);
  const emailHash = await hashSecurityIdentifier(identifier, salt);
  const pairHash = await hashSecurityIdentifier(`${identifier}|${ipId}`, salt);
  return [
    `${scope}:pair:${pairHash}`,
    `${scope}:id:${emailHash}`,
  ];
}

export async function checkLoginProtection(
  request: NextRequest,
  scope: 'admin_login' | 'admin_mfa' | 'customer_login',
  identifier: string
): Promise<LoginAttemptGuardResult> {
  const bucketKeys = await resolveBuckets(request, scope, identifier);
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { allowed: true, retryAfterSeconds: 0, bucketKeys };
  }

  let maxRetry = 0;
  for (const key of bucketKeys) {
    const { data, error } = await admin.rpc('check_auth_lockout', {
      p_bucket_key: key,
      p_decay_seconds: Math.round(LOGIN_FAILURE_DECAY_WINDOW_MS / 1000),
    });
    if (error || !Array.isArray(data) || data.length === 0) continue;
    const row = data[0];
    if (row && !row.allowed) {
      maxRetry = Math.max(maxRetry, row.retry_after_seconds ?? 1);
    }
  }

  return {
    allowed: maxRetry === 0,
    retryAfterSeconds: maxRetry,
    bucketKeys,
  };
}

export async function recordLoginFailure(
  bucketKeys: readonly string[],
  scope: 'admin_login' | 'admin_mfa' | 'customer_login'
): Promise<{ retryAfterSeconds: number; failedAttempts: number }> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { retryAfterSeconds: 0, failedAttempts: 0 };
  }

  let maxRetry = 0;
  let maxAttempts = 0;

  for (const key of bucketKeys) {
    const { data, error } = await admin.rpc('record_auth_failure', {
      p_bucket_key: key,
      p_decay_seconds: Math.round(LOGIN_FAILURE_DECAY_WINDOW_MS / 1000),
      p_max_lockout_seconds: LOGIN_LOCKOUT_MAX_SECONDS,
    });
    if (error || !Array.isArray(data) || data.length === 0) continue;
    const row = data[0];
    if (row) {
      maxAttempts = Math.max(maxAttempts, row.failed_attempts ?? 0);
      maxRetry = Math.max(maxRetry, row.retry_after_seconds ?? 0);
    }
  }

  if (maxAttempts >= LOGIN_ANOMALY_ALERT_THRESHOLD) {
    logWarn('Repeated authentication failures detected', {
      scope: `security.${scope}`,
      failedAttempts: maxAttempts,
      cooldownSeconds: maxRetry,
      bucketPrefix: bucketKeys[0]?.slice(0, 24) ?? 'unknown',
    });
  }

  return { retryAfterSeconds: maxRetry, failedAttempts: maxAttempts };
}

export async function clearLoginFailures(bucketKeys: readonly string[]): Promise<void> {
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  await Promise.all(
    bucketKeys.map((key) =>
      admin.rpc('clear_auth_lockout', { p_bucket_key: key })
    )
  );
}

/**
 * Verifies optional Cloudflare Turnstile human-verification token when configured.
 * If TURNSTILE_SECRET_KEY is unset, passes transparently without fake bypasses.
 */
export async function verifyOptionalTurnstile(
  token: string | undefined,
  remoteIp?: string | null
): Promise<{ ok: boolean; configured: boolean }> {
  const secret = (process.env.TURNSTILE_SECRET_KEY ?? '').trim();
  if (!secret) {
    return { ok: true, configured: false };
  }

  if (!token || !token.trim()) {
    return { ok: false, configured: true };
  }

  try {
    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', token.trim());
    if (remoteIp) form.set('remoteip', remoteIp);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    if (!res.ok) return { ok: false, configured: true };
    const body = (await res.json()) as { success?: boolean };
    return { ok: body.success === true, configured: true };
  } catch {
    return { ok: false, configured: true };
  }
}
