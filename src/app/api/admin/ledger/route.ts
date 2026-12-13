import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { createLedgerEntry, deleteLedgerEntry } from '@/lib/analytics';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const createSchema = z.object({
  type: z.enum([
    'sale',
    'refund',
    'expense',
    'payment_fee',
    'owner_contribution',
    'loan',
    'transfer',
    'adjustment',
  ]),
  category: z.string().trim().min(1),
  description: z.string().trim().min(1),
  amount: z.number().finite(),
  reference: z.string().trim().optional(),
  occurredAt: z
    .string()
    .trim()
    .refine((value) => Number.isFinite(Date.parse(value)), 'Invalid occurredAt'),
});

const deleteQuerySchema = z.object({
  id: z.string().uuid(),
});

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function secure(response: NextResponse) {
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'admin:ledger:write', 20, 60_000);
  if (limited) return secure(limited);

  const auth = await authorizeApi({ permission: 'ledger.manage', requireOwner: true, requireRecentReauth: true });
  if (!auth.ok) return secure(auth.response);
  if (!hasPermission(auth.context.roles, 'ledger.manage')) {
    return json({ error: 'Insufficient permissions' }, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid ledger entry' }, 400);
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return json({ error: 'Invalid ledger entry' }, 400);

  try {
    const entry = await createLedgerEntry({
      ...parsed.data,
      actorId: auth.context.user.id,
    });
    return json({ entry }, 201);
  } catch {
    return json({ error: 'Unable to save ledger entry' }, 500);
  }
}

export async function DELETE(request: NextRequest) {
  const limited = await rateLimit(request, 'admin:ledger:write', 20, 60_000);
  if (limited) return secure(limited);

  const auth = await authorizeApi({ permission: 'ledger.manage', requireOwner: true, requireRecentReauth: true });
  if (!auth.ok) return secure(auth.response);
  if (!hasPermission(auth.context.roles, 'ledger.manage')) {
    return json({ error: 'Insufficient permissions' }, 403);
  }

  const parsed = deleteQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return json({ error: 'Invalid ledger entry id' }, 400);

  try {
    const deleted = await deleteLedgerEntry(parsed.data.id, auth.context.user.id);
    if (!deleted) {
      return json({ error: 'Automatic order/payment ledger entries cannot be deleted' }, 409);
    }
    return json({ success: true });
  } catch {
    return json({ error: 'Unable to delete ledger entry' }, 500);
  }
}
