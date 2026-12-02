import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { deleteCampaign, getCampaign, updateCampaign } from '@/lib/commerce/campaigns';
import { campaignInputSchema } from '@/lib/commerce/schemas';
import { commerceError } from '@/lib/commerce/api-error';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'campaigns:read', 120, 60_000);
  if (limited) return limited;

  try {
    const { id } = await context.params;
    const operational = new URL(request.url).searchParams.get('operational') === 'true';
    if (operational) {
      const auth = await authorizeApi({ permission: 'marketing.read' });
      if (!auth.ok) return auth.response;
    }

    const campaign = await getCampaign(id, operational);
    if (!campaign) return NextResponse.json({ valid: false, error: 'Campaign not found' }, { status: 404 });
    return NextResponse.json({ valid: true, campaign });
  } catch (error) {
    return commerceError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'campaigns:write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'marketing.update' });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const parsed = campaignInputSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid campaign details' }, { status: 400 });

    if (parsed.data.type === 'percentage' && parsed.data.discount > 100) {
      return NextResponse.json({ error: 'Percentage discount cannot exceed 100' }, { status: 400 });
    }

    const campaign = await updateCampaign(id, parsed.data);
    if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    return NextResponse.json({ campaign });
  } catch (error) {
    return commerceError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'campaigns:write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'marketing.update' });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const removed = await deleteCampaign(id);
    if (!removed) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return commerceError(error);
  }
}
