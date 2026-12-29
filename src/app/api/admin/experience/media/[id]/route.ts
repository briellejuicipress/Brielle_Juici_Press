import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceMediaPatchSchema } from '@/lib/experience/schemas';
import { updateExperienceMediaAsset } from '@/lib/experience/server';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:media-write', 30, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const raw = await request.json().catch(() => null);
    const parsed = experienceMediaPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid media metadata update' },
        { status: 400 }
      );
    }

    const asset = await updateExperienceMediaAsset(id, parsed.data, auth.userId);
    if (!asset) return NextResponse.json({ error: 'Media asset not found' }, { status: 404 });

    return NextResponse.json({ asset });
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:media-delete', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'experience.publish',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const asset = await updateExperienceMediaAsset(id, { isArchived: true }, auth.userId);
    if (!asset) return NextResponse.json({ error: 'Media asset not found' }, { status: 404 });

    return NextResponse.json({ success: true });
  } catch (error) {
    return experienceApiError(error);
  }
}
