import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  resolveOAuthCallbackErrorKey,
  resolveTrustedRequestOrigin,
  safeCustomerRedirectPath,
} from '@/lib/auth/oauth-providers';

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

  const { searchParams } = new URL(request.url);
  const origin = resolveTrustedRequestOrigin(request.url, request.headers);
  const next = safeCustomerRedirectPath(searchParams.get('next'), '/account');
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

      if (error) {
        const errKey = resolveOAuthCallbackErrorKey({
          error: error.message,
          errorCode: (error as { code?: string }).code ?? null,
        });
        return NextResponse.redirect(`${origin}/login?error=${errKey}`);
      }

      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('account_status')
          .eq('id', userData.user.id)
          .maybeSingle();

        if (profile && profile.account_status !== 'active') {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
          return NextResponse.redirect(`${origin}/login?error=account_suspended`);
        }
      }

      const targetUrl = new URL(next, origin);
      if (targetUrl.origin !== origin) {
        return NextResponse.redirect(`${origin}/account`);
      }

      return NextResponse.redirect(targetUrl.toString());
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback`);
}
