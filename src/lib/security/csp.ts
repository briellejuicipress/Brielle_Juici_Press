export interface ContentSecurityPolicyOptions {
  nonce: string;
  sentryOrigin?: string | null;
  gaMeasurementId?: string | null;
  isDev?: boolean;
}

const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{6,14}$/i;

export function buildContentSecurityPolicy({
  nonce,
  sentryOrigin = null,
  gaMeasurementId = null,
  isDev = false,
}: ContentSecurityPolicyOptions): string {
  const sentryConnectSource = sentryOrigin ? ` ${sentryOrigin}` : '';
  const hasGa = Boolean(gaMeasurementId && GA_MEASUREMENT_ID_PATTERN.test(gaMeasurementId.trim()));
  const gaScriptSource = hasGa ? ' https://www.googletagmanager.com' : '';
  const gaImgSource = hasGa
    ? ' https://www.google-analytics.com https://www.googletagmanager.com'
    : '';
  const gaConnectSource = hasGa
    ? ' https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com'
    : '';

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${gaScriptSource}${isDev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    `img-src 'self' data: blob: https://*.supabase.co https://images.unsplash.com https://images.pexels.com${gaImgSource}`,
    "media-src 'self' blob: https://*.supabase.co",
    "font-src 'self' data:",
    `connect-src 'self' https://*.supabase.co wss://*.supabase.co${sentryConnectSource}${gaConnectSource}`,
    "frame-src 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}
