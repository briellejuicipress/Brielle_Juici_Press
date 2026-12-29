import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { clearAdminSessionCookie } from '@/lib/auth/admin-session';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * Server-side customer logout endpoint that clears Supabase SSR session cookies
 * and any elevated admin session cookie cleanly.
 */
export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'auth:logout', 30, 60_000);
  if (limited) return limited;

  const supabase = await getSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
  }

  const response = NextResponse.json(
    { ok: true },
    {
      status: 200,
      headers: {
        'Cache-Control': 'private, no-store, no-cache, must-revalidate',
      },
    }
  );
  clearAdminSessionCookie(response);
  return response;
}
