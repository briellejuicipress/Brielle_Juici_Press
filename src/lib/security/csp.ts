export interface ContentSecurityPolicyOptions {
  nonce: string;
  sentryOrigin?: string | null;
  isDev?: boolean;
}

export function buildContentSecurityPolicy({
  nonce,
  sentryOrigin = null,
  isDev = false,
}: ContentSecurityPolicyOptions): string {
  const sentryConnectSource = sentryOrigin ? ` ${sentryOrigin}` : '';

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com https://images.pexels.com",
    "font-src 'self' data:",
    `connect-src 'self' https://*.supabase.co wss://*.supabase.co${sentryConnectSource}`,
    'frame-src https://checkout.paystack.com',
    'upgrade-insecure-requests',
  ].join('; ');
}
