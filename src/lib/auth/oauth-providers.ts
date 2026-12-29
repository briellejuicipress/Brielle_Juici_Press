import { safeRedirectPath } from './safe-redirect.ts';

export type OAuthProviderId = 'google' | 'apple' | 'facebook';

export interface OAuthProviderMeta {
  id: OAuthProviderId;
  name: string;
  buttonLabel: string;
  setupSummary: string;
}

export const OAUTH_PROVIDERS: readonly OAuthProviderMeta[] = [
  {
    id: 'google',
    name: 'Google',
    buttonLabel: 'Continue with Google',
    setupSummary:
      'Enable Google in Supabase Auth -> Providers and add Google Cloud OAuth 2.0 Web Client ID & Client Secret with the Supabase callback URI.',
  },
  {
    id: 'apple',
    name: 'Apple',
    buttonLabel: 'Continue with Apple',
    setupSummary:
      'Enable Apple in Supabase Auth -> Providers and configure Apple Developer Services ID, Team ID, Key ID, and P8 private key.',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    buttonLabel: 'Continue with Facebook',
    setupSummary:
      'Enable Facebook in Supabase Auth -> Providers and configure Meta App ID & App Secret with Facebook Login OAuth redirect URI.',
  },
] as const;

export interface AuthProvidersStatus {
  configured: boolean;
  providers: {
    google: boolean;
    apple: boolean;
    facebook: boolean;
    email: boolean;
  };
  emailSignupEnabled: boolean;
  emailConfirmationRequired: boolean;
  passwordlessEnabled: boolean;
}

export const DEFAULT_UNCONFIGURED_AUTH_STATUS: AuthProvidersStatus = {
  configured: false,
  providers: {
    google: false,
    apple: false,
    facebook: false,
    email: false,
  },
  emailSignupEnabled: false,
  emailConfirmationRequired: true,
  passwordlessEnabled: false,
};

interface SupabaseAuthSettingsPayload {
  external?: Record<string, unknown>;
  disable_signup?: unknown;
  mailer_autoconfirm?: unknown;
}

/**
 * Parses Supabase GoTrue `/auth/v1/settings` payload into safe boolean capabilities.
 */
export function parseSupabaseAuthSettings(
  payload: unknown,
  options: { passwordlessDeliberatelyEnabled?: boolean } = {}
): AuthProvidersStatus {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return DEFAULT_UNCONFIGURED_AUTH_STATUS;
  }

  const data = payload as SupabaseAuthSettingsPayload;
  const external = data.external && typeof data.external === 'object' ? data.external : {};

  const emailEnabled = external.email !== false;
  const disableSignup = data.disable_signup === true;
  const mailerAutoconfirm = data.mailer_autoconfirm === true;

  return {
    configured: true,
    providers: {
      google: external.google === true,
      apple: external.apple === true,
      facebook: external.facebook === true,
      email: emailEnabled,
    },
    emailSignupEnabled: !disableSignup && emailEnabled,
    emailConfirmationRequired: !mailerAutoconfirm,
    passwordlessEnabled: Boolean(options.passwordlessDeliberatelyEnabled) && emailEnabled,
  };
}

/**
 * Sanitizes redirect destinations for customer authentication flows, ensuring
 * internal paths cannot target admin areas, API endpoints, or auth callback loops.
 */
export function safeCustomerRedirectPath(
  raw: string | null | undefined,
  fallback = '/account'
): string {
  const path = safeRedirectPath(raw, fallback);
  const pathOnly = path.split('?')[0]?.split('#')[0] ?? path;
  if (
    pathOnly === '/admin' ||
    pathOnly.startsWith('/admin/') ||
    pathOnly.startsWith('/api/') ||
    pathOnly.startsWith('/auth/callback') ||
    pathOnly.startsWith('/auth/confirm') ||
    pathOnly === '/login'
  ) {
    return fallback;
  }
  return path;
}

/**
 * Maps raw OAuth or Supabase callback error query parameters into bounded internal error keys.
 */
export function resolveOAuthCallbackErrorKey(params: {
  error?: string | null;
  errorCode?: string | null;
  errorDescription?: string | null;
}): string {
  const combined = `${params.error ?? ''} ${params.errorCode ?? ''} ${params.errorDescription ?? ''}`
    .trim()
    .toLowerCase();

  if (combined.includes('access_denied') || combined.includes('cancelled') || combined.includes('canceled')) {
    return 'oauth_cancelled';
  }
  if (combined.includes('identity_already_exists') || combined.includes('already linked')) {
    return 'identity_already_linked';
  }
  if (combined.includes('email_exists') || combined.includes('user_already_exists')) {
    return 'account_exists_link_required';
  }
  if (combined.includes('manual_linking_disabled')) {
    return 'manual_linking_disabled';
  }
  if (
    combined.includes('provider is not enabled') ||
    combined.includes('unsupported provider') ||
    combined.includes('provider_disabled')
  ) {
    return 'provider_not_configured';
  }
  if (
    combined.includes('email_not_confirmed') ||
    combined.includes('provider_email_needs_verification')
  ) {
    return 'email_unconfirmed';
  }
  if (
    combined.includes('flow_state_expired') ||
    combined.includes('flow_state_not_found') ||
    combined.includes('bad_oauth_state') ||
    combined.includes('invalid flow state')
  ) {
    return 'oauth_state_expired';
  }
  if (combined.includes('expired') || combined.includes('otp_expired')) {
    return 'link_expired';
  }
  return 'auth_callback';
}

/**
 * Maps internal auth error query keys to safe user-facing messages.
 */
export function mapAuthErrorParam(errorParam: string | null | undefined): string | null {
  switch (errorParam) {
    case 'forbidden':
      return 'Your account does not have permission to access the admin area.';
    case 'auth_unavailable':
      return 'Authentication is temporarily unavailable.';
    case 'oauth_cancelled':
      return 'Sign-in was cancelled before completion. You can try again or continue with Email.';
    case 'identity_already_linked':
      return 'That social account is already linked to another customer account.';
    case 'account_exists_link_required':
      return 'An account with this email already exists. Sign in with your existing method first, then connect this social provider in Account Settings.';
    case 'manual_linking_disabled':
      return 'Manual account linking is currently disabled on the authentication server.';
    case 'provider_not_configured':
      return 'That social sign-in provider is not configured on the authentication server yet. Please use Continue with Email.';
    case 'email_unconfirmed':
      return 'Please verify your email address before signing in with that account.';
    case 'account_suspended':
    case 'account_inactive':
      return 'This account is currently inactive. Please contact BRIELLE support.';
    case 'oauth_state_expired':
      return 'Your sign-in session expired during verification. Please try signing in again.';
    case 'link_expired':
      return 'That verification or sign-in link has expired. Please request a new one.';
    case 'auth_callback':
      return 'We could not complete that authentication link. Please try again.';
    default:
      return null;
  }
}

/**
 * Resolves a safe public origin from request URL and forwarded host/proto headers.
 */
export function resolveTrustedRequestOrigin(
  requestUrl: string,
  headers: { get: (name: string) => string | null }
): string {
  const parsed = new URL(requestUrl);
  const host = (headers.get('x-forwarded-host') ?? headers.get('host') ?? '')
    .split(',')[0]
    ?.trim();

  if (host && /^[A-Za-z0-9.\[\]:-]+$/.test(host) && !host.includes('@')) {
    const protoHeader = (headers.get('x-forwarded-proto') ?? '')
      .split(',')[0]
      ?.trim()
      .toLowerCase();
    const protocol =
      protoHeader === 'https' || protoHeader === 'http' ? `${protoHeader}:` : parsed.protocol;
    try {
      return new URL(`${protocol}//${host}`).origin;
    } catch {
      return parsed.origin;
    }
  }

  return parsed.origin;
}
