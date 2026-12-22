import type { DataCollection, Log, StreamedSpanJSON } from '@sentry/core';

export const REDACTED = '[REDACTED]';

export const SENSITIVE_KEY =
  /(authorization|cookie|set-cookie|token|secret|password|passwd|pwd|api[-_]?key|api[-_]?user|subscription[-_]?key|ocp-apim-subscription-key|mtn[-_]?(?:momo|payload)|payment|card|credit|cvv|cvc|pin|otp|session|jwt|bearer|email|phone|mobile|msisdn|party[-_]?id|address|street|customer|full[-_]?name|recipient|signature|financial[-_]?transaction[-_]?id|ip[-_]?address|forwarded|remote[-_]?addr|bank|wallet|momo)/i;

const TOKEN_VALUE_PATTERN =
  /\bwhsec_[A-Za-z0-9]+|\bghp_[A-Za-z0-9]+|\bsbp?_[A-Za-z0-9_-]{8,}|\bsntry[a-z]?_[A-Za-z0-9_-]{8,}|\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/gi;
const BASIC_PATTERN = /\bBasic\s+[A-Za-z0-9+/=]+/gi;
const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const GHANA_PHONE_PATTERN =
  /(?<![\w+])(?:\+?233[\s-]?|00233[\s-]?|0)(?:2[0345678]|5[0345679])(?:[\s-]?\d){7}(?!\d)/g;
const SENSITIVE_QUERY_PATTERN =
  /([?&](?:token|access_token|refresh_token|api_key|api_user|subscription_key|key|secret|code|signature|reference|referenceId|externalId|email|phone|mobile|msisdn|password|pin|otp)=)([^&#\s]+)/gi;

export function scrubSentryString(value: string): string {
  return value
    .replace(BASIC_PATTERN, `Basic ${REDACTED}`)
    .replace(BEARER_PATTERN, `Bearer ${REDACTED}`)
    .replace(TOKEN_VALUE_PATTERN, REDACTED)
    .replace(EMAIL_PATTERN, REDACTED)
    .replace(GHANA_PHONE_PATTERN, REDACTED)
    .replace(SENSITIVE_QUERY_PATTERN, `$1${REDACTED}`);
}

export function scrubSentryValue<T>(value: T, depth = 0): T {
  if (typeof value === 'string') {
    return scrubSentryString(value) as T;
  }

  if (Array.isArray(value)) {
    if (depth >= 8) return REDACTED as T;
    return value.map((entry) => scrubSentryValue(entry, depth + 1)) as T;
  }

  if (value && typeof value === 'object') {
    if (depth >= 8) return REDACTED as T;
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      output[key] = SENSITIVE_KEY.test(key) ? REDACTED : scrubSentryValue(entry, depth + 1);
    }
    return output as T;
  }

  return value;
}

export function scrubSentrySpan<T extends StreamedSpanJSON>(span: T): T {
  return {
    ...span,
    name: scrubSentryString(span.name),
    attributes: scrubSentryValue(span.attributes ?? {}),
    ...(span.links ? { links: scrubSentryValue(span.links) } : {}),
  };
}

export function scrubSentryLog<T extends Log>(log: T, nodeEnv = process.env.NODE_ENV): T | null {
  if (nodeEnv === 'production' && (log.level === 'debug' || log.level === 'trace')) {
    return null;
  }

  const scrubbedMessage =
    typeof log.message === 'string'
      ? scrubSentryString(log.message)
      : scrubSentryValue(log.message);

  return {
    ...log,
    message: scrubbedMessage as T['message'],
    ...(log.attributes ? { attributes: scrubSentryValue(log.attributes) } : {}),
  };
}

export function resolveTraceSampleRate(
  value: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV
): number {
  const fallback = nodeEnv === 'development' ? 1.0 : 0.1;
  if (!value || value.trim() === '') return fallback;

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : fallback;
}

export function resolveSentryEnvironment(
  value: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV
): string {
  return value?.trim() || nodeEnv?.trim() || 'development';
}

export function getSharedDataCollectionOptions(): DataCollection {
  return {
    userInfo: false,
    cookies: false,
    httpBodies: [],
    databaseQueryData: false,
    httpHeaders: {
      request: { allow: ['content-type', 'user-agent', 'x-request-id'] },
      response: { allow: ['content-type', 'x-request-id'] },
    },
    urlQueryParams: {
      deny: [
        'token',
        'access_token',
        'refresh_token',
        'api_key',
        'key',
        'secret',
        'password',
        'pin',
        'otp',
        'signature',
        'momo',
        'payment',
        'reference',
        'referenceId',
        'externalId',
        'msisdn',
        'email',
        'phone',
        'mobile',
        'customer',
        'address',
      ],
    },
  };
}
