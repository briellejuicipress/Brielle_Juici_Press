export interface SupabaseEnvironment {
  url: string;
  anonKey: string;
  serviceRoleKey: string | null;
  isConfigured: boolean;
}

function readPublicEnvironment(): SupabaseEnvironment {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim() || null;

  const hasValidUrl = /^https?:\/\//.test(url);
  const hasValidAnonKey = anonKey.length > 20;

  return {
    url,
    anonKey,
    serviceRoleKey,
    isConfigured: hasValidUrl && hasValidAnonKey,
  };
}

export function getSupabaseEnvironment(): SupabaseEnvironment {
  return readPublicEnvironment();
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnvironment().isConfigured;
}

export function getServiceRoleKey(): string | null {
  if (typeof window !== 'undefined') {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is server-only and must never be read in the browser.');
  }
  return readPublicEnvironment().serviceRoleKey;
}
