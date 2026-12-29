import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { listPaymentEvents } from '@/lib/payments/payment-audit';
import { paymentApiError } from '@/lib/payments/payment-api-error';
import {
  listPaymentsForAdmin,
  listReconciliationFlags,
  resolveReconciliationFlag,
} from '@/lib/payments/payment-store';
import { rateLimit } from '@/lib/security/rate-limit';
import { recordSecurityAudit } from '@/lib/security/server-audit';

export const dynamic = 'force-dynamic';

const resolveSchema = z.object({
  flagId: z.coerce.number().int().positive(),
  status: z.enum(['investigating', 'resolved', 'false_positive']),
  resolution: z
    .string()
    .trim()
    .min(5, 'Administrative audit reason (at least 5 characters) is required')
    .max(500),
});

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const safe = /^[=+\-@]/.test(trimmed) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:admin:read', 60, 60_000);
  if (limited) return limited;

  const auth = await authorizeApi({ permission: 'payments.read' });
  if (!auth.ok) return auth.response;

  try {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const search = url.searchParams.get('search');
    const provider = url.searchParams.get('provider');
    const format = url.searchParams.get('format');
    const reference = url.searchParams.get('reference');

    const [payments, flags, events] = await Promise.all([
      listPaymentsForAdmin({ status, search, provider }),
      listReconciliationFlags(),
      listPaymentEvents({ reference, limit: reference ? 40 : 25 }),
    ]);

    const safePayments = payments.map((entry) => ({
      ...entry,
      customerPhoneNumber: entry.maskedPhoneNumber,
    }));

    if (format === 'csv') {
      const headers = [
        'Payment ID',
        'Provider',
        'Order Number',
        'MTN Reference',
        'External Transaction ID',
        'Financial Transaction ID',
        'Masked Customer Phone',
        'Amount',
        'Currency',
        'Status',
        'Environment',
        'Failure Reason',
        'Initiated At',
        'Completed At',
        'Last Verified At',
      ];
      const rows = safePayments.map((p) =>
        [
          p.id,
          p.provider,
          p.orderNumber,
          p.reference,
          p.externalTransactionId ?? '',
          p.financialTransactionId ?? '',
          p.maskedPhoneNumber ?? '',
          (p.amountPesewas / 100).toFixed(2),
          p.currency,
          p.status,
          p.mode ?? '',
          p.failureReason ?? '',
          p.initiatedAt ?? p.createdAt,
          p.completedAt ?? p.paidAt ?? '',
          p.lastVerifiedAt ?? p.verifiedAt ?? '',
        ]
          .map(csvSafeCell)
          .join(',')
      );
      const csv = [headers.map(csvSafeCell).join(','), ...rows].join('\n');
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="brielle-mtn-momo-payments-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }

    return NextResponse.json({
      success: true,
      payments: safePayments,
      flags,
      events,
    });
  } catch (error) {
    return paymentApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:admin:write', 30, 60_000);
  if (limited) return limited;

  const auth = await authorizeApi({
    permission: 'payments.read',
    requireOwner: true,
    requireRecentReauth: true,
  });
  if (!auth.ok) return auth.response;

  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid flag update payload' }, { status: 400 });
    }

    const parsed = resolveSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid reconciliation update' },
        { status: 400 }
      );
    }

    const updated = await resolveReconciliationFlag({
      flagId: parsed.data.flagId,
      status: parsed.data.status,
      resolution: parsed.data.resolution,
      actorId: auth.userId,
    });

    await recordSecurityAudit('payments.reconciliation_flag.updated', {
      actorId: auth.userId,
      details: {
        flagId: updated.id,
        status: updated.status,
        reference: updated.reference,
        reason: updated.resolution,
      },
    });

    return NextResponse.json({ success: true, flag: updated });
  } catch (error) {
    return paymentApiError(error);
  }
}
