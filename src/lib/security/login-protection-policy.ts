export const LOGIN_BACKOFF_SCHEDULE_SECONDS = [0, 0, 0, 2, 5, 15, 60, 180, 300] as const;
export const LOGIN_LOCKOUT_MAX_SECONDS = 300;
export const LOGIN_FAILURE_DECAY_WINDOW_MS = 30 * 60 * 1000;
export const LOGIN_ANOMALY_ALERT_THRESHOLD = 5;

export interface LoginLockoutDecision {
  allowed: boolean;
  retryAfterSeconds: number;
  failedAttempts: number;
  anomalyDetected: boolean;
}

/**
 * Bounded exponential backoff: escalates rapidly against brute force while
 * capping temporary lockouts to 5 minutes so attackers cannot permanently
 * lock out the legitimate application owner (anti-DoS).
 */
export function computeBackoffSeconds(failedAttempts: number): number {
  if (!Number.isFinite(failedAttempts) || failedAttempts <= 0) return 0;
  const index = Math.min(Math.floor(failedAttempts), LOGIN_BACKOFF_SCHEDULE_SECONDS.length - 1);
  return Math.min(LOGIN_LOCKOUT_MAX_SECONDS, LOGIN_BACKOFF_SCHEDULE_SECONDS[index]);
}

export function evaluateLockoutRecord(
  record: {
    failedAttempts: number;
    lastFailedAtMs: number;
    lockedUntilMs: number | null;
  } | null,
  nowMs = Date.now()
): LoginLockoutDecision {
  if (!record) {
    return { allowed: true, retryAfterSeconds: 0, failedAttempts: 0, anomalyDetected: false };
  }

  if (nowMs - record.lastFailedAtMs > LOGIN_FAILURE_DECAY_WINDOW_MS) {
    return { allowed: true, retryAfterSeconds: 0, failedAttempts: 0, anomalyDetected: false };
  }

  const lockedUntil = record.lockedUntilMs ?? 0;
  if (lockedUntil > nowMs) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((lockedUntil - nowMs) / 1000)),
      failedAttempts: record.failedAttempts,
      anomalyDetected: record.failedAttempts >= LOGIN_ANOMALY_ALERT_THRESHOLD,
    };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    failedAttempts: record.failedAttempts,
    anomalyDetected: record.failedAttempts >= LOGIN_ANOMALY_ALERT_THRESHOLD,
  };
}

export async function hashSecurityIdentifier(rawValue: string, saltMaterial: string): Promise<string> {
  const normalized = rawValue.trim().toLowerCase();
  const input = `${saltMaterial}:bjp-id:${normalized}`;
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(input)
  );
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < 16; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}
