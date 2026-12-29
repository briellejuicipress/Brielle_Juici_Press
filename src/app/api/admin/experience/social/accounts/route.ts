import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { listSocialAccountsOperational } from '@/lib/experience/social-integrations';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:social-accounts-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const result = await listSocialAccountsOperational();
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    return experienceApiError(error);
  }
}
