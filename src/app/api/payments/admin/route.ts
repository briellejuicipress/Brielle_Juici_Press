import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';
import { recordAdminAction } from '@/lib/security/audit';
import {
  listPaymentsForReconciliation,
  listReconciliationFlags,
  resolveReconciliationFlag,
} from '@/lib/payments/payment-store.ts';
import { paymentApiError } from '@/lib/payments/payment-api-error.ts';

export const dynamic = 'force-dynamic';

const resolveSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(['resolved', 'dismissed']),
});

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:admin', 60, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'payments.read', requireOwner: true });
    if (!auth.ok) return auth.response;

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

export async function PATCH(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:admin:write', 30, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'ledger.manage',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;
    if (!hasPermission(auth.context.roles, 'payments.read')) {
      return NextResponse.json({ error: 'Payments management permission required', code: 'FORBIDDEN' }, { status: 403 });
    }

    const parsed = resolveSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid reconciliation flag update' }, { status: 400 });
    }

    const flag = await resolveReconciliationFlag(parsed.data.id, parsed.data.status);
    if (!flag) {
      return NextResponse.json({ error: 'Reconciliation flag not found' }, { status: 404 });
    }

    await recordAdminAction('payments.flag.update', null, {
      flagId: parsed.data.id,
      status: parsed.data.status,
    });
    return NextResponse.json({ success: true, flag });
  } catch (error) {
    return paymentApiError(error);
  }
}
