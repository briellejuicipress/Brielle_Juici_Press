import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceAdTrackSchema } from '@/lib/experience/schemas';
import { recordWebsiteCampaignTelemetry } from '@/lib/experience/server';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:track', 60, 60_000);
  if (limited) return limited;

  const raw = await request.json().catch(() => null);
  const parsed = experienceAdTrackSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const recorded = await recordWebsiteCampaignTelemetry(parsed.data);
  return NextResponse.json({ ok: recorded });
}
