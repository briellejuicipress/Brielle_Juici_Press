import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceTemplatePatchSchema } from '@/lib/experience/schemas';
import {
  deleteExperienceTemplate,
  updateExperienceTemplate,
} from '@/lib/experience/server';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:templates-write', 30, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const raw = await request.json().catch(() => null);
    const parsed = experienceTemplatePatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid template update payload' },
        { status: 400 }
      );
    }

    const template = await updateExperienceTemplate(id, parsed.data, auth.userId);
    if (!template) return NextResponse.json({ error: 'Template not found' }, { status: 404 });

    return NextResponse.json({ template });
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:templates-delete', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'experience.publish',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const deleted = await deleteExperienceTemplate(id, auth.userId);
    if (!deleted) return NextResponse.json({ error: 'Template not found' }, { status: 404 });

    return NextResponse.json({ success: true });
  } catch (error) {
    return experienceApiError(error);
  }
}
