import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  resolveOAuthCallbackErrorKey,
  resolveTrustedRequestOrigin,
  safeCustomerRedirectPath,
} from '@/lib/auth/oauth-providers';

const callbackSchema = z.object({
  code: z.string().trim().min(1).max(1000),
  next: z.string().trim().max(300).optional(),
});

function extractMetaString(meta: Record<string, unknown> | undefined, keys: string[]): string | null {
  if (!meta) return null;
  for (const key of keys) {
    const value = meta[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'auth:callback', 20, 60_000);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const origin = resolveTrustedRequestOrigin(request.url, request.headers);
  const next = safeCustomerRedirectPath(searchParams.get('next'), '/account');
  const flow = searchParams.get('flow') === 'link' ? 'link' : 'signin';

  const providerError = searchParams.get('error');
  if (providerError) {
    const errKey = resolveOAuthCallbackErrorKey({
      error: providerError,
      errorCode: searchParams.get('error_code'),
      errorDescription: searchParams.get('error_description'),
    });
    const errorTarget = new URL(flow === 'link' ? '/account' : '/login', origin);
    errorTarget.searchParams.set('error', errKey);
    if (flow !== 'link' && next !== '/account') {
      errorTarget.searchParams.set('next', next);
    }
    return NextResponse.redirect(errorTarget.toString());
  }

  const parsed = callbackSchema.safeParse({
    code: searchParams.get('code') ?? undefined,
    next,
  });

  if (parsed.success) {
    const supabase = await getSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(parsed.data.code);
      if (error) {
        const errKey = resolveOAuthCallbackErrorKey({
          error: error.message,
          errorCode: (error as { code?: string }).code ?? null,
        });
        const errorTarget = new URL(flow === 'link' ? '/account' : '/login', origin);
        errorTarget.searchParams.set('error', errKey);
        return NextResponse.redirect(errorTarget.toString());
      }

      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) {
        return NextResponse.redirect(`${origin}/login?error=auth_callback`);
      }

      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url, account_status')
        .eq('id', user.id)
        .maybeSingle();

      if (existingProfile && existingProfile.account_status !== 'active') {
        await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
        return NextResponse.redirect(`${origin}/login?error=account_suspended`);
      }

      const meta = user.user_metadata as Record<string, unknown> | undefined;
      const metaName = extractMetaString(meta, ['full_name', 'name']);
      const metaAvatar = extractMetaString(meta, ['avatar_url', 'picture']);

      if (!existingProfile) {
        const admin = createSupabaseAdminClient();
        if (admin) {
          await admin
            .from('profiles')
            .upsert(
              {
                id: user.id,
                email: user.email ?? '',
                full_name: metaName ?? '',
                avatar_url: metaAvatar,
              },
              { onConflict: 'id', ignoreDuplicates: true }
            );
          await admin
            .from('user_roles')
            .upsert(
              { user_id: user.id, role: 'customer' },
              { onConflict: 'user_id,role', ignoreDuplicates: true }
            );
        }
      } else {
        const patch: { full_name?: string; avatar_url?: string } = {};
        if (!existingProfile.full_name?.trim() && metaName) {
          patch.full_name = metaName;
        }
        if (!existingProfile.avatar_url?.trim() && metaAvatar) {
          patch.avatar_url = metaAvatar;
        }
        if (Object.keys(patch).length > 0) {
          await supabase.from('profiles').update(patch).eq('id', user.id);
        }
      }

      const targetUrl = new URL(next, origin);
      if (targetUrl.origin !== origin) {
        return NextResponse.redirect(`${origin}/account`);
      }

      if (next === '/account' || flow === 'link') {
        const createdMs = Date.parse(user.created_at ?? '');
        const lastSignInMs = Date.parse(user.last_sign_in_at ?? '');
        const identitiesCount = Array.isArray(user.identities) ? user.identities.length : 0;
        const isExisting =
          identitiesCount > 1 ||
          (Number.isFinite(createdMs) && Number.isFinite(lastSignInMs) && lastSignInMs - createdMs > 60_000);

        targetUrl.searchParams.set(
          'auth_notice',
          flow === 'link' ? 'linked' : isExisting ? 'welcome_back' : 'welcome'
        );
      }

      return NextResponse.redirect(targetUrl.toString());
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback`);
}
