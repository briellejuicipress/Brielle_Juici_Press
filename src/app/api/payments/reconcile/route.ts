import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';
import { runPaymentReconciliation } from '@/lib/payments/payment-reconciliation';
import { paymentApiError } from '@/lib/payments/payment-api-error';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:reconcile', 6, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'ledger.manage',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;
    if (!hasPermission(auth.context.roles, 'payments.read')) {
      return NextResponse.json({ error: 'Payments reconciliation permission required', code: 'FORBIDDEN' }, { status: 403 });
    }

    const summary = await runPaymentReconciliation();
    return NextResponse.json({ success: true, summary });
  } catch (error) {
    return paymentApiError(error);
  }
}
