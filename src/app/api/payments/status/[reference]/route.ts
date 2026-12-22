import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { paymentApiError } from '@/lib/payments/payment-api-error';
import { getPaymentForCustomer } from '@/lib/payments/payment-store';
import { statusRouteSchema } from '@/lib/payments/payment-validation';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ reference: string }> }
) {
  const limited = await rateLimit(request, 'payments:status', 120, 60_000);
  if (limited) return limited;

  const auth = await authorizeApi();
  if (!auth.ok) return auth.response;

  try {
    const { reference } = await context.params;
    const parsed = statusRouteSchema.safeParse({ reference });
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid payment reference' }, { status: 400 });
    }

    const payment = await getPaymentForCustomer(
      parsed.data.reference,
      auth.userId,
      hasPermission(auth.context.roles, 'payments.read')
    );

    if (!payment) {
      return NextResponse.json({ error: 'Payment reference not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      payment: {
        reference: payment.reference,
        externalTransactionId: payment.externalTransactionId,
        financialTransactionId: payment.financialTransactionId,
        orderNumber: payment.orderNumber,
        provider: payment.provider,
        status: payment.status,
        lifecycleState: payment.lifecycleState,
        providerStatus: payment.providerStatus,
        displayText: payment.displayText,
        failureReason: payment.failureReason,
        mode: payment.mode,
        amountPesewas: payment.amountPesewas,
        currency: payment.currency,
        maskedPhoneNumber: payment.maskedPhoneNumber,
        paidAt: payment.paidAt,
        completedAt: payment.completedAt,
        lastVerifiedAt: payment.lastVerifiedAt,
        updatedAt: payment.updatedAt,
      },
    });
  } catch (error) {
    return paymentApiError(error);
  }
}
