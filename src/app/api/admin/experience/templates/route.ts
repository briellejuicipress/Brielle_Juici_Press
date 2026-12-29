import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceTemplateCreateSchema } from '@/lib/experience/schemas';
import { createExperienceTemplate, listExperienceTemplates } from '@/lib/experience/server';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:templates-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const result = await listExperienceTemplates();
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:templates-write', 25, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    const raw = await request.json().catch(() => null);
    const parsed = experienceTemplateCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid template blueprint' },
        { status: 400 }
      );
    }

    const template = await createExperienceTemplate(parsed.data, auth.userId);
    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    return experienceApiError(error);
  }
}
