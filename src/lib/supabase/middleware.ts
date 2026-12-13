import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { User } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { getSupabaseEnvironment } from './config';
import { pickHighestRole, type AppRole } from '@/lib/auth/roles';
import { isProtectedAdminPath } from '@/lib/auth/route-permissions';
import { verifyConfiguredOwnerUser } from '@/lib/auth/owner';
import { ADMIN_SESSION_COOKIE_NAME } from '@/lib/auth/admin-session-policy';
import { verifyAdminSessionWithToken } from '@/lib/auth/admin-session-verify';

export interface UpdatedSession {
  response: NextResponse;
  isConfigured: boolean;
  user: User | null;
  roles: AppRole[];
  role: AppRole | null;
  profileStatus: 'active' | 'suspended' | 'pending_verification' | null;
  aal: 'aal1' | 'aal2' | null;
  mfaVerified: boolean;
  ownerConfigured: boolean;
  isOwner: boolean;
  adminSessionReason:
    | 'not_checked'
    | 'ok'
    | 'session_missing'
    | 'idle_timeout'
    | 'session_expired'
    | 'revoked'
    | 'epoch_mismatch';
  refreshedAdminToken?: string;
  adminSessionExpiresAtMs?: number;
}

export async function updateSession(
  request: NextRequest,
  requestHeaders: Headers = new Headers(request.headers)
): Promise<UpdatedSession> {
  let response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  const environment = getSupabaseEnvironment();
  if (!environment.isConfigured) {
    return {
      response,
      isConfigured: false,
      user: null,
      roles: [],
      role: null,
      profileStatus: null,
      aal: null,
      mfaVerified: false,
      ownerConfigured: false,
      isOwner: false,
      adminSessionReason: 'not_checked',
    };
  }

  const supabase = createServerClient<Database>(environment.url, environment.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request: { headers: requestHeaders },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, {
            ...options,
            secure: options?.secure ?? process.env.NODE_ENV === 'production',
          })
        );
      },
    },
  });

  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user ?? null;

  let roles: AppRole[] = [];
  let role: AppRole | null = null;
  let profileStatus: UpdatedSession['profileStatus'] = null;
  let aal: 'aal1' | 'aal2' | null = null;
  let mfaVerified = false;
  let ownerConfigured = false;
  let isOwner = false;
  let adminSessionReason: UpdatedSession['adminSessionReason'] = 'not_checked';
  let refreshedAdminToken: string | undefined;
  let adminSessionExpiresAtMs: number | undefined;

  if (user) {
    const [{ data: profile }, { data: roleRows }, aalResult] = await Promise.all([
      supabase.from('profiles').select('account_status').eq('id', user.id).maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', user.id),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel().catch(() => ({ data: null, error: null })),
    ]);

    profileStatus = profile?.account_status ?? 'pending_verification';
    const rawRoles = (roleRows ?? []).map((row) => row.role);
    roles = rawRoles.length > 0 ? rawRoles : ['customer'];
    role = pickHighestRole(roles);

    const level = aalResult?.data?.currentLevel ?? null;
    aal = level === 'aal2' ? 'aal2' : level === 'aal1' ? 'aal1' : null;
    mfaVerified = aal === 'aal2';

    if (isProtectedAdminPath(request.nextUrl.pathname)) {
      const ownerCheck = await verifyConfiguredOwnerUser(user.id);
      ownerConfigured = ownerCheck.state.configured && !ownerCheck.state.mismatch;
      isOwner = ownerCheck.ok;

      if (isOwner && (!ownerCheck.state.mfaRequired || mfaVerified)) {
        const cookieToken = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value ?? null;
        const sessionCheck = await verifyAdminSessionWithToken({
          userId: user.id,
          expectedEpoch: ownerCheck.state.sessionEpoch,
          rawToken: cookieToken,
          touchActivity: true,
        });
        if (sessionCheck.ok) {
          adminSessionReason = 'ok';
          refreshedAdminToken = sessionCheck.refreshedToken;
          adminSessionExpiresAtMs = sessionCheck.session.expiresAtMs;
        } else {
          adminSessionReason = sessionCheck.reason;
        }
      }
    }
  } else if (isProtectedAdminPath(request.nextUrl.pathname)) {
    const ownerCheck = await verifyConfiguredOwnerUser(null);
    ownerConfigured = ownerCheck.state.configured && !ownerCheck.state.mismatch;
  }

  return {
    response,
    isConfigured: true,
    user,
    roles,
    role,
    profileStatus,
    aal,
    mfaVerified,
    ownerConfigured,
    isOwner,
    adminSessionReason,
    refreshedAdminToken,
    adminSessionExpiresAtMs,
  };
}
