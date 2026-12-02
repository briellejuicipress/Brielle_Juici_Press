const SAFE_PATH = /^\/(?!\/)[A-Za-z0-9\-._~/?=&%#+]*$/;
const BLOCKED_ENCODING = /%(?:2f|5c|0d|0a)/i;
const PARENT_SEGMENT = /(?:^|\/)\.\.(?:\/|$)/;

export function safeRedirectPath(raw: string | null | undefined, fallback = '/account'): string {
  if (!raw || raw.length > 300) return fallback;
  if (!SAFE_PATH.test(raw)) return fallback;
  if (BLOCKED_ENCODING.test(raw) || raw.includes('\\') || raw.includes('//')) return fallback;
  if (PARENT_SEGMENT.test(raw)) return fallback;
  return raw;
}
