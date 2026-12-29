import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { EXPERIENCE_CAMPAIGN_KINDS, type ExperienceCampaignKind } from '@/lib/experience/types';
import { experienceCampaignInputSchema } from '@/lib/experience/schemas';
import {
  assertActorExperienceCapability,
  createExperienceCampaign,
  listExperienceCampaigns,
} from '@/lib/experience/server';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:campaigns-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const kindParam = new URL(request.url).searchParams.get('kind');
    const kind =
      kindParam && (EXPERIENCE_CAMPAIGN_KINDS as readonly string[]).includes(kindParam)
        ? (kindParam as ExperienceCampaignKind)
        : undefined;

    const result = await listExperienceCampaigns(kind);
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:campaigns-write', 30, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    await assertActorExperienceCapability({
      userId: auth.userId,
      roles: auth.context.roles,
      capability: 'experience.campaigns',
    });

    const raw = await request.json().catch(() => null);
    const parsed = experienceCampaignInputSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid campaign details' },
        { status: 400 }
      );
    }

    const campaign = await createExperienceCampaign(parsed.data, auth.userId);
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    return experienceApiError(error);
  }
}
