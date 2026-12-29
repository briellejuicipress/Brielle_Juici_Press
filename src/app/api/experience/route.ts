import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/security/rate-limit';
import { getStorefrontExperience } from '@/lib/experience/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:public-read', 120, 60_000);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const rawRoute = searchParams.get('route') ?? '/';
  const routePath =
    rawRoute.startsWith('/') && !rawRoute.startsWith('//') ? rawRoute.slice(0, 120) : '/';

  const payload = await getStorefrontExperience(routePath);
  return NextResponse.json(
    {
      experience: payload,
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
      },
    }
  );
}
