import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured } from './supabase/config';
import {
  getAuthorizationContext,
  verifyAdminSession,
  type AuthorizationContext,
} from './auth/get-current-user';
import { hasAnyRole, type AppRole } from './auth/roles';
import { hasPermission, type Permission } from './auth/permissions';
import { AuthorizationError } from './auth/auth-error';
import { ADMIN_REAUTH_WINDOW_MS } from './auth/admin-session-policy';

export interface ApiAuthorizationOptions {
  permission?: Permission;
  roles?: readonly AppRole[];
  requireOwner?: boolean;
  requireMfa?: boolean;
  requireRecentReauth?: boolean;
}

export type ApiAuthorization =
  | { ok: true; context: AuthorizationContext; user: User; userId: string }
  | { ok: false; response: NextResponse };

export async function authorizeApi(
  options: ApiAuthorizationOptions = {}
): Promise<ApiAuthorization> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Authentication backend is not configured', code: 'AUTH_UNAVAILABLE' },
        { status: 503, headers: { 'Cache-Control': 'private, no-store' } }
      ),
    };
  }

  const requiresAdminEnforcement = Boolean(
    options.requireOwner || options.permission || options.roles || options.requireRecentReauth
  );

  if (requiresAdminEnforcement) {
    const verification = await verifyAdminSession({
      touchActivity: true,
      maxReauthAgeMs: ADMIN_REAUTH_WINDOW_MS,
    });

    if (!verification.ok) {
      if (verification.reason === 'unconfigured') {
        return {
          ok: false,
          response: NextResponse.json(
            { error: 'Authentication backend is not configured', code: 'AUTH_UNAVAILABLE' },
            { status: 503, headers: { 'Cache-Control': 'private, no-store' } }
          ),
        };
      }
      if (verification.reason === 'owner_unprovisioned') {
        return {
          ok: false,
          response: NextResponse.json(
            { error: 'Owner provisioning is incomplete', code: 'OWNER_UNPROVISIONED' },
            { status: 503, headers: { 'Cache-Control': 'private, no-store' } }
          ),
        };
      }
      if (
        verification.reason === 'unauthenticated' ||
        verification.reason === 'session_missing' ||
        verification.reason === 'idle_timeout' ||
        verification.reason === 'session_expired' ||
        verification.reason === 'revoked' ||
        verification.reason === 'epoch_mismatch'
      ) {
        return {
          ok: false,
          response: NextResponse.json(
            {
              error: 'Administrator session is invalid or has expired',
              code: verification.reason.toUpperCase(),
            },
            { status: 401, headers: { 'Cache-Control': 'private, no-store' } }
          ),
        };
      }
      if (verification.reason === 'mfa_required') {
        return {
          ok: false,
          response: NextResponse.json(
            {
              error: 'Multi-factor authentication (AAL2) is required',
              code: 'MFA_REQUIRED',
            },
            { status: 403, headers: { 'Cache-Control': 'private, no-store' } }
          ),
        };
      }

      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Insufficient permissions', code: 'FORBIDDEN' },
          { status: 403, headers: { 'Cache-Control': 'private, no-store' } }
        ),
      };
    }

    if (options.roles && !hasAnyRole(verification.context.roles, options.roles)) {
      return { ok: false, response: forbiddenResponse() };
    }

    if (options.permission && !hasPermission(verification.context.roles, options.permission)) {
      return { ok: false, response: forbiddenResponse() };
    }

    if (options.requireRecentReauth && !verification.session.reauthFresh) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error: 'Please confirm your password or authenticator code before completing this sensitive action.',
            code: 'REAUTH_REQUIRED',
          },
          { status: 403, headers: { 'Cache-Control': 'private, no-store' } }
        ),
      };
    }

    return {
      ok: true,
      context: verification.context,
      user: verification.context.user,
      userId: verification.context.user.id,
    };
  }

  const context = await getAuthorizationContext();
  if (!context) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Authentication required', code: 'UNAUTHORIZED' },
        { status: 401, headers: { 'Cache-Control': 'private, no-store' } }
      ),
    };
  }

  if (options.requireMfa && !context.mfaVerified) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Multi-factor authentication verification required', code: 'MFA_REQUIRED' },
        { status: 403, headers: { 'Cache-Control': 'private, no-store' } }
      ),
    };
  }

  return {
    ok: true,
    context,
    user: context.user,
    userId: context.user.id,
  };
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AuthorizationError) {
    return NextResponse.json(
      { error: error.message, ...(error.code ? { code: error.code } : {}) },
      { status: error.status, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }
  return NextResponse.json(
    { error: 'Unexpected server error' },
    { status: 500, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export function forbiddenResponse(): NextResponse {
  return NextResponse.json(
    { error: 'Insufficient permissions', code: 'FORBIDDEN' },
    { status: 403, headers: { 'Cache-Control': 'private, no-store' } }
  );
}
