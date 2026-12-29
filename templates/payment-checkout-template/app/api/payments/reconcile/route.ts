import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { paymentApiError } from '@/lib/payments/payment-api-error';
import { runPaymentReconciliation } from '@/lib/payments/payment-reconciliation';
import { rateLimit } from '@/lib/security/rate-limit';
import { recordSecurityAudit } from '@/lib/security/server-audit';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:reconcile', 20, 60_000);
  if (limited) return limited;

  const auth = await authorizeApi({
    permission: 'payments.read',
    requireOwner: true,
    requireRecentReauth: true,
  });
  if (!auth.ok) return auth.response;

  try {
    const summary = await runPaymentReconciliation();
    await recordSecurityAudit('payments.reconciled', {
      actorId: auth.userId,
      details: {
        provider: 'mtn_momo',
        ...summary,
      },
    });

    return NextResponse.json({ success: true, summary });
  } catch (error) {
    return paymentApiError(error);
  }
}
