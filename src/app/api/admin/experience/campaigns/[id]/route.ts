import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceCampaignPatchSchema } from '@/lib/experience/schemas';
import {
  assertActorExperienceCapability,
  updateExperienceCampaign,
} from '@/lib/experience/server';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:campaigns-write', 40, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    await assertActorExperienceCapability({
      userId: auth.userId,
      roles: auth.context.roles,
      capability: 'experience.campaigns',
    });

    const { id } = await context.params;
    const raw = await request.json().catch(() => null);
    const parsed = experienceCampaignPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid campaign update' },
        { status: 400 }
      );
    }

    const campaign = await updateExperienceCampaign(id, parsed.data, auth.userId);
    if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });

    return NextResponse.json({ campaign });
  } catch (error) {
    return experienceApiError(error);
  }
}
