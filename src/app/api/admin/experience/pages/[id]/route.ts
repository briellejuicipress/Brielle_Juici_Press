import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experiencePagePatchSchema } from '@/lib/experience/schemas';
import { getExperiencePageById, updateExperiencePageMeta } from '@/lib/experience/server';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:pages-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const page = await getExperiencePageById(id);
    if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 });

    return NextResponse.json({ page }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:pages-write', 40, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const raw = await request.json().catch(() => null);
    const parsed = experiencePagePatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid page update payload' },
        { status: 400 }
      );
    }

    const page = await updateExperiencePageMeta(id, parsed.data, auth.userId);
    if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 });
    return NextResponse.json({ page });
  } catch (error) {
    return experienceApiError(error);
  }
}
