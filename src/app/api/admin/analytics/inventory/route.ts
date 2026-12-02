import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { getAnalyticsInventory } from '@/lib/analytics';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function secure(response: NextResponse) {
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'admin:analytics:inventory', 60, 60_000);
  if (limited) return secure(limited);

  const auth = await authorizeApi({ permission: 'inventory.read' });
  if (!auth.ok) return secure(auth.response);
  if (!hasPermission(auth.context.roles, 'inventory.read')) {
    return json({ error: 'Insufficient permissions' }, 403);
  }

  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return json({ error: 'Invalid analytics query' }, 400);

  try {
    const inventory = await getAnalyticsInventory(parsed.data.limit, parsed.data.offset);
    return json(inventory);
  } catch {
    return json({ error: 'Unable to load analytics' }, 500);
  }
}
