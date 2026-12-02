import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/security/rate-limit';
import { safeRedirectPath } from '@/lib/auth/safe-redirect';

const callbackSchema = z.object({
  code: z.string().trim().min(1).max(500),
  next: z.string().trim().max(300).optional(),
});

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'auth:callback', 20, 60_000);
  if (limited) return limited;

  const { searchParams, origin } = new URL(request.url);
  const next = safeRedirectPath(searchParams.get('next'));
  const parsed = callbackSchema.safeParse({
    code: searchParams.get('code') ?? undefined,
    next,
  });

  if (parsed.success) {
    const supabase = await getSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(parsed.data.code);
      if (!error) return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/account?error=auth_callback`);
}
