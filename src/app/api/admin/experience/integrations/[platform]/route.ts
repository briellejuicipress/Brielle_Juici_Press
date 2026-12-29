import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceAdIntegrationPatchSchema } from '@/lib/experience/schemas';
import {
  listAdIntegrationsOperational,
  revokeAdIntegration,
  updateAdIntegrationConfig,
} from '@/lib/experience/ad-integrations';
import type { ExternalAdPlatform } from '@/lib/experience/types';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

const platformSchema = z.enum(['meta_ads', 'google_ads', 'tiktok_ads']);
const actionSchema = z.object({
  action: z.enum(['revoke', 'sync']),
});

interface RouteContext {
  params: Promise<{ platform: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:integrations-write', 30, 60_000);
  if (limited) return limited;

  try {
    const { platform } = await context.params;
    const validPlatform = platformSchema.safeParse(platform);
    if (!validPlatform.success) {
      return NextResponse.json({ error: 'Unknown advertising platform' }, { status: 400 });
    }

    const auth = await authorizeApi({
      permission: 'experience.publish',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    const raw = await request.json().catch(() => null);
    const parsed = experienceAdIntegrationPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid spending limit or account settings' },
        { status: 400 }
      );
    }

    const integration = await updateAdIntegrationConfig(
      validPlatform.data as ExternalAdPlatform,
      parsed.data,
      auth.userId
    );
    return NextResponse.json({ integration });
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:integrations-action', 25, 60_000);
  if (limited) return limited;

  try {
    const { platform } = await context.params;
    const validPlatform = platformSchema.safeParse(platform);
    if (!validPlatform.success) {
      return NextResponse.json({ error: 'Unknown advertising platform' }, { status: 400 });
    }

    const raw = await request.json().catch(() => null);
    const parsed = actionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Unsupported integration action' }, { status: 400 });
    }

    if (parsed.data.action === 'revoke') {
      const auth = await authorizeApi({
        permission: 'experience.publish',
        requireOwner: true,
        requireRecentReauth: true,
      });
      if (!auth.ok) return auth.response;

      const integration = await revokeAdIntegration(
        validPlatform.data as ExternalAdPlatform,
        auth.userId
      );
      return NextResponse.json({ integration });
    }

    // Sync action requires read permission & valid live OAuth connection
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const { integrations } = await listAdIntegrationsOperational();
    const target = integrations.find((i) => i.platform === validPlatform.data);
    if (!target || target.connectionStatus !== 'connected' || !target.hasStoredToken) {
      return NextResponse.json(
        {
          error: `${target?.displayName ?? platform} is not connected via OAuth (${target?.missingEnvVars.length ? `missing ${target.missingEnvVars.join(', ')}` : 'connect your ad account first'}). Sync skipped without fabricating external metrics.`,
          code: 'OAUTH_CONNECTION_REQUIRED',
          blocked: true,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      synced: false,
      integration: target,
      message: 'Ad account OAuth token verified; configure an Ad Account ID to query insights.',
    });
  } catch (error) {
    return experienceApiError(error);
  }
}
