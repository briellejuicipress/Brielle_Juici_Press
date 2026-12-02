import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { createCampaign, listCampaigns, validateCoupon } from '@/lib/commerce/campaigns';
import { campaignInputSchema } from '@/lib/commerce/schemas';
import { commerceError } from '@/lib/commerce/api-error';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  code: z.string().trim().max(50).regex(/^[A-Za-z0-9_-]*$/).optional(),
  subtotal: z.coerce.number().finite().nonnegative().optional(),
  operational: z.enum(['true', 'false']).optional(),
});

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'campaigns:read', 120, 60_000);
  if (limited) return limited;

  try {
    const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) return NextResponse.json({ valid: false, error: 'Invalid coupon code' }, { status: 400 });

    const operational = parsed.data.operational === 'true';
    if (operational) {
      const auth = await authorizeApi({ permission: 'marketing.read' });
      if (!auth.ok) return auth.response;
    }

    if (parsed.data.code) {
      const validation = await validateCoupon(parsed.data.code, parsed.data.subtotal ?? 0, null);
      if (!validation.valid || !validation.campaign) {
        return NextResponse.json(
          { valid: false, error: 'Invalid or expired coupon code', reason: validation.reason },
          { status: 404 }
        );
      }
      return NextResponse.json({ valid: true, campaign: validation.campaign });
    }

    const campaigns = await listCampaigns({ includeInactive: operational });
    return NextResponse.json({ campaigns });
  } catch (error) {
    return commerceError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'campaigns:write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'marketing.update' });
    if (!auth.ok) return auth.response;

    const parsed = campaignInputSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid campaign details' }, { status: 400 });

    if (parsed.data.type === 'percentage' && parsed.data.discount > 100) {
      return NextResponse.json({ error: 'Percentage discount cannot exceed 100' }, { status: 400 });
    }

    const campaign = await createCampaign(parsed.data);
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    return commerceError(error);
  }
}
