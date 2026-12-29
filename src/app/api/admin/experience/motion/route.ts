import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { APPROVED_MOTION_PRESETS } from '@/lib/experience/presets';
import { experienceMotionEnginePatchSchema } from '@/lib/experience/schemas';
import {
  assertActorExperienceCapability,
  getMotionEngineOperational,
  listExperienceMediaAssets,
  listVersionsForEntity,
  updateMotionEngineSettings,
} from '@/lib/experience/server';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:motion-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const [{ settings, schemaReady }, mediaRes, versions] = await Promise.all([
      getMotionEngineOperational(),
      listExperienceMediaAssets(),
      listVersionsForEntity('motion', 'global-motion-engine'),
    ]);

    return NextResponse.json(
      {
        settings,
        presets: APPROVED_MOTION_PRESETS,
        mediaAssets: mediaRes.assets,
        versions,
        schemaReady,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:motion-write', 40, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    const raw = await request.json().catch(() => null);
    const parsed = experienceMotionEnginePatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid motion engine configuration' },
        { status: 400 }
      );
    }

    const isLivePublish =
      parsed.data.resetToDefaults ||
      parsed.data.action === 'publish' ||
      parsed.data.action === 'rollback' ||
      parsed.data.action === 'restore_defaults' ||
      parsed.data.action === undefined;
    await assertActorExperienceCapability({
      userId: auth.userId,
      roles: auth.context.roles,
      capability: isLivePublish ? 'experience.publish' : 'experience.write',
    });

    const settings = await updateMotionEngineSettings(parsed.data, auth.userId);
    const versions = await listVersionsForEntity('motion', 'global-motion-engine');
    return NextResponse.json({ settings, versions });
  } catch (error) {
    return experienceApiError(error);
  }
}
