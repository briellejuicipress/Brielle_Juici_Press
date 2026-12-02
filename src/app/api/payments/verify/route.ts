import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';
import { paymentApiError } from '@/lib/payments/payment-api-error';
import { verifyPayment } from '@/lib/payments/verify-payment';
import { verifyPaymentQuerySchema } from '@/lib/payments/payment-validation';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:verify', 30, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const parsed = verifyPaymentQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid transaction reference', code: 'INVALID_REFERENCE' }, { status: 400 });
    }

    const result = await verifyPayment({
      reference: parsed.data.reference,
      customerId: auth.userId,
      isStaff: hasPermission(auth.context.roles, 'payments.read'),
    });

    if (!result.verified && result.reason && result.reason !== 'STALE_EVENT_IGNORED') {
      return NextResponse.json(
        { success: false, error: 'Payment could not be verified', code: result.reason, payment: result },
        { status: 409 }
      );
    }

    return NextResponse.json({ success: true, payment: result });
  } catch (error) {
    return paymentApiError(error);
  }
}
