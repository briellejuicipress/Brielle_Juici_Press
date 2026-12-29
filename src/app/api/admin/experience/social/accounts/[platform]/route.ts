import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  experienceSocialAccountActionSchema,
  experienceSocialAccountPatchSchema,
} from '@/lib/experience/schemas';
import {
  disconnectSocialAccount,
  refreshSocialAccountToken,
  syncSocialAccountMetrics,
  updateSocialAccountSettings,
} from '@/lib/experience/social-integrations';
import { SOCIAL_PLATFORMS, type SocialPlatform } from '@/lib/experience/types';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

const platformSchema = z.enum(SOCIAL_PLATFORMS);

interface RouteContext {
  params: Promise<{ platform: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:social-account-write', 30, 60_000);
  if (limited) return limited;

  try {
    const { platform } = await context.params;
    const valid = platformSchema.safeParse(platform);
    if (!valid.success) {
      return NextResponse.json({ error: 'Unknown social platform' }, { status: 400 });
    }

    const auth = await authorizeApi({
      permission: 'experience.publish',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    const raw = await request.json().catch(() => null);
    const parsed = experienceSocialAccountPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid social account configuration' },
        { status: 400 }
      );
    }

    const account = await updateSocialAccountSettings(
      valid.data as SocialPlatform,
      parsed.data,
      auth.userId
    );
    return NextResponse.json({ account });
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:social-account-action', 25, 60_000);
  if (limited) return limited;

  try {
    const { platform } = await context.params;
    const valid = platformSchema.safeParse(platform);
    if (!valid.success) {
      return NextResponse.json({ error: 'Unknown social platform' }, { status: 400 });
    }

    const raw = await request.json().catch(() => null);
    const parsed = experienceSocialAccountActionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Unsupported social account action' }, { status: 400 });
    }

    const typedPlatform = valid.data as SocialPlatform;

    if (parsed.data.action === 'disconnect') {
      const auth = await authorizeApi({
        permission: 'experience.publish',
        requireOwner: true,
        requireRecentReauth: true,
      });
      if (!auth.ok) return auth.response;

      const account = await disconnectSocialAccount(typedPlatform, auth.userId);
      return NextResponse.json({ account });
    }

    if (parsed.data.action === 'refresh_token') {
      const auth = await authorizeApi({
        permission: 'experience.publish',
        requireOwner: true,
      });
      if (!auth.ok) return auth.response;

      const refreshed = await refreshSocialAccountToken(typedPlatform, auth.userId);
      return NextResponse.json(refreshed, { status: refreshed.ok ? 200 : 409 });
    }

    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const synced = await syncSocialAccountMetrics(typedPlatform, auth.userId);
    if (synced.blocked) {
      return NextResponse.json(
        {
          error: synced.message,
          code: 'OAUTH_CONNECTION_REQUIRED',
          blocked: true,
          account: synced.account,
        },
        { status: 409 }
      );
    }

    return NextResponse.json(synced);
  } catch (error) {
    return experienceApiError(error);
  }
}
