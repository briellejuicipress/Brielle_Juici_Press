import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { initializePayment } from '@/lib/payments/initialize-payment';
import { paymentApiError } from '@/lib/payments/payment-api-error';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:initialize', 10, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const body = (await request.json()) as unknown;
    const result = await initializePayment({ customerId: auth.userId, body });
    return NextResponse.json({ success: true, payment: result });
  } catch (error) {
    return paymentApiError(error);
  }
}
