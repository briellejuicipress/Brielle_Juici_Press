import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseEnvironment } from '@/lib/supabase/config';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  DEFAULT_UNCONFIGURED_AUTH_STATUS,
  parseSupabaseAuthSettings,
} from '@/lib/auth/oauth-providers';

export const dynamic = 'force-dynamic';

/**
 * Exposes live, non-sensitive Supabase Auth provider readiness flags inspected directly
 * from the active Supabase project settings so client UI never fakes unconfigured OAuth flows.
 */
export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'auth:providers:read', 60, 60_000);
  if (limited) return limited;

  const env = getSupabaseEnvironment();
  if (!env.isConfigured) {
    return NextResponse.json(DEFAULT_UNCONFIGURED_AUTH_STATUS, {
      status: 200,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }

  const passwordlessDeliberatelyEnabled =
    process.env.NEXT_PUBLIC_AUTH_PASSWORDLESS_ENABLED?.trim().toLowerCase() === 'true';

  try {
    const settingsUrl = `${env.url.replace(/\/+$/, '')}/auth/v1/settings`;
    const response = await fetch(settingsUrl, {
      method: 'GET',
      headers: {
        apikey: env.anonKey,
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          ...DEFAULT_UNCONFIGURED_AUTH_STATUS,
          configured: true,
          providers: {
            google: false,
            apple: false,
            facebook: false,
            email: true,
          },
          emailSignupEnabled: true,
          passwordlessEnabled: passwordlessDeliberatelyEnabled,
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'private, no-store' },
        }
      );
    }

    const payload = (await response.json()) as unknown;
    const status = parseSupabaseAuthSettings(payload, {
      passwordlessDeliberatelyEnabled,
    });

    return NextResponse.json(status, {
      status: 200,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch {
    return NextResponse.json(
      {
        ...DEFAULT_UNCONFIGURED_AUTH_STATUS,
        configured: true,
        providers: {
          google: false,
          apple: false,
          facebook: false,
          email: true,
        },
        emailSignupEnabled: true,
        passwordlessEnabled: passwordlessDeliberatelyEnabled,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'private, no-store' },
      }
    );
  }
}
