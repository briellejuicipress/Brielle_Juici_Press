import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { updateDeliveryStatus } from '@/lib/analytics';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  status: z.enum(['pending', 'assigned', 'picked_up', 'in_transit', 'delivered', 'failed']),
  driverId: z.string().uuid().optional(),
  note: z.string().trim().max(500).optional(),
});

const idSchema = z.string().uuid();

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function secure(response: NextResponse) {
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const limited = await rateLimit(request, 'admin:delivery:update', 20, 60_000);
  if (limited) return secure(limited);

  const auth = await authorizeApi({ permission: 'delivery.update' });
  if (!auth.ok) return secure(auth.response);
  if (!hasPermission(auth.context.roles, 'delivery.update')) {
    return json({ error: 'Insufficient permissions' }, 403);
  }

  const { id } = await params;
  if (!idSchema.safeParse(id).success) return json({ error: 'Invalid delivery id' }, 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid delivery update' }, 400);
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return json({ error: 'Invalid delivery update' }, 400);

  try {
    const delivery = await updateDeliveryStatus({
      deliveryId: id,
      ...parsed.data,
      actorId: auth.context.user.id,
    });
    return json({ success: true, delivery });
  } catch {
    return json({ error: 'Unable to update delivery' }, 500);
  }
}
