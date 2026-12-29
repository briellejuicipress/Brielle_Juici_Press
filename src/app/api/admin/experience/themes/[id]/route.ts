import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceThemePatchSchema } from '@/lib/experience/schemas';
import { updateExperienceTheme } from '@/lib/experience/server';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:themes-write', 30, 60_000);
  if (limited) return limited;

  try {
    const raw = await request.json().catch(() => null);
    const parsed = experienceThemePatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid theme update payload' },
        { status: 400 }
      );
    }

    const isSensitiveSwitch = Boolean(
      parsed.data.activateTheme ||
        parsed.data.deactivateTheme ||
        parsed.data.restoreDefaultTheme
    );

    const auth = isSensitiveSwitch
      ? await authorizeApi({
          permission: 'experience.publish',
          requireOwner: true,
          requireRecentReauth: true,
        })
      : await authorizeApi({ permission: 'experience.write' });

    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const theme = await updateExperienceTheme(id, parsed.data, auth.userId);
    if (!theme) return NextResponse.json({ error: 'Theme not found' }, { status: 404 });

    return NextResponse.json({ theme });
  } catch (error) {
    return experienceApiError(error);
  }
}
