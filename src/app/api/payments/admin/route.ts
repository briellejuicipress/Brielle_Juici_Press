import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  listPaymentsForReconciliation,
  listReconciliationFlags,
} from '@/lib/payments/payment-store.ts';
import { paymentApiError } from '@/lib/payments/payment-api-error.ts';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:admin', 60, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;
    if (!hasPermission(auth.context.roles, 'payments.read')) {
      return NextResponse.json({ error: 'Payments permission required', code: 'FORBIDDEN' }, { status: 403 });
    }

    const [payments, flags] = await Promise.all([
      listPaymentsForReconciliation(100),
      listReconciliationFlags(50),
    ]);

    return NextResponse.json({
      success: true,
      payments: payments.map((payment) => ({
        reference: payment.reference,
        orderNumber: payment.orderNumber,
        orderId: payment.orderId,
        method: payment.paymentMethod,
        amountPesewas: payment.amountPesewas,
        currency: payment.currency,
        status: payment.status,
        providerStatus: payment.providerStatus,
        mode: payment.mode,
        createdAt: payment.createdAt,
        paidAt: payment.paidAt,
        displayText: payment.displayText,
      })),
      flags,
    });
  } catch (error) {
    return paymentApiError(error);
  }
}
