import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { resolveSiteUrl } from '@/lib/seo/site-config';
import {
  exchangeAndStoreAdOAuthToken,
  verifyAdOAuthState,
} from '@/lib/experience/ad-integrations';
import type { ExternalAdPlatform } from '@/lib/experience/types';

export const dynamic = 'force-dynamic';

const platformSchema = z.enum(['meta_ads', 'google_ads', 'tiktok_ads']);

interface RouteContext {
  params: Promise<{ platform: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { platform } = await context.params;
  const validPlatform = platformSchema.safeParse(platform);
  if (!validPlatform.success) {
    return NextResponse.redirect(new URL('/admin/experience/ads?integration_error=invalid_platform', resolveSiteUrl()));
  }

  const auth = await authorizeApi({
    permission: 'experience.publish',
    requireOwner: true,
  });
  if (!auth.ok) {
    return NextResponse.redirect(new URL('/admin/login?next=/admin/experience/ads', resolveSiteUrl()));
  }

  const typedPlatform = validPlatform.data as ExternalAdPlatform;
  const url = new URL(request.url);
  const code = url.searchParams.get('code')?.trim() || url.searchParams.get('auth_code')?.trim();
  const state = url.searchParams.get('state')?.trim() || '';
  const cookieState = request.cookies.get(`bjp_ad_oauth_${typedPlatform}`)?.value || '';

  const finishRedirect = (suffix: string) => {
    const res = NextResponse.redirect(new URL(`/admin/experience/ads${suffix}`, resolveSiteUrl()));
    res.cookies.delete(`bjp_ad_oauth_${typedPlatform}`);
    return res;
  };

  if (!code || !state || state !== cookieState || !verifyAdOAuthState(state, typedPlatform, auth.userId)) {
    return finishRedirect(`?integration_error=invalid_oauth_state&platform=${typedPlatform}`);
  }

  const redirectUri = `${resolveSiteUrl()}/api/admin/experience/integrations/${typedPlatform}/oauth/callback`;
  const result = await exchangeAndStoreAdOAuthToken({
    platform: typedPlatform,
    code,
    redirectUri,
    actorId: auth.userId,
  });

  if (!result.ok) {
    return finishRedirect(`?integration_error=exchange_failed&platform=${typedPlatform}`);
  }

  return finishRedirect(`?integration_connected=${typedPlatform}`);
}
