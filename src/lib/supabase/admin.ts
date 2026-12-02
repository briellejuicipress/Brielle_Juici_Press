import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { getServiceRoleKey, getSupabaseEnvironment } from './config';

export function createSupabaseAdminClient(): SupabaseClient<Database> | null {
  if (typeof window !== 'undefined') {
    throw new Error('createSupabaseAdminClient must never be called in the browser.');
  }

  const { url, isConfigured } = getSupabaseEnvironment();
  const serviceRoleKey = getServiceRoleKey();
  if (!isConfigured || !serviceRoleKey) return null;

  return createClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function isServiceRoleConfigured(): boolean {
  return Boolean(getSupabaseEnvironment().url && getSupabaseEnvironment().serviceRoleKey);
}
