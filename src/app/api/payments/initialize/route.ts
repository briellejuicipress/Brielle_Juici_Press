import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { initializePayment } from '@/lib/payments/initialize-payment';
import { paymentApiError } from '@/lib/payments/payment-api-error';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:initialize', 30, 60_000);
  if (limited) return limited;

  const auth = await authorizeApi();
  if (!auth.ok) return auth.response;

  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid payment payload' }, { status: 400 });
    }

    const payment = await initializePayment({
      rawBody,
      userId: auth.userId,
      isStaff: hasPermission(auth.context.roles, 'payments.read'),
    });

    return NextResponse.json({ success: true, payment }, { status: 200 });
  } catch (error) {
    return paymentApiError(error);
  }
}
