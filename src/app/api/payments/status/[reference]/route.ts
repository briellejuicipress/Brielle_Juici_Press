import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';
import { paymentApiError } from '@/lib/payments/payment-api-error';
import { PaymentError, getPaymentForCustomer } from '@/lib/payments/payment-store';
import { statusRouteSchema } from '@/lib/payments/payment-validation';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ reference: string }> }
) {
  const limited = await rateLimit(request, 'payments:status', 60, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const { reference } = await context.params;
    const parsed = statusRouteSchema.safeParse({ reference });
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid transaction reference', code: 'INVALID_REFERENCE' }, { status: 400 });
    }

    const payment = await getPaymentForCustomer(
      parsed.data.reference,
      auth.userId,
      hasPermission(auth.context.roles, 'payments.read')
    );
    if (!payment) throw new PaymentError('PAYMENT_NOT_FOUND', 'Transaction reference not found', 404);

    return NextResponse.json({
      success: true,
      payment: {
        reference: payment.reference,
        orderNumber: payment.orderNumber,
        status: payment.status,
        providerStatus: payment.providerStatus,
        providerEvent: payment.providerEvent,
        displayText: payment.displayText,
        channel: payment.channel,
        mode: payment.mode,
        amountPesewas: payment.amountPesewas,
        currency: payment.currency,
        paidAt: payment.paidAt,
        updatedAt: payment.updatedAt,
      },
    });
  } catch (error) {
    return paymentApiError(error);
  }
}
