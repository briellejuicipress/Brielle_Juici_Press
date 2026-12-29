import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceBrandPatchSchema } from '@/lib/experience/schemas';
import {
  assertActorExperienceCapability,
  findMediaAssetUsageMap,
  getBrandSettingsOperational,
  listExperienceMediaAssets,
  listExperienceTemplates,
  listRecentAuditLogs,
  listVersionsForEntity,
  saveBrandDraft,
} from '@/lib/experience/server';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:brand-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const [brandRes, versions, auditLogs, templatesRes, mediaRes] = await Promise.all([
      getBrandSettingsOperational(),
      listVersionsForEntity('brand', 'global-brand'),
      listRecentAuditLogs(40),
      listExperienceTemplates(),
      listExperienceMediaAssets(),
    ]);

    const assetUsages = await findMediaAssetUsageMap(mediaRes.assets).catch(() => ({}));
    const brandAuditLogs = auditLogs.filter(
      (log) =>
        log.entityType === 'brand' ||
        log.entityType === 'template' ||
        log.entityType === 'media'
    );

    return NextResponse.json(
      {
        ...brandRes,
        versions,
        auditLogs: brandAuditLogs,
        templates: templatesRes.templates,
        assets: mediaRes.assets,
        assetUsages,
      },
      {
        headers: { 'Cache-Control': 'private, no-store' },
      }
    );
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:brand-write', 30, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.brand' });
    if (!auth.ok) return auth.response;

    await assertActorExperienceCapability({
      userId: auth.userId,
      roles: auth.context.roles,
      capability: 'experience.brand',
    });

    const raw = await request.json().catch(() => null);
    const parsed = experienceBrandPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid brand settings payload' },
        { status: 400 }
      );
    }

    const brand = await saveBrandDraft(parsed.data, auth.userId);
    return NextResponse.json({ brand });
  } catch (error) {
    return experienceApiError(error);
  }
}
