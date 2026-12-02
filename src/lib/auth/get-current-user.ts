import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { Database } from '@/lib/supabase/database.types';
import { getSupabaseEnvironment } from '@/lib/supabase/config';
import { isAppRole, pickHighestRoleOrNull, type AppRole } from './roles';

export type AccountStatus = Database['public']['Enums']['account_status'];

export interface CurrentUser {
  id: string;
  email: string | null;
  accountStatus: AccountStatus;
}

export interface AuthorizationContext {
  user: CurrentUser;
  roles: AppRole[];
  role: AppRole | null;
}

export async function getAuthorizationContext(): Promise<AuthorizationContext | null> {
  const environment = getSupabaseEnvironment();
  if (!environment.isConfigured) return null;

  const cookieStore = await cookies();
  const supabase = createServerClient<Database>(environment.url, environment.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, {
              ...options,
              secure: options?.secure ?? process.env.NODE_ENV === 'production',
            })
          );
        } catch {
          return;
        }
      },
    },
  });

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return null;

  const [profileResult, rolesResult] = await Promise.all([
    supabase.from('profiles').select('account_status').eq('id', authData.user.id).maybeSingle(),
    supabase.from('user_roles').select('role').eq('user_id', authData.user.id),
  ]);

  if (profileResult.error || rolesResult.error) return null;
  if (!profileResult.data || profileResult.data.account_status !== 'active') return null;

  const roles = (rolesResult.data ?? [])
    .map((row) => row.role)
    .filter(isAppRole);

  return {
    user: {
      id: authData.user.id,
      email: authData.user.email ?? null,
      accountStatus: profileResult.data.account_status,
    },
    roles,
    role: pickHighestRoleOrNull(roles),
  };
}

export async function getCurrentUserRecord(): Promise<CurrentUser | null> {
  return (await getAuthorizationContext())?.user ?? null;
}
