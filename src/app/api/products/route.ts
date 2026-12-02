import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { createProduct, listProducts } from '@/lib/commerce/catalog';
import { productInputSchema } from '@/lib/commerce/schemas';
import { commerceError } from '@/lib/commerce/api-error';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  category: z.string().trim().max(100).optional(),
  slug: z.string().trim().max(200).optional(),
  operational: z.enum(['true', 'false']).optional(),
});

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'products:read', 120, 60_000);
  if (limited) return limited;

  try {
    const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid product query' }, { status: 400 });

    const operational = parsed.data.operational === 'true';
    if (operational) {
      const auth = await authorizeApi({ permission: 'products.read' });
      if (!auth.ok) return auth.response;
    }

    const products = await listProducts({
      category: parsed.data.category,
      slug: parsed.data.slug,
      includeInactive: operational,
    });

    if (parsed.data.slug) {
      const product = products[0] ?? null;
      if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
      return NextResponse.json({ product });
    }

    return NextResponse.json({ products });
  } catch (error) {
    return commerceError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'products:write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'products.create' });
    if (!auth.ok) return auth.response;

    const parsed = productInputSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid product details' }, { status: 400 });

    const product = await createProduct(parsed.data);
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return commerceError(error);
  }
}
