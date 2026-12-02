import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { commerceError } from '@/lib/commerce/api-error';
import { cancelCustomerOrder } from '@/lib/commerce/orders';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const cancelOrderSchema = z.object({
  orderId: z.string().trim().min(1).max(100),
});

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'orders:cancel', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const parsed = cancelOrderSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid order id' }, { status: 400 });
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(parsed.data.orderId)) {
      return NextResponse.json({ error: 'Invalid order id' }, { status: 400 });
    }

    const order = await cancelCustomerOrder(parsed.data.orderId, auth.userId);
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    return NextResponse.json({ success: true, order });
  } catch (error) {
    return commerceError(error);
  }
}
