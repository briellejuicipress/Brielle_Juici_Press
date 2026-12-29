import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { resolveSiteUrl } from '@/lib/seo/site-config';
import {
  buildSocialOAuthStart,
  createPkceChallenge,
  extractSocialOAuthStateParam,
  signSocialOAuthCookiePayload,
} from '@/lib/experience/social-integrations';
import { SOCIAL_PLATFORMS, type SocialPlatform } from '@/lib/experience/types';

export const dynamic = 'force-dynamic';

const platformSchema = z.enum(SOCIAL_PLATFORMS);

interface RouteContext {
  params: Promise<{ platform: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:social-oauth-start', 20, 60_000);
  if (limited) return limited;

  const { platform } = await context.params;
  const valid = platformSchema.safeParse(platform);
  if (!valid.success) {
    return NextResponse.json({ error: 'Unknown social platform' }, { status: 400 });
  }

  const auth = await authorizeApi({
    permission: 'experience.publish',
    requireOwner: true,
  });
  if (!auth.ok) return auth.response;

  const typedPlatform = valid.data as SocialPlatform;
  const origin = resolveSiteUrl();
  const redirectUri = `${origin}/api/admin/experience/social/accounts/${typedPlatform}/oauth/callback`;
  const pkce = createPkceChallenge();
  const cookiePayload = signSocialOAuthCookiePayload({
    platform: typedPlatform,
    actorId: auth.userId,
    pkceVerifier: pkce.verifier,
  });
  const stateParam = extractSocialOAuthStateParam(cookiePayload);

  const start = buildSocialOAuthStart({
    platform: typedPlatform,
    redirectUri,
    state: stateParam,
    pkceChallenge: pkce.challenge,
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
  response.cookies.set(`bjp_social_oauth_${typedPlatform}`, cookiePayload, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 600,
    path: '/api/admin/experience/social/accounts',
  });
  return response;
}
