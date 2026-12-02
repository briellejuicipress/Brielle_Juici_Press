import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { getSupabaseEnvironment } from './config';
import { getCurrentUserRoleStrict, getCurrentUserRolesStrict } from '@/lib/auth/get-user-role';
import type { AppRole } from '@/lib/auth/roles';

export async function getSupabaseServerClient(): Promise<SupabaseClient<Database> | null> {
  const environment = getSupabaseEnvironment();
  if (!environment.isConfigured) return null;

  const cookieStore = await cookies();

  return createServerClient<Database>(environment.url, environment.anonKey, {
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
}

export async function getCurrentUser(): Promise<User | null> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user ?? null;
}

export async function getCurrentUserRoles(): Promise<AppRole[]> {
  return getCurrentUserRolesStrict();
}

export async function getCurrentUserRole(): Promise<AppRole | null> {
  return getCurrentUserRoleStrict();
}
