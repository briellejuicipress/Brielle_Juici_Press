import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import {
  createLedgerEntry,
  deleteLedgerEntries,
  deleteLedgerEntry,
  updateLedgerEntry,
} from '@/lib/analytics';
import {
  createLedgerEntrySchema,
  deleteLedgerBatchSchema,
  deleteLedgerQuerySchema,
  updateLedgerEntrySchema,
} from '@/lib/analytics/ledger-schemas';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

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

  const parsed = createLedgerEntrySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]?.message || 'Invalid ledger entry';
    return json({ error: issue }, 400);
  }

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

export async function PATCH(request: NextRequest) {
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
    return json({ error: 'Invalid ledger entry update' }, 400);
  }

  const parsed = updateLedgerEntrySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]?.message || 'Invalid ledger entry update';
    return json({ error: issue }, 400);
  }

  try {
    const updated = await updateLedgerEntry({
      ...parsed.data,
      actorId: auth.context.user.id,
    });
    if (!updated) {
      return json({ error: 'Automatic order/payment ledger entries cannot be edited' }, 409);
    }
    return json({ success: true });
  } catch {
    return json({ error: 'Unable to update ledger entry' }, 500);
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

  const singleId = request.nextUrl.searchParams.get('id');
  if (singleId !== null) {
    const parsedSingle = deleteLedgerQuerySchema.safeParse({ id: singleId });
    if (!parsedSingle.success) return json({ error: 'Invalid ledger entry id' }, 400);

    try {
      const deleted = await deleteLedgerEntry(parsedSingle.data.id, auth.context.user.id);
      if (!deleted) {
        return json({ error: 'Automatic order/payment ledger entries cannot be deleted' }, 409);
      }
      return json({ success: true, deletedCount: 1, skippedCount: 0 });
    } catch {
      return json({ error: 'Unable to delete ledger entry' }, 500);
    }
  }

  const idsParam = request.nextUrl.searchParams.get('ids');
  let rawIds: unknown;
  if (idsParam !== null) {
    rawIds = {
      ids: idsParam
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean),
    };
  } else {
    rawIds = await request.json().catch(() => null);
  }

  const parsedBatch = deleteLedgerBatchSchema.safeParse(rawIds);
  if (!parsedBatch.success) {
    const issue = parsedBatch.error.issues[0]?.message || 'Invalid ledger entry selection';
    return json({ error: issue }, 400);
  }

  const uniqueIds = [...new Set(parsedBatch.data.ids)];

  try {
    const deletedCount = await deleteLedgerEntries(uniqueIds, auth.context.user.id);
    if (deletedCount === 0) {
      return json({ error: 'Automatic order/payment ledger entries cannot be deleted' }, 409);
    }
    return json({
      success: true,
      deletedCount,
      skippedCount: Math.max(0, uniqueIds.length - deletedCount),
    });
  } catch {
    return json({ error: 'Unable to delete selected ledger entries' }, 500);
  }
}
