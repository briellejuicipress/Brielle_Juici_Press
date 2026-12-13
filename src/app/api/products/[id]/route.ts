import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { deleteProduct, getProductByIdOrSlug, updateProduct } from '@/lib/commerce/catalog';
import { productInputSchema } from '@/lib/commerce/schemas';
import { commerceError } from '@/lib/commerce/api-error';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'products:read', 120, 60_000);
  if (limited) return limited;

  try {
    const { id } = await context.params;
    const operational = new URL(request.url).searchParams.get('operational') === 'true';
    if (operational) {
      const auth = await authorizeApi({ permission: 'products.read' });
      if (!auth.ok) return auth.response;
    }

    const product = await getProductByIdOrSlug(id, operational);
    if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    return NextResponse.json({ product });
  } catch (error) {
    return commerceError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'products:write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'products.update' });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const parsed = productInputSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid product details' }, { status: 400 });

    const product = await updateProduct(id, parsed.data);
    if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    return NextResponse.json({ product });
  } catch (error) {
    return commerceError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'products:write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'products.delete',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const result = await deleteProduct(id);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return commerceError(error);
  }
}
