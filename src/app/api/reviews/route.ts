import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { handleApiError } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export interface PublicReviewDto {
  id: string;
  productId: string | null;
  productName: string | null;
  productSlug: string | null;
  rating: number;
  title: string | null;
  content: string;
  customerName: string;
  verified: boolean;
  createdAt: string;
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'reviews:read', 120, 60_000);
  if (limited) return limited;

  try {
    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      return NextResponse.json({ reviews: [], count: 0, averageRating: null });
    }

    const slug = request.nextUrl.searchParams.get('slug')?.trim().toLowerCase() ?? '';
    let productFilterId: string | null = null;

    if (slug) {
      const { data: product } = await supabase
        .from('products')
        .select('id')
        .eq('slug', slug)
        .maybeSingle();

      if (!product) {
        return NextResponse.json({ reviews: [], count: 0, averageRating: null });
      }
      productFilterId = product.id;
    }

    let query = supabase
      .from('reviews')
      .select(
        `
        id,
        product_id,
        order_id,
        rating,
        title,
        content,
        created_at,
        products (
          name,
          slug
        ),
        profiles (
          full_name
        )
      `
      )
      .eq('moderation_status', 'approved')
      .order('created_at', { ascending: false })
      .limit(50);

    if (productFilterId) {
      query = query.eq('product_id', productFilterId);
    }

    const { data, error } = await query;
    if (error) throw error;

    const rows = (data ?? []).map((row): PublicReviewDto => {
      const productRef = Array.isArray(row.products) ? row.products[0] : row.products;
      const profileRef = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const rawName = (profileRef?.full_name ?? '').trim();
      return {
        id: row.id,
        productId: row.product_id,
        productName: productRef?.name ?? null,
        productSlug: productRef?.slug ?? null,
        rating: Number(row.rating ?? 0),
        title: row.title ?? null,
        content: row.content ?? '',
        customerName: rawName || 'Verified Customer',
        verified: Boolean(row.order_id),
        createdAt: row.created_at,
      };
    });

    const count = rows.length;
    const averageRating =
      count > 0
        ? Math.round((rows.reduce((sum, item) => sum + item.rating, 0) / count) * 10) / 10
        : null;

    return NextResponse.json({
      reviews: rows,
      count,
      averageRating,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
