import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { CatalogProduct, ProductInput } from './types';

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  subtitle: string | null;
  description: string | null;
  price: number | string;
  currency: string | null;
  image_url: string | null;
  ingredients: string[] | null;
  nutrition: Record<string, unknown> | null;
  rating: number | string | null;
  review_count: number | null;
  is_featured: boolean | null;
  is_active: boolean | null;
  categories: { name: string } | { name: string }[] | null;
  inventory: { available_quantity: number; reorder_level: number } | { available_quantity: number; reorder_level: number }[] | null;
}

const productSelect = [
  'id',
  'name',
  'slug',
  'subtitle',
  'description',
  'price',
  'currency',
  'image_url',
  'ingredients',
  'nutrition',
  'rating',
  'review_count',
  'is_featured',
  'is_active',
  'categories(name)',
  'inventory(available_quantity,reorder_level)',
].join(',');

function client(): SupabaseClient | null {
  return createSupabaseAdminClient() as unknown as SupabaseClient | null;
}

function numberValue(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function first<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function mapProduct(row: ProductRow): CatalogProduct {
  const inventory = first(row.inventory);
  const stock = Math.max(0, Math.floor(numberValue(inventory?.available_quantity)));
  const nutrition = row.nutrition ?? {};
  const status = stock <= 0 ? 'Out of Stock' : stock <= 10 ? 'Low Stock' : 'In Stock';

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    subtitle: row.subtitle ?? '',
    description: row.description ?? '',
    category: first(row.categories)?.name ?? 'Classic',
    price: numberValue(row.price),
    stock,
    status,
    isBestSeller: Boolean(row.is_featured),
    isActive: Boolean(row.is_active),
    ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
    nutrition: {
      calories: numberValue(nutrition.calories),
      carbs: numberValue(nutrition.carbs),
      protein: numberValue(nutrition.protein),
      fat: numberValue(nutrition.fat),
    },
    image: row.image_url ?? '',
    rating: numberValue(row.rating),
    reviews: numberValue(row.review_count),
  };
}

async function resolveCategoryId(supabase: SupabaseClient, name: string): Promise<string> {
  const { data, error } = await supabase
    .from('categories')
    .select('id')
    .ilike('name', name)
    .maybeSingle();

  if (error || !data) throw new Error('Unknown product category');
  return data.id as string;
}

export async function listProducts(options: {
  category?: string | null;
  slug?: string | null;
  includeInactive?: boolean;
} = {}): Promise<CatalogProduct[]> {
  const supabase = client();
  if (!supabase) throw new Error('Product database is unavailable');

  let query = supabase.from('products').select(productSelect).order('name', { ascending: true });
  if (!options.includeInactive) query = query.eq('is_active', true);

  const { data, error } = await query;
  if (error) throw new Error('Unable to load products');

  let products = ((data ?? []) as unknown as ProductRow[]).map(mapProduct);
  if (options.category && options.category !== 'All') {
    products = products.filter((product) => product.category.toLowerCase() === options.category!.toLowerCase());
  }
  if (options.slug) products = products.filter((product) => product.slug === options.slug);

  const packagePriority = (product: CatalogProduct) => {
    if (product.slug === 'the-royal-box') return 0;
    if (product.slug === 'the-golden-box') return 1;
    if (product.slug === 'the-festive-box') return 2;
    return product.category.toLowerCase() === 'packages' ? 3 : 10;
  };

  products.sort((a, b) => {
    const rankDiff = packagePriority(a) - packagePriority(b);
    if (rankDiff !== 0) return rankDiff;
    if (packagePriority(a) < 10 && a.price !== b.price) return b.price - a.price;
    return a.name.localeCompare(b.name);
  });

  return products;
}

export async function getProductByIdOrSlug(idOrSlug: string, includeInactive = false): Promise<CatalogProduct | null> {
  const supabase = client();
  if (!supabase) throw new Error('Product database is unavailable');

  let query = supabase.from('products').select(productSelect);
  if (!includeInactive) query = query.eq('is_active', true);

  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idOrSlug)) {
    query = query.eq('id', idOrSlug);
  } else {
    query = query.eq('slug', idOrSlug);
  }

  const { data, error } = await query.maybeSingle();
  if (error) throw new Error('Unable to load product');
  return data ? mapProduct(data as unknown as ProductRow) : null;
}

export async function createProduct(input: ProductInput): Promise<CatalogProduct> {
  const supabase = client();
  if (!supabase) throw new Error('Product database is unavailable');

  const categoryId = await resolveCategoryId(supabase, input.category);
  const { data, error } = await supabase
    .from('products')
    .insert({
      name: input.name,
      slug: input.slug,
      subtitle: input.subtitle,
      description: input.description,
      category_id: categoryId,
      price: input.price,
      currency: 'GHS',
      image_url: input.image,
      ingredients: input.ingredients,
      nutrition: input.nutrition,
      rating: 0,
      review_count: 0,
      is_featured: input.isBestSeller,
      is_active: input.isActive,
    })
    .select('id')
    .single();

  if (error || !data) throw new Error('Unable to create product');

  const inventoryResult = await supabase.from('inventory').upsert({
    product_id: data.id as string,
    available_quantity: input.stock,
    reorder_level: 10,
  });

  if (inventoryResult.error) {
    await supabase.from('products').delete().eq('id', data.id as string);
    throw new Error('Unable to set product inventory');
  }

  return (await getProductByIdOrSlug(data.id as string, true))!;
}

export async function updateProduct(id: string, input: ProductInput): Promise<CatalogProduct | null> {
  const supabase = client();
  if (!supabase) throw new Error('Product database is unavailable');

  const existing = await getProductByIdOrSlug(id, true);
  if (!existing) return null;

  const categoryId = await resolveCategoryId(supabase, input.category);
  const { error } = await supabase
    .from('products')
    .update({
      name: input.name,
      slug: input.slug,
      subtitle: input.subtitle,
      description: input.description,
      category_id: categoryId,
      price: input.price,
      image_url: input.image,
      ingredients: input.ingredients,
      nutrition: input.nutrition,
      is_featured: input.isBestSeller,
      is_active: input.isActive,
    })
    .eq('id', id);

  if (error) throw new Error('Unable to update product');

  const { data: currentInv } = await supabase
    .from('inventory')
    .select('reorder_level')
    .eq('product_id', id)
    .maybeSingle();

  const existingReorder = (currentInv as { reorder_level?: number } | null)?.reorder_level;
  const inventoryResult = await supabase.from('inventory').upsert({
    product_id: id,
    available_quantity: input.stock,
    reorder_level: typeof existingReorder === 'number' ? existingReorder : 10,
  });
  if (inventoryResult.error) throw new Error('Unable to update product inventory');

  return getProductByIdOrSlug(id, true);
}

export async function deleteProduct(id: string): Promise<{ archived: boolean }> {
  const supabase = client();
  if (!supabase) throw new Error('Product database is unavailable');

  const { count, error: countError } = await supabase
    .from('order_items')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', id);

  if (countError) throw new Error('Unable to check product order history');

  if ((count ?? 0) > 0) {
    const { error } = await supabase.from('products').update({ is_active: false }).eq('id', id);
    if (error) throw new Error('Unable to archive product');
    return { archived: true };
  }

  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) {
    const { error: archiveError } = await supabase.from('products').update({ is_active: false }).eq('id', id);
    if (archiveError) throw new Error('Unable to delete or archive product');
    return { archived: true };
  }

  return { archived: false };
}
