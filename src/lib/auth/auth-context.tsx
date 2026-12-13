'use client';

import * as React from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { useAuthStore } from '@/hooks/store';
import { pickHighestRole, type AppRole } from '@/lib/auth/roles';
import type { User, UserRole } from '@/types';

import { evaluatePasswordStrength } from './password-policy';

interface AuthResult {
  success: boolean;
  error?: string;
}

interface SignInResult extends AuthResult {
  requiresMfa?: boolean;
  factors?: Array<{ id: string; friendlyName: string }>;
}

interface SignUpResult extends AuthResult {
  requiresVerification?: boolean;
}

export interface AuthContextValue {
  user: User | null;
  role: AppRole;
  isAuthenticated: boolean;
  isLoading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signUp: (params: { email: string; password: string; fullName: string; phone?: string }) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  updateProfile: (updates: { fullName?: string; phone?: string; avatarUrl?: string }) => Promise<AuthResult>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

function toUserMessage(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials')) return 'Invalid email or password.';
  if (normalized.includes('email not confirmed')) return 'Please confirm your email address before signing in.';
  if (normalized.includes('user already registered')) return 'Unable to complete registration with those details.';
  if (normalized.includes('password should be at least')) return 'Password must be at least 12 characters.';
  if (normalized.includes('rate limit')) return 'Too many attempts. Please try again shortly.';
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
    async (userId: string, email: string | undefined) => {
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

      const resolvedRole = pickHighestRole((roleRows ?? []).map((row) => row.role));
      const nextUser: User = {
        id: userId,
        name: profile?.full_name || email?.split('@')[0] || 'Brielle Customer',
        email: email ?? '',
        phone: profile?.phone ?? undefined,
        avatar: profile?.avatar_url ?? undefined,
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
      .then(async ({ data }) => {
        if (!active) return;
        if (data.user) {
          await loadProfile(data.user.id, data.user.email);
        } else {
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
      void loadProfile(session.user.id, session.user.email);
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
    if (error) return { success: false, error: toUserMessage(error.message) };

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

    if (data.user) await loadProfile(data.user.id, data.user.email);
    return { success: true };
  }, [loadProfile]);

  const signUp = React.useCallback<AuthContextValue['signUp']>(async ({ email, password, fullName, phone }) => {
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

    if (error) return { success: false, error: toUserMessage(error.message) };

    if (data.session && data.user) {
      await loadProfile(data.user.id, data.user.email);
      return { success: true };
    }

    return { success: true, requiresVerification: true };
  }, [loadProfile]);

  const signOut = React.useCallback<AuthContextValue['signOut']>(async () => {
    await fetch('/api/auth/admin/logout', { method: 'POST' }).catch(() => undefined);
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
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

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      role,
      isAuthenticated: Boolean(user),
      isLoading,
      isConfigured: configured,
      signIn,
      signUp,
      signOut,
      resetPassword,
      updatePassword,
      updateProfile,
    }),
    [configured, isLoading, resetPassword, role, signIn, signOut, signUp, updatePassword, updateProfile, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
