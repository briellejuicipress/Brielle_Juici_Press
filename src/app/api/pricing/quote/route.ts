import { NextRequest, NextResponse } from 'next/server';
import { getAuthorizationContext } from '@/lib/auth/get-current-user';
import { rateLimit } from '@/lib/security/rate-limit';
import { calculatePricing, PricingError } from '@/lib/commerce/pricing';
import { pricingQuoteSchema } from '@/lib/commerce/schemas';
import { commerceError } from '@/lib/commerce/api-error';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'pricing:quote', 60, 60_000);
  if (limited) return limited;

  try {
    const parsed = pricingQuoteSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid pricing request' }, { status: 400 });

    const auth = await getAuthorizationContext();
    const pricing = await calculatePricing({
      items: parsed.data.items,
      couponCode: parsed.data.couponCode,
      customerId: auth?.user.id ?? null,
    });

    return NextResponse.json(pricing);
  } catch (error) {
    if (error instanceof PricingError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return commerceError(error);
  }
}
