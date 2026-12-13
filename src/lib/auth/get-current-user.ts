import 'server-only';
import type { User } from '@supabase/supabase-js';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { ADMIN_ROLES, hasAnyRole, pickHighestRole, type AppRole } from './roles';
import { verifyConfiguredOwnerUser } from './owner';
import {
  verifyAdminSessionFromCookies,
  type ActiveAdminSession,
} from './admin-session';
import { ADMIN_REAUTH_WINDOW_MS } from './admin-session-policy';
import { AuthorizationError } from './auth-error';

export type AccountStatus = Database['public']['Enums']['account_status'];

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  accountStatus: AccountStatus;
}

export interface AuthorizationContext {
  user: User;
  roles: AppRole[];
  role: AppRole;
  profileStatus: AccountStatus;
  aal: 'aal1' | 'aal2' | null;
  mfaVerified: boolean;
}

export type AdminVerificationFailureReason =
  | 'unconfigured'
  | 'unauthenticated'
  | 'owner_unprovisioned'
  | 'forbidden'
  | 'mfa_required'
  | 'session_missing'
  | 'idle_timeout'
  | 'session_expired'
  | 'revoked'
  | 'epoch_mismatch';

export type AdminSessionVerificationResult =
  | {
      ok: true;
      context: AuthorizationContext;
      session: ActiveAdminSession;
      refreshedToken?: string;
    }
  | {
      ok: false;
      reason: AdminVerificationFailureReason;
      ownerConfigured: boolean;
      mfaEnrolled?: boolean;
      context?: AuthorizationContext;
    };

export async function getAuthorizationContext(): Promise<AuthorizationContext | null> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return null;

  const [{ data: profile }, { data: roleRows }, aalResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('account_status')
      .eq('id', userData.user.id)
      .maybeSingle(),
    supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel().catch(() => ({ data: null, error: null })),
  ]);

  const profileStatus: AccountStatus = profile?.account_status ?? 'pending_verification';
  if (profileStatus !== 'active') return null;

  const rawRoles = (roleRows ?? []).map((row) => row.role);
  const roles: AppRole[] = rawRoles.length > 0 ? rawRoles : ['customer'];
  const currentLevel = aalResult?.data?.currentLevel ?? null;
  const aal: 'aal1' | 'aal2' | null =
    currentLevel === 'aal2' ? 'aal2' : currentLevel === 'aal1' ? 'aal1' : null;

  return {
    user: userData.user,
    roles,
    role: pickHighestRole(roles),
    profileStatus,
    aal,
    mfaVerified: aal === 'aal2',
  };
}

export async function verifyAdminSession(options: {
  touchActivity?: boolean;
  maxReauthAgeMs?: number;
  cookieToken?: string | null;
} = {}): Promise<AdminSessionVerificationResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: 'unconfigured', ownerConfigured: false };
  }

  const context = await getAuthorizationContext();
  const ownerCheck = await verifyConfiguredOwnerUser(context?.user.id ?? null);

  if (!context) {
    return {
      ok: false,
      reason: 'unauthenticated',
      ownerConfigured: ownerCheck.state.configured && !ownerCheck.state.mismatch,
    };
  }

  if (!ownerCheck.state.configured || ownerCheck.state.mismatch) {
    return {
      ok: false,
      reason: 'owner_unprovisioned',
      ownerConfigured: false,
      context,
    };
  }

  if (!ownerCheck.ok || !hasAnyRole(context.roles, ADMIN_ROLES)) {
    return {
      ok: false,
      reason: 'forbidden',
      ownerConfigured: true,
      context,
    };
  }

  if (ownerCheck.state.mfaRequired && !context.mfaVerified) {
    const supabase = await getSupabaseServerClient();
    const factorsResult = supabase ? await supabase.auth.mfa.listFactors().catch(() => null) : null;
    const verifiedFactors = (factorsResult?.data?.all ?? []).filter(
      (factor) => factor.status === 'verified'
    );
    return {
      ok: false,
      reason: 'mfa_required',
      ownerConfigured: true,
      mfaEnrolled: verifiedFactors.length > 0,
      context,
    };
  }

  const sessionCheck = await verifyAdminSessionFromCookies({
    userId: context.user.id,
    expectedEpoch: ownerCheck.state.sessionEpoch,
    touchActivity: options.touchActivity ?? true,
    maxReauthAgeMs: options.maxReauthAgeMs ?? ADMIN_REAUTH_WINDOW_MS,
    cookieToken: options.cookieToken,
  });

  if (!sessionCheck.ok) {
    return {
      ok: false,
      reason: sessionCheck.reason,
      ownerConfigured: true,
      mfaEnrolled: true,
      context,
    };
  }

  return {
    ok: true,
    context,
    session: sessionCheck.session,
    refreshedToken: sessionCheck.refreshedToken,
  };
}

export async function requireMfaAssurance(): Promise<AuthorizationContext> {
  const context = await getAuthorizationContext();
  if (!context) {
    throw new AuthorizationError(401, 'Authentication required', 'UNAUTHENTICATED');
  }
  if (!context.mfaVerified) {
    throw new AuthorizationError(403, 'Multi-factor authentication verification required', 'MFA_REQUIRED');
  }
  return context;
}

export async function requireRecentReauthentication(
  maxAgeMs = ADMIN_REAUTH_WINDOW_MS
): Promise<{ context: AuthorizationContext; session: ActiveAdminSession }> {
  const result = await verifyAdminSession({
    touchActivity: true,
    maxReauthAgeMs: maxAgeMs,
  });
  if (!result.ok) {
    if (result.reason === 'unauthenticated' || result.reason === 'idle_timeout' || result.reason === 'session_expired' || result.reason === 'session_missing' || result.reason === 'revoked' || result.reason === 'epoch_mismatch') {
      throw new AuthorizationError(401, 'Administrator session is invalid or expired', result.reason.toUpperCase());
    }
    throw new AuthorizationError(403, 'Administrator authorization required', result.reason.toUpperCase());
  }
  if (!result.session.reauthFresh) {
    throw new AuthorizationError(
      403,
      'Recent password or authenticator verification is required for this sensitive operation.',
      'REAUTH_REQUIRED'
    );
  }
  return { context: result.context, session: result.session };
}

export async function getCurrentUserRecord(): Promise<CurrentUser | null> {
  const supabase = await getSupabaseServerClient();
  const context = await getAuthorizationContext();
  if (!supabase || !context) return null;

  const { data } = await supabase
    .from('profiles')
    .select('id, email, full_name, phone, avatar_url, account_status')
    .eq('id', context.user.id)
    .maybeSingle();

  if (!data) return null;

  return {
    id: data.id,
    email: data.email,
    fullName: data.full_name,
    phone: data.phone,
    avatarUrl: data.avatar_url,
    accountStatus: data.account_status,
  };
}
