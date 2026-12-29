import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { resolveSiteUrl } from '@/lib/seo/site-config';
import {
  exchangeAndStoreSocialOAuthToken,
  verifySocialOAuthCookiePayload,
} from '@/lib/experience/social-integrations';
import { SOCIAL_PLATFORMS, type SocialPlatform } from '@/lib/experience/types';

export const dynamic = 'force-dynamic';

const platformSchema = z.enum(SOCIAL_PLATFORMS);

interface RouteContext {
  params: Promise<{ platform: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const origin = resolveSiteUrl();
  const { platform } = await context.params;
  const valid = platformSchema.safeParse(platform);
  if (!valid.success) {
    return NextResponse.redirect(
      new URL('/admin/experience/social?tab=accounts&social_error=invalid_platform', origin)
    );
  }

  const auth = await authorizeApi({
    permission: 'experience.publish',
    requireOwner: true,
  });
  if (!auth.ok) {
    return NextResponse.redirect(
      new URL('/admin/login?next=/admin/experience/social', origin)
    );
  }

  const typedPlatform = valid.data as SocialPlatform;
  const cookieName = `bjp_social_oauth_${typedPlatform}`;
  const finishRedirect = (suffix: string) => {
    const res = NextResponse.redirect(new URL(`/admin/experience/social${suffix}`, origin));
    res.cookies.delete(cookieName);
    return res;
  };

  const url = new URL(request.url);
  const denied = url.searchParams.get('error');
  if (denied) {
    return finishRedirect(
      `?tab=accounts&social_error=${encodeURIComponent(denied)}&platform=${typedPlatform}`
    );
  }

  const code = url.searchParams.get('code')?.trim();
  const state = url.searchParams.get('state')?.trim() || '';
  const cookiePayload = request.cookies.get(cookieName)?.value || '';
  const verified = verifySocialOAuthCookiePayload({
    cookieValue: cookiePayload,
    returnedState: state,
    expectedPlatform: typedPlatform,
    expectedActorId: auth.userId,
  });

  if (!code || !verified.ok || !verified.pkceVerifier) {
    return finishRedirect(`?tab=accounts&social_error=invalid_oauth_state&platform=${typedPlatform}`);
  }

  const redirectUri = `${origin}/api/admin/experience/social/accounts/${typedPlatform}/oauth/callback`;
  const exchange = await exchangeAndStoreSocialOAuthToken({
    platform: typedPlatform,
    code,
    redirectUri,
    pkceVerifier: verified.pkceVerifier,
    actorId: auth.userId,
  });

  if (!exchange.ok) {
    return finishRedirect(
      `?tab=accounts&social_error=${encodeURIComponent(exchange.error || 'exchange_failed')}&platform=${typedPlatform}`
    );
  }

  return finishRedirect(`?tab=accounts&social_connected=${typedPlatform}`);
}
