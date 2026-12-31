/**
 * Zero-dependency, fail-closed owner auth helpers for the standalone static site.
 *
 * Copy into `src/lib/admin-auth.ts` when activating the /admin/login template.
 * Required environment variables (server-only, never NEXT_PUBLIC_*):
 *   ADMIN_SESSION_SECRET   - 32+ random bytes, hex or base64
 *   ADMIN_PASSWORD_HASH   - scrypt$<saltHex>$<hashHex> (see hashPassword below)
 *   ADMIN_TOTP_SECRET     - Base32 TOTP secret (see generateTotpSecret below)
 *
 * No database, no user accounts, no payment data. Single owner only.
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE_NAME =
  process.env.NODE_ENV === "production"
    ? "__Host-bjp-admin-session"
    : "bjp-admin-session";

const IDLE_TIMEOUT_SECONDS = 15 * 60;
const ABSOLUTE_SESSION_SECONDS = 8 * 60 * 60;
const COOLDOWN_CAP_SECONDS = 5 * 60;

export interface AdminSession {
  v: 1;
  sub: "owner";
  iat: number;
  exp: number;
  lastSeen: number;
}

export function isOwnerConfigured(): boolean {
  return Boolean(
    process.env.ADMIN_SESSION_SECRET &&
      process.env.ADMIN_PASSWORD_HASH &&
      process.env.ADMIN_TOTP_SECRET
  );
}

function getSessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("ADMIN_SESSION_SECRET must be at least 32 characters.");
  }
  return secret;
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function sign(payload: string): string {
  return base64url(createHmac("sha256", getSessionSecret()).update(payload).digest());
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function createAdminSession(): string {
  const now = Math.floor(Date.now() / 1000);
  const session: AdminSession = {
    v: 1,
    sub: "owner",
    iat: now,
    exp: now + ABSOLUTE_SESSION_SECONDS,
    lastSeen: now,
  };
  const payload = base64url(JSON.stringify(session));
  return `${payload}.${sign(payload)}`;
}

export function readAdminSession(cookieValue?: string | null): AdminSession | null {
  if (!cookieValue || !isOwnerConfigured()) return null;
  const parts = cookieValue.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  if (!safeEqual(signature, sign(payload))) return null;

  try {
    const session = JSON.parse(
      Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString()
    ) as AdminSession;
    const now = Math.floor(Date.now() / 1000);
    if (
      session.v !== 1 ||
      session.sub !== "owner" ||
      typeof session.iat !== "number" ||
      typeof session.exp !== "number" ||
      typeof session.lastSeen !== "number"
    ) {
      return null;
    }
    if (now > session.exp || now - session.lastSeen > IDLE_TIMEOUT_SECONDS) {
      return null;
    }
    return { ...session, lastSeen: now };
  } catch {
    return null;
  }
}

export const ADMIN_PENDING_COOKIE_NAME = `${ADMIN_COOKIE_NAME}-mfa`;
const PENDING_TTL_SECONDS = 15 * 60;

/** Short-lived, single-purpose token between password check and TOTP check. */
export function createPendingMfaToken(): string {
  const exp = Math.floor(Date.now() / 1000) + PENDING_TTL_SECONDS;
  const payload = base64url(JSON.stringify({ stage: "mfa", exp }));
  return `${payload}.${sign(`mfa:${payload}`)}`;
}

export function verifyPendingMfaToken(cookieValue?: string | null): boolean {
  if (!cookieValue || !isOwnerConfigured()) return false;
  const parts = cookieValue.split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  if (!safeEqual(signature, sign(`mfa:${payload}`))) return false;
  try {
    const data = JSON.parse(
      Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString()
    ) as { stage?: string; exp?: number };
    return data.stage === "mfa" && typeof data.exp === "number" && Date.now() / 1000 <= data.exp;
  } catch {
    return false;
  }
}

export function adminCookieOptions() {
  return {
    name: ADMIN_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ABSOLUTE_SESSION_SECONDS,
  };
}

export function pendingMfaCookieOptions() {
  return { ...adminCookieOptions(), name: ADMIN_PENDING_COOKIE_NAME, maxAge: PENDING_TTL_SECONDS };
}

/* ---------- Password hashing (scrypt) ---------- */

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  try {
    const candidate = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, "hex");
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

/* ---------- TOTP (RFC 6238, SHA-1, 30s, ±1 step) ---------- */

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function decodeBase32(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const char of clean) {
    bits += BASE32.indexOf(char).toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base64url(randomBytes(20))
    .toUpperCase()
    .replace(/[^A-Z2-7]/g, "")
    .slice(0, 32);
}

function totpAt(secret: string, counter: number): string {
  const key = decodeBase32(secret);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3];
  return (code % 1_000_000).toString().padStart(6, "0");
}

export function verifyTotp(secret: string, code: string): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  const step = Math.floor(Date.now() / 1000 / 30);
  for (const delta of [-1, 0, 1]) {
    if (safeEqual(totpAt(secret, step + delta), code)) return true;
  }
  return false;
}

export function buildOtpauthUri(secret: string, issuer = "BRIELLE JUICI PRESS"): string {
  return `otpauth://totp/${encodeURIComponent(issuer)}:owner?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

/* ---------- Bounded brute-force cooldown (single-instance) ---------- */

const attempts = new Map<string, { failures: number; until: number }>();

export function getCooldown(key: string): number {
  const entry = attempts.get(key);
  if (!entry) return 0;
  const remaining = Math.max(0, Math.ceil((entry.until - Date.now()) / 1000));
  if (remaining === 0) attempts.delete(key);
  return Math.min(remaining, COOLDOWN_CAP_SECONDS);
}

export function recordFailure(key: string): number {
  const entry = attempts.get(key) ?? { failures: 0, until: 0 };
  entry.failures += 1;
  const delaySeconds = Math.min(2 ** entry.failures, COOLDOWN_CAP_SECONDS);
  entry.until = Date.now() + delaySeconds * 1000;
  attempts.set(key, entry);
  return delaySeconds;
}

export function clearFailures(key: string): void {
  attempts.delete(key);
}

export function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}
