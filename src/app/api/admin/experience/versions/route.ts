import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { listVersionsForEntity } from '@/lib/experience/server';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  entityType: z.enum(['page', 'theme', 'campaign', 'brand']),
  entityId: z.string().trim().min(1).max(120),
});

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:versions-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const parsed = querySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams)
    );
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid version query' }, { status: 400 });
    }

    const versions = await listVersionsForEntity(
      parsed.data.entityType,
      parsed.data.entityId
    );
    return NextResponse.json(
      { versions },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return experienceApiError(error);
  }
}
