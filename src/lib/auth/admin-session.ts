import 'server-only';
import { cookies } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { clientIdentifier } from '@/lib/security/client-identity';
import { logWarn } from '@/lib/logging';
import {
  ADMIN_REAUTH_WINDOW_MS,
  ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS,
  ADMIN_SESSION_COOKIE_NAME,
  resolveAdminSessionSecretMaterial,
  signAdminSessionToken,
  verifyAdminSessionToken,
  type AdminSessionClaims,
} from './admin-session-policy';
import {
  verifyAdminSessionWithToken,
  type ActiveAdminSession,
  type AdminSessionVerification,
} from './admin-session-verify';
import { hashSecurityIdentifier } from '@/lib/security/login-protection-policy';

export type { ActiveAdminSession, AdminSessionVerification };

async function requestFingerprint(request?: Request | NextRequest): Promise<{
  ipHash: string | null;
  userAgentHash: string | null;
}> {
  const secret = resolveAdminSessionSecretMaterial() ?? 'bjp-fp-salt';
  if (!request) return { ipHash: null, userAgentHash: null };
  const ipKey = clientIdentifier(request);
  const ua = request.headers.get('user-agent') ?? '';
  const [ipHash, userAgentHash] = await Promise.all([
    ipKey && ipKey !== 'anonymous' ? hashSecurityIdentifier(ipKey, secret) : Promise.resolve(null),
    ua ? hashSecurityIdentifier(ua.slice(0, 200), secret) : Promise.resolve(null),
  ]);
  return { ipHash, userAgentHash };
}

export function applyAdminSessionCookie(
  response: NextResponse,
  token: string,
  expiresAtMs: number
): void {
  response.cookies.set(ADMIN_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(expiresAtMs),
  });
}

export function clearAdminSessionCookie(response: NextResponse): void {
  response.cookies.set(ADMIN_SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function createAdminSessionRecord(input: {
  userId: string;
  sessionEpoch: number;
  request?: Request | NextRequest;
}): Promise<{ session: ActiveAdminSession; token: string } | null> {
  const admin = createSupabaseAdminClient();
  const secret = resolveAdminSessionSecretMaterial();
  if (!admin || !secret) return null;

  const nowMs = Date.now();
  const expiresAtMs = nowMs + ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS;
  const { ipHash, userAgentHash } = await requestFingerprint(input.request);

  const { data, error } = await admin
    .from('admin_sessions')
    .insert({
      user_id: input.userId,
      session_epoch: input.sessionEpoch,
      ip_hash: ipHash,
      user_agent_hash: userAgentHash,
      reauth_at: new Date(nowMs).toISOString(),
      last_active_at: new Date(nowMs).toISOString(),
      expires_at: new Date(expiresAtMs).toISOString(),
    })
    .select('id, user_id, session_epoch, created_at, last_active_at, reauth_at, expires_at')
    .single();

  if (error || !data) {
    logWarn('Unable to persist admin session record', {
      scope: 'auth.session',
      code: error?.code ?? 'insert_failed',
    });
    return null;
  }

  const claims: AdminSessionClaims = {
    v: 1,
    sid: data.id,
    uid: input.userId,
    epoch: input.sessionEpoch,
    iat: nowMs,
    lat: nowMs,
    reauthAt: nowMs,
    exp: expiresAtMs,
  };

  const token = await signAdminSessionToken(claims, secret);
  if (!token) return null;

  return {
    token,
    session: {
      id: data.id,
      userId: input.userId,
      sessionEpoch: input.sessionEpoch,
      createdAtMs: nowMs,
      lastActiveAtMs: nowMs,
      reauthAtMs: nowMs,
      expiresAtMs,
      reauthFresh: true,
    },
  };
}

export async function verifyAdminSessionFromCookies(input: {
  userId: string;
  expectedEpoch: number;
  cookieToken?: string | null;
  touchActivity?: boolean;
  maxReauthAgeMs?: number;
}): Promise<AdminSessionVerification> {
  let rawToken = input.cookieToken;
  if (rawToken === undefined) {
    const store = await cookies();
    rawToken = store.get(ADMIN_SESSION_COOKIE_NAME)?.value ?? null;
  }
  return verifyAdminSessionWithToken({
    userId: input.userId,
    expectedEpoch: input.expectedEpoch,
    rawToken,
    touchActivity: input.touchActivity,
    maxReauthAgeMs: input.maxReauthAgeMs ?? ADMIN_REAUTH_WINDOW_MS,
  });
}

export async function refreshAdminSessionReauth(
  sessionId: string,
  userId: string
): Promise<{ token: string; expiresAtMs: number } | null> {
  const admin = createSupabaseAdminClient();
  const secret = resolveAdminSessionSecretMaterial();
  if (!admin || !secret) return null;

  const nowMs = Date.now();
  const isoNow = new Date(nowMs).toISOString();

  const { data: row, error } = await admin
    .from('admin_sessions')
    .update({ reauth_at: isoNow, last_active_at: isoNow })
    .eq('id', sessionId)
    .eq('user_id', userId)
    .is('revoked_at', null)
    .select('id, user_id, session_epoch, created_at, expires_at')
    .single();

  if (error || !row) return null;

  const expiresAtMs = Date.parse(row.expires_at);
  const claims: AdminSessionClaims = {
    v: 1,
    sid: row.id,
    uid: row.user_id,
    epoch: row.session_epoch,
    iat: Date.parse(row.created_at),
    lat: nowMs,
    reauthAt: nowMs,
    exp: expiresAtMs,
  };
  const token = await signAdminSessionToken(claims, secret);
  if (!token) return null;

  return { token, expiresAtMs };
}

export async function revokeAdminSessionByCookie(
  userId: string,
  cookieToken?: string | null,
  reason = 'signed_out'
): Promise<void> {
  const secret = resolveAdminSessionSecretMaterial();
  const admin = createSupabaseAdminClient();
  if (!secret || !admin) return;

  let rawToken = cookieToken;
  if (rawToken === undefined) {
    const store = await cookies();
    rawToken = store.get(ADMIN_SESSION_COOKIE_NAME)?.value ?? null;
  }
  if (!rawToken) return;

  const claims = await verifyAdminSessionToken(rawToken, secret, Date.now());
  if (!claims || claims.uid !== userId) return;

  await admin
    .from('admin_sessions')
    .update({ revoked_at: new Date().toISOString(), revoked_reason: reason })
    .eq('id', claims.sid)
    .eq('user_id', userId)
    .is('revoked_at', null);
}
