'use client';

import * as React from 'react';
import type { UserIdentity } from '@supabase/supabase-js';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { useAuthStore } from '@/hooks/store';
import { pickHighestRole, type AppRole } from '@/lib/auth/roles';
import {
  safeCustomerRedirectPath,
  type OAuthProviderId,
} from '@/lib/auth/oauth-providers';
import type { User, UserRole } from '@/types';

import { evaluatePasswordStrength } from './password-policy';

interface AuthResult {
  success: boolean;
  error?: string;
}

interface SignInResult extends AuthResult {
  requiresMfa?: boolean;
  factors?: Array<{ id: string; friendlyName: string }>;
  unconfirmedEmail?: boolean;
}

interface SignUpResult extends AuthResult {
  requiresVerification?: boolean;
  existingAccount?: boolean;
}

export interface AuthContextValue {
  user: User | null;
  role: AppRole;
  isAuthenticated: boolean;
  isLoading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signInWithOAuth: (provider: OAuthProviderId, options?: { next?: string }) => Promise<AuthResult>;
  signInWithMagicLink: (email: string, options?: { next?: string }) => Promise<AuthResult>;
  resendVerificationEmail: (email: string) => Promise<AuthResult>;
  signUp: (params: { email: string; password: string; fullName: string; phone?: string }) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  updateProfile: (updates: { fullName?: string; phone?: string; avatarUrl?: string }) => Promise<AuthResult>;
  getLinkedIdentities: () => Promise<{ identities: UserIdentity[]; error?: string }>;
  linkOAuthProvider: (provider: OAuthProviderId) => Promise<AuthResult>;
  unlinkOAuthIdentity: (identity: UserIdentity) => Promise<AuthResult>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

function toUserMessage(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials')) return 'Invalid email or password.';
  if (normalized.includes('email not confirmed')) return 'Please confirm your email address before signing in.';
  if (normalized.includes('user already registered')) {
    return 'An account with this email already exists. Try signing in, resetting your password, or using a linked social provider.';
  }
  if (normalized.includes('password should be at least')) return 'Password must be at least 12 characters.';
  if (normalized.includes('rate limit') || normalized.includes('too many requests')) {
    return 'Too many attempts. Please try again shortly.';
  }
  if (normalized.includes('provider is not enabled') || normalized.includes('unsupported provider')) {
    return 'This social sign-in provider is not configured on the authentication server yet.';
  }
  if (normalized.includes('manual linking is disabled') || normalized.includes('manual_linking_disabled')) {
    return 'Manual account linking is currently disabled on the authentication server.';
  }
  if (normalized.includes('identity_already_exists') || normalized.includes('already linked')) {
    return 'That social account is already linked to another customer profile.';
  }
  if (normalized.includes('email_exists') || normalized.includes('user_already_exists')) {
    return 'An account with this email already exists. Sign in with your existing method first, then connect this provider in Account Settings.';
  }
  if (normalized.includes('flow_state_expired') || normalized.includes('bad_oauth_state')) {
    return 'Your sign-in session expired during verification. Please try again.';
  }
  if (normalized.includes('signup_disabled') || normalized.includes('signups not allowed')) {
    return 'New registrations are currently disabled.';
  }
  return message;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const login = useAuthStore((state) => state.login);
  const logout = useAuthStore((state) => state.logout);
  const updateStoredUser = useAuthStore((state) => state.updateUser);

  const configured = isSupabaseConfigured();
  const [user, setUser] = React.useState<User | null>(null);
  const [role, setRole] = React.useState<AppRole>('customer');
  const [isLoading, setIsLoading] = React.useState(configured);

  const loadProfile = React.useCallback(
    async (
      userId: string,
      email: string | undefined,
      userMetadata?: Record<string, unknown>
    ) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return false;

      const [{ data: profile }, { data: roleRows }] = await Promise.all([
        supabase
          .from('profiles')
          .select('full_name, phone, avatar_url, account_status, created_at, updated_at')
          .eq('id', userId)
          .maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', userId),
      ]);

      if (profile && profile.account_status !== 'active') {
        setUser(null);
        setRole('customer');
        logout();
        return false;
      }

      const metaName =
        (typeof userMetadata?.full_name === 'string' && userMetadata.full_name.trim()) ||
        (typeof userMetadata?.name === 'string' && userMetadata.name.trim()) ||
        '';
      const metaAvatar =
        (typeof userMetadata?.avatar_url === 'string' && userMetadata.avatar_url.trim()) ||
        (typeof userMetadata?.picture === 'string' && userMetadata.picture.trim()) ||
        undefined;

      const resolvedRole = pickHighestRole((roleRows ?? []).map((row) => row.role));
      const nextUser: User = {
        id: userId,
        name: profile?.full_name?.trim() || metaName || email?.split('@')[0] || 'Brielle Customer',
        email: email ?? '',
        phone: profile?.phone ?? undefined,
        avatar: profile?.avatar_url ?? metaAvatar,
        role: resolvedRole as UserRole,
        createdAt: profile?.created_at ?? new Date().toISOString(),
        updatedAt: profile?.updated_at ?? new Date().toISOString(),
        isActive: (profile?.account_status ?? 'active') === 'active',
      };

      setUser(nextUser);
      setRole(resolvedRole);
      login(nextUser);
      return true;
    },
    [login, logout]
  );

  React.useEffect(() => {
    if (!configured) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      queueMicrotask(() => setIsLoading(false));
      return;
    }

    let active = true;

    supabase.auth
      .getUser()
      .then(async ({ data, error }) => {
        if (!active) return;
        if (data.user && !error) {
          await loadProfile(
            data.user.id,
            data.user.email,
            data.user.user_metadata as Record<string, unknown> | undefined
          );
        } else {
          if (error) {
            await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
          }
          setUser(null);
          setRole('customer');
          logout();
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_OUT' || !session?.user) {
        setUser(null);
        setRole('customer');
        logout();
        setIsLoading(false);
        return;
      }
      void loadProfile(
        session.user.id,
        session.user.email,
        session.user.user_metadata as Record<string, unknown> | undefined
      );
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [configured, loadProfile, login, logout]);

  const signIn = React.useCallback<AuthContextValue['signIn']>(async (email, password) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return { success: false, error: 'Supabase is not configured.' };

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const unconfirmedEmail = error.message.toLowerCase().includes('email not confirmed');
      return {
        success: false,
        error: toUserMessage(error.message),
        unconfirmedEmail,
      };
    }

    const [{ data: aalData }, { data: factorsData }] = await Promise.all([
      supabase.auth.mfa.getAuthenticatorAssuranceLevel().catch(() => ({ data: null })),
      supabase.auth.mfa.listFactors().catch(() => ({ data: null })),
    ]);

    const verifiedFactors = (factorsData?.totp ?? [])
      .filter((factor) => factor.status === 'verified')
      .map((factor) => ({
        id: factor.id,
        friendlyName: factor.friendly_name ?? 'Authenticator',
      }));

    if (aalData?.nextLevel === 'aal2' && aalData.currentLevel !== 'aal2' && verifiedFactors.length > 0) {
      return { success: true, requiresMfa: true, factors: verifiedFactors };
    }

    if (data.user) {
      await loadProfile(
        data.user.id,
        data.user.email,
        data.user.user_metadata as Record<string, unknown> | undefined
      );
    }
    return { success: true };
  }, [loadProfile]);

  const signInWithOAuth = React.useCallback<AuthContextValue['signInWithOAuth']>(
    async (provider, options) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return { success: false, error: 'Authentication service is unavailable.' };

      const nextPath = safeCustomerRedirectPath(options?.next, '/account');
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          ...(provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}),
        },
      });

      if (error) {
        return { success: false, error: toUserMessage(error.message) };
      }

      return { success: true };
    },
    []
  );

  const signInWithMagicLink = React.useCallback<AuthContextValue['signInWithMagicLink']>(
    async (email, options) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return { success: false, error: 'Authentication service is unavailable.' };

      const nextPath = safeCustomerRedirectPath(options?.next, '/account');
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          shouldCreateUser: true,
        },
      });

      if (error) {
        return { success: false, error: toUserMessage(error.message) };
      }

      return { success: true };
    },
    []
  );

  const resendVerificationEmail = React.useCallback<AuthContextValue['resendVerificationEmail']>(
    async (email) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return { success: false, error: 'Authentication service is unavailable.' };

      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/account`,
        },
      });

      if (error) {
        return { success: false, error: toUserMessage(error.message) };
      }

      return { success: true };
    },
    []
  );

  const signUp = React.useCallback<AuthContextValue['signUp']>(
    async ({ email, password, fullName, phone }) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return { success: false, error: 'Supabase is not configured.' };

      const strength = evaluatePasswordStrength(password, { email, fullName });
      if (!strength.isCompliant) {
        return { success: false, error: strength.failedRules[0] ?? 'Choose a stronger password.' };
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/account`,
          data: { full_name: fullName, phone: phone ?? null },
        },
      });

      if (error) {
        const existingAccount = error.message.toLowerCase().includes('already registered');
        return { success: false, existingAccount, error: toUserMessage(error.message) };
      }

      // Supabase anti-enumeration returns an empty identities array when the email already exists.
      if (
        !data.session &&
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        return {
          success: false,
          existingAccount: true,
          error:
            'An account with this email may already exist. Try signing in, resetting your password, or continuing with your social account.',
        };
      }

      if (data.session && data.user) {
        await loadProfile(
          data.user.id,
          data.user.email,
          data.user.user_metadata as Record<string, unknown> | undefined
        );
        return { success: true };
      }

      return { success: true, requiresVerification: true };
    },
    [loadProfile]
  );

  const signOut = React.useCallback<AuthContextValue['signOut']>(async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    setUser(null);
    setRole('customer');
    logout();
  }, [logout]);

  const resetPassword = React.useCallback<AuthContextValue['resetPassword']>(async (email) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return { success: false, error: 'Supabase is not configured.' };

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/auth/update-password`,
    });

    return error ? { success: false, error: toUserMessage(error.message) } : { success: true };
  }, []);

  const updatePassword = React.useCallback<AuthContextValue['updatePassword']>(async (password) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return { success: false, error: 'Supabase is not configured.' };

    const strength = evaluatePasswordStrength(password, {
      email: user?.email ?? undefined,
      fullName: user?.name ?? undefined,
    });
    if (!strength.isCompliant) {
      return { success: false, error: strength.failedRules[0] ?? 'Choose a stronger password.' };
    }

    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { success: false, error: toUserMessage(error.message) };

    await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined);
    return { success: true };
  }, [user]);

  const updateProfile = React.useCallback<AuthContextValue['updateProfile']>(async (updates) => {
    if (!user) return { success: false, error: 'You must be signed in.' };

    const response = await fetch('/api/account/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: updates.fullName ?? user.name,
        phone: updates.phone ?? user.phone ?? null,
        avatarUrl: updates.avatarUrl ?? user.avatar ?? null,
      }),
    });

    if (!response.ok) return { success: false, error: 'Unable to update profile.' };

    const nextUser = {
      ...user,
      ...(updates.fullName ? { name: updates.fullName } : {}),
      ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
      ...(updates.avatarUrl !== undefined ? { avatar: updates.avatarUrl } : {}),
    };
    setUser(nextUser);
    updateStoredUser(nextUser);

    return { success: true };
  }, [updateStoredUser, user]);

  const getLinkedIdentities = React.useCallback<AuthContextValue['getLinkedIdentities']>(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return { identities: [], error: 'Authentication service is unavailable.' };

    const { data, error } = await supabase.auth.getUserIdentities();
    if (error) return { identities: [], error: toUserMessage(error.message) };
    return { identities: data?.identities ?? [] };
  }, []);

  const linkOAuthProvider = React.useCallback<AuthContextValue['linkOAuthProvider']>(
    async (provider) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return { success: false, error: 'Authentication service is unavailable.' };

      const redirectTo = `${window.location.origin}/auth/callback?next=/account&flow=link`;
      const { error } = await supabase.auth.linkIdentity({
        provider,
        options: { redirectTo },
      });

      if (error) return { success: false, error: toUserMessage(error.message) };
      return { success: true };
    },
    []
  );

  const unlinkOAuthIdentity = React.useCallback<AuthContextValue['unlinkOAuthIdentity']>(
    async (identity) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return { success: false, error: 'Authentication service is unavailable.' };

      const { error } = await supabase.auth.unlinkIdentity(identity);
      if (error) return { success: false, error: toUserMessage(error.message) };
      return { success: true };
    },
    []
  );

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      role,
      isAuthenticated: Boolean(user),
      isLoading,
      isConfigured: configured,
      signIn,
      signInWithOAuth,
      signInWithMagicLink,
      resendVerificationEmail,
      signUp,
      signOut,
      resetPassword,
      updatePassword,
      updateProfile,
      getLinkedIdentities,
      linkOAuthProvider,
      unlinkOAuthIdentity,
    }),
    [
      configured,
      getLinkedIdentities,
      isLoading,
      linkOAuthProvider,
      resendVerificationEmail,
      resetPassword,
      role,
      signIn,
      signInWithMagicLink,
      signInWithOAuth,
      signOut,
      signUp,
      unlinkOAuthIdentity,
      updatePassword,
      updateProfile,
      user,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
