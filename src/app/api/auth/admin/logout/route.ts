import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { invalidateOwnerSessionsServer } from '@/lib/auth/owner';
import {
  clearAdminSessionCookie,
  revokeAdminSessionByCookie,
} from '@/lib/auth/admin-session';
import { ADMIN_SESSION_COOKIE_NAME } from '@/lib/auth/admin-session-policy';
import { recordSecurityAudit } from '@/lib/security/server-audit';

export const dynamic = 'force-dynamic';

const logoutSchema = z
  .object({
    scope: z.enum(['current', 'all']).optional(),
  })
  .optional();

export async function POST(request: NextRequest) {
  let scope: 'current' | 'all' = 'current';
  try {
    const body = (await request.json().catch(() => ({}))) as unknown;
    const parsed = logoutSchema.safeParse(body);
    if (parsed.success && parsed.data?.scope) {
      scope = parsed.data.scope;
    }
  } catch {
    scope = 'current';
  }

  const supabase = await getSupabaseServerClient();
  const rawCookie = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value ?? null;

  if (supabase) {
    const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    const userId = data.user?.id ?? null;

    if (userId) {
      if (scope === 'all') {
        await invalidateOwnerSessionsServer(userId, 'owner_global_signout');
        await supabase.auth.signOut({ scope: 'global' }).catch(() => undefined);
      } else {
        await revokeAdminSessionByCookie(userId, rawCookie, 'owner_signout');
        await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      }
      await recordSecurityAudit('admin.logout', {
        actorId: userId,
        details: { scope },
      });
    } else {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    }
  }

  const response = NextResponse.json(
    { ok: true },
    { headers: { 'Cache-Control': 'private, no-store, no-cache, must-revalidate' } }
  );
  clearAdminSessionCookie(response);
  return response;
}
