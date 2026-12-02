import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { buildAnalyticsRange, getAnalyticsDelivery, type AnalyticsPreset } from '@/lib/analytics';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const PRESETS = ['today', '7d', '30d', '90d', 'custom', 'all'] as const satisfies readonly AnalyticsPreset[];

const querySchema = z.object({
  preset: z.enum(PRESETS).default('7d'),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
});

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function secure(response: NextResponse) {
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'admin:analytics:delivery', 60, 60_000);
  if (limited) return secure(limited);

  const auth = await authorizeApi({ permission: 'delivery.read' });
  if (!auth.ok) return secure(auth.response);
  if (!hasPermission(auth.context.roles, 'delivery.read')) {
    return json({ error: 'Insufficient permissions' }, 403);
  }

  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return json({ error: 'Invalid analytics query' }, 400);

  let range: ReturnType<typeof buildAnalyticsRange>;
  try {
    range = buildAnalyticsRange(parsed.data);
  } catch {
    return json({ error: 'Invalid analytics range' }, 400);
  }

  try {
    const delivery = await getAnalyticsDelivery(range);
    return json(delivery);
  } catch {
    return json({ error: 'Unable to load analytics' }, 500);
  }
}
