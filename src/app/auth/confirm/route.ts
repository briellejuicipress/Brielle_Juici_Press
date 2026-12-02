import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/security/rate-limit';
import { safeRedirectPath } from '@/lib/auth/safe-redirect';

const OTP_TYPES: readonly EmailOtpType[] = [
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
];

const confirmSchema = z.object({
  token_hash: z.string().trim().min(1).max(500),
  type: z.enum(OTP_TYPES as [EmailOtpType, ...EmailOtpType[]]),
  next: z.string().trim().max(300).optional(),
});

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'auth:confirm', 20, 60_000);
  if (limited) return limited;

  const { searchParams, origin } = new URL(request.url);
  const next = safeRedirectPath(searchParams.get('next'));
  const parsed = confirmSchema.safeParse({
    token_hash: searchParams.get('token_hash') ?? undefined,
    type: searchParams.get('type') ?? undefined,
    next,
  });

  if (parsed.success) {
    const supabase = await getSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.verifyOtp({
        type: parsed.data.type,
        token_hash: parsed.data.token_hash,
      });
      if (!error) return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/account?error=auth_callback`);
}
