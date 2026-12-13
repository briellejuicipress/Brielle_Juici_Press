import 'server-only';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  ADMIN_REAUTH_WINDOW_MS,
  evaluateAdminSessionTiming,
  resolveAdminSessionSecretMaterial,
  signAdminSessionToken,
  verifyAdminSessionToken,
  type AdminSessionClaims,
} from './admin-session-policy';

export interface ActiveAdminSession {
  id: string;
  userId: string;
  sessionEpoch: number;
  createdAtMs: number;
  lastActiveAtMs: number;
  reauthAtMs: number;
  expiresAtMs: number;
  reauthFresh: boolean;
}

export type AdminSessionVerification =
  | { ok: true; session: ActiveAdminSession; refreshedToken?: string }
  | { ok: false; reason: 'session_missing' | 'idle_timeout' | 'session_expired' | 'revoked' | 'epoch_mismatch' };

export async function verifyAdminSessionWithToken(input: {
  userId: string;
  expectedEpoch: number;
  rawToken: string | null | undefined;
  touchActivity?: boolean;
  maxReauthAgeMs?: number;
}): Promise<AdminSessionVerification> {
  const secret = resolveAdminSessionSecretMaterial();
  if (!secret || !input.rawToken) {
    return { ok: false, reason: 'session_missing' };
  }

  const nowMs = Date.now();
  const claims = await verifyAdminSessionToken(input.rawToken, secret, nowMs);
  if (!claims || claims.uid !== input.userId) {
    return { ok: false, reason: 'session_missing' };
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { ok: false, reason: 'session_missing' };
  }

  const { data: row, error } = await admin
    .from('admin_sessions')
    .select('id, user_id, session_epoch, created_at, last_active_at, reauth_at, expires_at, revoked_at')
    .eq('id', claims.sid)
    .eq('user_id', input.userId)
    .maybeSingle();

  if (error || !row) {
    return { ok: false, reason: 'session_missing' };
  }

  const timing = evaluateAdminSessionTiming(
    {
      revokedAt: row.revoked_at,
      sessionEpoch: row.session_epoch,
      expectedEpoch: input.expectedEpoch,
      createdAtMs: Date.parse(row.created_at),
      lastActiveAtMs: Date.parse(row.last_active_at),
      reauthAtMs: Date.parse(row.reauth_at),
      expiresAtMs: Date.parse(row.expires_at),
    },
    nowMs,
    input.maxReauthAgeMs ?? ADMIN_REAUTH_WINDOW_MS
  );

  if (!timing.valid) {
    if (timing.reason === 'idle_timeout' || timing.reason === 'session_expired') {
      await admin
        .from('admin_sessions')
        .update({ revoked_at: new Date(nowMs).toISOString(), revoked_reason: timing.reason })
        .eq('id', row.id)
        .is('revoked_at', null);
    }
    return {
      ok: false,
      reason:
        timing.reason === 'idle_timeout'
          ? 'idle_timeout'
          : timing.reason === 'session_expired'
            ? 'session_expired'
            : timing.reason === 'epoch_mismatch'
              ? 'epoch_mismatch'
              : 'revoked',
    };
  }

  let effectiveLastActiveMs = Date.parse(row.last_active_at);
  let refreshedToken: string | undefined;

  if (input.touchActivity && nowMs - effectiveLastActiveMs >= 60_000) {
    effectiveLastActiveMs = nowMs;
    await admin
      .from('admin_sessions')
      .update({ last_active_at: new Date(nowMs).toISOString() })
      .eq('id', row.id)
      .is('revoked_at', null);

    const updatedClaims: AdminSessionClaims = {
      v: 1,
      sid: row.id,
      uid: row.user_id,
      epoch: row.session_epoch,
      iat: Date.parse(row.created_at),
      lat: nowMs,
      reauthAt: Date.parse(row.reauth_at),
      exp: Date.parse(row.expires_at),
    };
    refreshedToken = (await signAdminSessionToken(updatedClaims, secret)) ?? undefined;
  }

  return {
    ok: true,
    refreshedToken,
    session: {
      id: row.id,
      userId: row.user_id,
      sessionEpoch: row.session_epoch,
      createdAtMs: Date.parse(row.created_at),
      lastActiveAtMs: effectiveLastActiveMs,
      reauthAtMs: Date.parse(row.reauth_at),
      expiresAtMs: Date.parse(row.expires_at),
      reauthFresh: timing.reauthFresh,
    },
  };
}
