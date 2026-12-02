'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { getSupabaseEnvironment } from './config';

let browserClient: SupabaseClient<Database> | null = null;

export function getSupabaseBrowserClient(): SupabaseClient<Database> | null {
  if (typeof window === 'undefined') return null;

  const environment = getSupabaseEnvironment();
  if (!environment.isConfigured) return null;

  if (!browserClient) {
    browserClient = createBrowserClient<Database>(environment.url, environment.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return browserClient;
}

export const isBrowserAuthEnabled = (): boolean => getSupabaseEnvironment().isConfigured;
