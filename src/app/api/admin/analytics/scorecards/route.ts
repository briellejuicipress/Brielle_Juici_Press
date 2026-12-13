import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { buildAnalyticsRange, getAnalyticsScorecards, setScorecardTarget, type AnalyticsPreset } from '@/lib/analytics';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const PRESETS = ['today', '7d', '30d', '90d', 'custom', 'all'] as const satisfies readonly AnalyticsPreset[];

const querySchema = z.object({
  preset: z.enum(PRESETS).default('7d'),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
});

const targetSchema = z.object({
  metricKey: z.enum([
    'gross_sales',
    'net_sales',
    'total_orders',
    'average_order_value',
    'repeat_purchase_rate',
    'delivery_success_rate',
    'payment_collection_rate',
  ]),
  target: z.number().finite(),
  label: z.string().trim().min(1).max(120),
  unit: z.enum(['currency', 'percent', 'number']),
  lowerIsBetter: z.boolean(),
  period: z.string().trim().min(1).max(50),
});

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function secure(response: NextResponse) {
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'admin:analytics:scorecards', 60, 60_000);
  if (limited) return secure(limited);

  const auth = await authorizeApi({ permission: 'analytics.read' });
  if (!auth.ok) return secure(auth.response);
  if (!hasPermission(auth.context.roles, 'analytics.read')) {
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
    const scorecards = await getAnalyticsScorecards(range);
    return json(scorecards);
  } catch {
    return json({ error: 'Unable to load analytics' }, 500);
  }
}

async function updateTarget(request: NextRequest) {
  const limited = await rateLimit(request, 'admin:analytics:scorecards:write', 20, 60_000);
  if (limited) return secure(limited);

  const auth = await authorizeApi({
    permission: 'settings.manage',
    requireOwner: true,
    requireRecentReauth: true,
  });
  if (!auth.ok) return secure(auth.response);
  if (!hasPermission(auth.context.roles, 'settings.manage')) {
    return json({ error: 'Insufficient permissions' }, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid scorecard target' }, 400);
  }

  const parsed = targetSchema.safeParse(body);
  if (!parsed.success) return json({ error: 'Invalid scorecard target' }, 400);

  try {
    const target = await setScorecardTarget({
      ...parsed.data,
      actorId: auth.context.user.id,
    });
    return json({ success: true, target });
  } catch {
    return json({ error: 'Unable to update scorecard target' }, 500);
  }
}

export const PUT = updateTarget;
export const PATCH = updateTarget;
