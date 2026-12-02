import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { adjustInventoryStock } from '@/lib/analytics';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const adjustSchema = z.object({
  productId: z.string().uuid(),
  movementType: z.enum(['restock', 'sale', 'adjustment', 'damage', 'return', 'transfer']),
  quantity: z.number().int().min(1).max(10000),
  reason: z.string().trim().min(1),
  referenceOrderId: z.string().uuid().optional(),
});

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function secure(response: NextResponse) {
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'admin:inventory:adjust', 20, 60_000);
  if (limited) return secure(limited);

  const auth = await authorizeApi({ permission: 'inventory.adjust' });
  if (!auth.ok) return secure(auth.response);
  if (!hasPermission(auth.context.roles, 'inventory.adjust')) {
    return json({ error: 'Insufficient permissions' }, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid inventory adjustment' }, 400);
  }

  const parsed = adjustSchema.safeParse(body);
  if (!parsed.success) return json({ error: 'Invalid inventory adjustment' }, 400);

  try {
    const movement = await adjustInventoryStock({
      ...parsed.data,
      actorId: auth.context.user.id,
    });
    return json({ success: true, movement });
  } catch {
    return json({ error: 'Unable to adjust inventory' }, 500);
  }
}
