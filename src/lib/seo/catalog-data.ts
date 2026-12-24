import 'server-only';
import { cache } from 'react';
import { listProducts, getProductByIdOrSlug } from '@/lib/commerce/catalog';
import type { CatalogProduct, CatalogProductVariantRecord } from '@/lib/commerce/types';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { isValidProductSlug } from '@/lib/seo/site-config';

export type { CatalogProductVariantRecord };

export interface PublicReviewRecord {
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

export interface PublicReviewsPayload {
  reviews: PublicReviewRecord[];
  count: number;
  averageRating: number | null;
}

/**
 * Per-request cached fetch of active catalog products for SSR routes and sitemap generation.
 * Falls back safely to an empty array when the database client is unavailable.
 */
export const getCachedActiveProducts = cache(async (): Promise<CatalogProduct[]> => {
  try {
    return await listProducts({ includeInactive: false });
  } catch {
    return [];
  }
});

/**
 * Per-request cached fetch of an active product by slug for generateMetadata() and SSR detail hydration.
 */
export const getCachedProductBySlug = cache(async (slug: string): Promise<CatalogProduct | null> => {
  if (!isValidProductSlug(slug)) return null;
  try {
    return await getProductByIdOrSlug(slug.trim(), false);
  } catch {
    return null;
  }
});

/**
 * Per-request cached fetch of active size/pack variants for a product detail page.
 */
export const getCachedProductVariants = cache(
  async (productId: string): Promise<CatalogProductVariantRecord[]> => {
    try {
      const supabase = createSupabaseAdminClient();
      if (!supabase || !productId) return [];

      const { data, error } = await (supabase as unknown as {
        from: (table: string) => {
          select: (cols: string) => {
            eq: (col: string, val: unknown) => {
              eq: (col: string, val: unknown) => {
                order: (col: string, opts: { ascending: boolean }) => Promise<{
                  data: Array<Record<string, unknown>> | null;
                  error: unknown;
                }>;
              };
            };
          };
        };
      })
        .from('product_variants')
        .select('id,size_ml,label,price,currency')
        .eq('product_id', productId)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error || !Array.isArray(data)) return [];
      return data.map((row) => ({
        id: String(row.id ?? ''),
        sizeMl: Number(row.size_ml ?? 0),
        label: String(row.label ?? ''),
        price: Number(row.price ?? 0),
        currency: String(row.currency ?? 'GHS'),
      }));
    } catch {
      return [];
    }
  }
);

/**
 * Per-request cached fetch of public product SKU when set on an active catalog item.
 */
export const getCachedProductSku = cache(async (productId: string): Promise<string | null> => {
  try {
    const supabase = createSupabaseAdminClient();
    if (!supabase || !productId) return null;

    const { data, error } = await supabase
      .from('products')
      .select('sku')
      .eq('id', productId)
      .eq('is_active', true)
      .maybeSingle();

    if (error || !data) return null;
    const raw = typeof data.sku === 'string' ? data.sku.trim() : '';
    return raw || null;
  } catch {
    return null;
  }
});

/**
 * Per-request cached fetch of approved public reviews (optionally filtered by product slug).
 */
export const getCachedPublicReviews = cache(async (slug?: string): Promise<PublicReviewsPayload> => {
  try {
    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      return { reviews: [], count: 0, averageRating: null };
    }

    let productFilterId: string | null = null;
    const cleanSlug = slug?.trim().toLowerCase() ?? '';

    if (cleanSlug) {
      const { data: product } = await supabase
        .from('products')
        .select('id')
        .eq('slug', cleanSlug)
        .maybeSingle();

      if (!product) {
        return { reviews: [], count: 0, averageRating: null };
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
    if (error) {
      return { reviews: [], count: 0, averageRating: null };
    }

    const reviews = (data ?? []).map((row): PublicReviewRecord => {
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

    const count = reviews.length;
    const averageRating =
      count > 0
        ? Math.round((reviews.reduce((sum, item) => sum + item.rating, 0) / count) * 10) / 10
        : null;

    return { reviews, count, averageRating };
  } catch {
    return { reviews: [], count: 0, averageRating: null };
  }
});
