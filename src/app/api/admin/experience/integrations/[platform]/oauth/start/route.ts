import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { resolveSiteUrl } from '@/lib/seo/site-config';
import {
  buildExternalAdOAuthStart,
  signAdOAuthState,
} from '@/lib/experience/ad-integrations';
import type { ExternalAdPlatform } from '@/lib/experience/types';

export const dynamic = 'force-dynamic';

const platformSchema = z.enum(['meta_ads', 'google_ads', 'tiktok_ads']);

interface RouteContext {
  params: Promise<{ platform: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:integrations-oauth', 20, 60_000);
  if (limited) return limited;

  const { platform } = await context.params;
  const validPlatform = platformSchema.safeParse(platform);
  if (!validPlatform.success) {
    return NextResponse.json({ error: 'Unknown advertising platform' }, { status: 400 });
  }

  const auth = await authorizeApi({
    permission: 'experience.publish',
    requireOwner: true,
  });
  if (!auth.ok) return auth.response;

  const typedPlatform = validPlatform.data as ExternalAdPlatform;
  const origin = resolveSiteUrl();
  const redirectUri = `${origin}/api/admin/experience/integrations/${typedPlatform}/oauth/callback`;
  const state = signAdOAuthState(typedPlatform, auth.userId);
  const start = buildExternalAdOAuthStart({
    platform: typedPlatform,
    redirectUri,
    state,
  });

  if (!start.configured) {
    return NextResponse.json(
      {
        blocked: true,
        error: 'Platform OAuth client credentials are not configured on the server.',
        missingEnvVars: start.missingEnvVars,
      },
      { status: 412 }
    );
  }

  const response = NextResponse.redirect(start.authorizeUrl);
  response.cookies.set(`bjp_ad_oauth_${typedPlatform}`, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 600,
    path: '/api/admin/experience/integrations',
  });
  return response;
}
