import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { paymentApiError } from '@/lib/payments/payment-api-error';
import { verifyPaymentQuerySchema } from '@/lib/payments/payment-validation';
import { verifyPayment } from '@/lib/payments/verify-payment';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:verify', 60, 60_000);
  if (limited) return limited;

  const auth = await authorizeApi();
  if (!auth.ok) return auth.response;

  try {
    const parsed = verifyPaymentQuerySchema.safeParse({
      reference: new URL(request.url).searchParams.get('reference') ?? '',
    });
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid payment reference is required' }, { status: 400 });
    }

    const result = await verifyPayment({
      reference: parsed.data.reference,
      userId: auth.userId,
      isStaff: hasPermission(auth.context.roles, 'payments.read'),
      source: 'verify',
    });

    return NextResponse.json({
      success: true,
      verified: result.verified,
      verification: result.verification
        ? {
            ok: result.verification.ok,
            targetStatus: result.verification.targetStatus,
            mismatch: result.verification.mismatch,
            customerMessage: result.verification.customerMessage,
          }
        : null,
      payment: {
        reference: result.payment.reference,
        externalTransactionId: result.payment.externalTransactionId,
        financialTransactionId: result.payment.financialTransactionId,
        orderNumber: result.payment.orderNumber,
        provider: result.payment.provider,
        status: result.payment.status,
        lifecycleState: result.payment.lifecycleState,
        providerStatus: result.payment.providerStatus,
        displayText: result.payment.displayText,
        failureReason: result.payment.failureReason,
        mode: result.payment.mode,
        amountPesewas: result.payment.amountPesewas,
        currency: result.payment.currency,
        maskedPhoneNumber: result.payment.maskedPhoneNumber,
        paidAt: result.payment.paidAt,
        completedAt: result.payment.completedAt,
        lastVerifiedAt: result.payment.lastVerifiedAt,
        updatedAt: result.payment.updatedAt,
      },
    });
  } catch (error) {
    return paymentApiError(error);
  }
}
