import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import type { User } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { getSupabaseEnvironment } from './config';
import { isAppRole, pickHighestRoleOrNull, type AppRole } from '@/lib/auth/roles';

export interface UpdatedSession {
  response: NextResponse;
  user: User | null;
  role: AppRole | null;
  roles: AppRole[];
}

export async function updateSession(request: NextRequest): Promise<UpdatedSession> {
  let response = NextResponse.next({ request });
  const environment = getSupabaseEnvironment();

  if (!environment.isConfigured) {
    return { response, user: null, role: null, roles: [] };
  }

  const supabase = createServerClient<Database>(environment.url, environment.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, {
            ...options,
            secure: options?.secure ?? process.env.NODE_ENV === 'production',
          })
        );
      },
    },
  });

  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user ?? null;

  let roles: AppRole[] = [];
  if (user) {
    const [profileResult, rolesResult] = await Promise.all([
      supabase.from('profiles').select('account_status').eq('id', user.id).maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', user.id),
    ]);
    if (!profileResult.error && profileResult.data?.account_status === 'active' && !rolesResult.error) {
      roles = (rolesResult.data ?? []).map((row) => row.role).filter(isAppRole);
    }
  }

  return { response, user, role: pickHighestRoleOrNull(roles), roles };
}
