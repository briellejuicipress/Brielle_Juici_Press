export const ADMIN_SESSION_IDLE_TIMEOUT_MS = 15 * 60 * 1000;
export const ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS = 8 * 60 * 60 * 1000;
export const ADMIN_REAUTH_WINDOW_MS = 10 * 60 * 1000;

export const ADMIN_SESSION_COOKIE_NAME =
  process.env.NODE_ENV === 'production' ? '__Host-bjp-admin-session' : 'bjp-admin-session';

export interface AdminSessionClaims {
  v: 1;
  sid: string;
  uid: string;
  epoch: number;
  iat: number;
  lat: number;
  reauthAt: number;
  exp: number;
}

export interface AdminSessionTimingCheck {
  valid: boolean;
  reason: 'ok' | 'revoked' | 'epoch_mismatch' | 'session_expired' | 'idle_timeout' | 'invalid_timestamps';
  reauthFresh: boolean;
}

function encodeBase64Url(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64url');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(value: string): Uint8Array | null {
  try {
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(value, 'base64url'));
    }
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function importSigningKey(secretMaterial: string): Promise<CryptoKey | null> {
  const trimmed = secretMaterial.trim();
  if (!trimmed || trimmed.length < 16) return null;
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;

  const encoder = new TextEncoder();
  const digest = await subtle.digest(
    'SHA-256',
    encoder.encode(`bjp-admin-session-v1:${trimmed}`)
  );
  return subtle.importKey(
    'raw',
    digest,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

/**
 * Resolves HMAC signing material exclusively from server-only secrets.
 * Never falls back to hardcoded defaults.
 */
export function resolveAdminSessionSecretMaterial(env: NodeJS.ProcessEnv = process.env): string | null {
  if (typeof window !== 'undefined') return null;
  const dedicated = (env.ADMIN_SESSION_SECRET ?? '').trim();
  if (dedicated.length >= 32) return dedicated;
  const serviceRole = (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (serviceRole.length >= 16) return serviceRole;
  return null;
}

export async function signAdminSessionToken(
  claims: AdminSessionClaims,
  secretMaterial: string
): Promise<string | null> {
  const key = await importSigningKey(secretMaterial);
  if (!key) return null;
  const payload = encodeBase64Url(new TextEncoder().encode(JSON.stringify(claims)));
  const signatureBuffer = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payload)
  );
  const signature = encodeBase64Url(new Uint8Array(signatureBuffer));
  return `${payload}.${signature}`;
}

export async function verifyAdminSessionToken(
  token: string | null | undefined,
  secretMaterial: string,
  nowMs = Date.now()
): Promise<AdminSessionClaims | null> {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sigB64] = parts;
  if (!payload || !sigB64) return null;

  const key = await importSigningKey(secretMaterial);
  if (!key) return null;

  const sigBytes = decodeBase64Url(sigB64);
  if (!sigBytes || sigBytes.length !== 32) return null;

  const expectedSigBuffer = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payload)
  );
  if (!constantTimeEqual(sigBytes, new Uint8Array(expectedSigBuffer))) {
    return null;
  }

  const decodedPayload = decodeBase64Url(payload);
  if (!decodedPayload) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(decodedPayload));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const candidate = parsed as Partial<AdminSessionClaims>;
  if (
    candidate.v !== 1 ||
    typeof candidate.sid !== 'string' ||
    typeof candidate.uid !== 'string' ||
    typeof candidate.epoch !== 'number' ||
    typeof candidate.iat !== 'number' ||
    typeof candidate.lat !== 'number' ||
    typeof candidate.reauthAt !== 'number' ||
    typeof candidate.exp !== 'number'
  ) {
    return null;
  }

  const timing = evaluateAdminSessionTiming(
    {
      revokedAt: null,
      sessionEpoch: candidate.epoch,
      expectedEpoch: candidate.epoch,
      createdAtMs: candidate.iat,
      lastActiveAtMs: candidate.lat,
      reauthAtMs: candidate.reauthAt,
      expiresAtMs: candidate.exp,
    },
    nowMs
  );

  if (!timing.valid) return null;
  return candidate as AdminSessionClaims;
}

export function evaluateAdminSessionTiming(
  input: {
    revokedAt: string | null;
    sessionEpoch: number;
    expectedEpoch: number;
    createdAtMs: number;
    lastActiveAtMs: number;
    reauthAtMs: number;
    expiresAtMs: number;
  },
  nowMs = Date.now(),
  maxReauthAgeMs = ADMIN_REAUTH_WINDOW_MS
): AdminSessionTimingCheck {
  if (
    !Number.isFinite(input.createdAtMs) ||
    !Number.isFinite(input.lastActiveAtMs) ||
    !Number.isFinite(input.reauthAtMs) ||
    !Number.isFinite(input.expiresAtMs)
  ) {
    return { valid: false, reason: 'invalid_timestamps', reauthFresh: false };
  }

  if (input.revokedAt) {
    return { valid: false, reason: 'revoked', reauthFresh: false };
  }

  if (input.sessionEpoch !== input.expectedEpoch) {
    return { valid: false, reason: 'epoch_mismatch', reauthFresh: false };
  }

  const absoluteCap = Math.min(input.expiresAtMs, input.createdAtMs + ADMIN_SESSION_ABSOLUTE_TIMEOUT_MS);
  if (nowMs >= absoluteCap) {
    return { valid: false, reason: 'session_expired', reauthFresh: false };
  }

  if (nowMs - input.lastActiveAtMs > ADMIN_SESSION_IDLE_TIMEOUT_MS) {
    return { valid: false, reason: 'idle_timeout', reauthFresh: false };
  }

  const reauthFresh = nowMs - input.reauthAtMs <= maxReauthAgeMs && input.reauthAtMs <= nowMs + 5_000;
  return { valid: true, reason: 'ok', reauthFresh };
}
