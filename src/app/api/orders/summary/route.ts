import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { commerceError } from '@/lib/commerce/api-error';
import { getCustomerOrderSummary } from '@/lib/commerce/orders';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'orders:summary', 60, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const summary = await getCustomerOrderSummary(auth.userId);
    return NextResponse.json({ summary });
  } catch (error) {
    return commerceError(error);
  }
}
