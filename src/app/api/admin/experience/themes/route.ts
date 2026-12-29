import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceThemeInputSchema } from '@/lib/experience/schemas';
import { createExperienceTheme, listExperienceThemes } from '@/lib/experience/server';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:themes-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const result = await listExperienceThemes();
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:themes-write', 30, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    const raw = await request.json().catch(() => null);
    const parsed = experienceThemeInputSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid theme definition' },
        { status: 400 }
      );
    }

    const theme = await createExperienceTheme(parsed.data, auth.userId);
    return NextResponse.json({ theme }, { status: 201 });
  } catch (error) {
    return experienceApiError(error);
  }
}
