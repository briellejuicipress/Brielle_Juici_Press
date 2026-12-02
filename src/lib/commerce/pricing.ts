import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { validateCoupon } from './campaigns';
import { calculateDiscount, calculatePricingTotals, calculateSubtotal, roundMoney } from './pricing-math';
import type { PricingItem, PricingResult } from './types';

interface PricingProductRow {
  id: string;
  name: string;
  slug: string;
  price: number | string;
  currency: string | null;
  image_url: string | null;
  is_active: boolean;
  inventory: { available_quantity: number } | { available_quantity: number }[] | null;
}

interface SettingsRow {
  delivery_fee: number | string;
  free_delivery_threshold: number | string;
  currency: string | null;
}

function client(): SupabaseClient | null {
  return createSupabaseAdminClient() as unknown as SupabaseClient | null;
}

function numberValue(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export class PricingError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export async function calculatePricing(input: {
  items: Array<{ productId: string; quantity: number }>;
  couponCode?: string | null;
  customerId?: string | null;
}): Promise<PricingResult> {
  const supabase = client();
  if (!supabase) throw new PricingError('DATABASE_UNAVAILABLE', 'Commerce database is unavailable', 503);

  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 100) {
    throw new PricingError('INVALID_ITEMS', 'Invalid order items');
  }

  const ids = input.items.map((item) => item.productId);
  if (new Set(ids).size !== ids.length) throw new PricingError('DUPLICATE_PRODUCT', 'Duplicate product in order');

  for (const item of input.items) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.productId)) {
      throw new PricingError('INVALID_PRODUCT', 'Invalid product reference');
    }
    if (!Number.isInteger(item.quantity) || item.quantity <= 0 || item.quantity > 100) {
      throw new PricingError('INVALID_QUANTITY', 'Invalid item quantity');
    }
  }

  const [{ data: productsData, error: productsError }, { data: settings, error: settingsError }] = await Promise.all([
    supabase
      .from('products')
      .select('id,name,slug,price,currency,image_url,is_active,inventory(available_quantity)')
      .in('id', ids),
    supabase
      .from('store_settings')
      .select('delivery_fee,free_delivery_threshold,currency')
      .eq('id', true)
      .maybeSingle(),
  ]);

  if (productsError || settingsError) {
    throw new PricingError('DATABASE_UNAVAILABLE', 'Unable to price order', 503);
  }

  const productMap = new Map(
    ((productsData ?? []) as unknown as PricingProductRow[]).map((row) => [row.id, row])
  );

  const items: PricingItem[] = [];
  let currency = (settings as SettingsRow | null)?.currency ?? 'GHS';

  for (const requested of input.items) {
    const row = productMap.get(requested.productId);
    if (!row || !row.is_active) throw new PricingError('PRODUCT_UNAVAILABLE', 'Product unavailable');

    const inventory = Array.isArray(row.inventory) ? row.inventory[0] : row.inventory;
    const available = numberValue(inventory?.available_quantity);
    if (available < requested.quantity) throw new PricingError('INSUFFICIENT_STOCK', 'Insufficient stock');

    const price = roundMoney(numberValue(row.price));
    currency = row.currency ?? currency;
    items.push({
      productId: row.id,
      name: row.name,
      slug: row.slug,
      price,
      quantity: requested.quantity,
      image: row.image_url ?? '',
    });
  }

  const rawSubtotal = calculateSubtotal(items.map((item) => ({ price: item.price, quantity: item.quantity })));

  let discount = 0;
  let couponCode: string | null = null;
  const normalizedCoupon = input.couponCode?.trim().toUpperCase() ?? '';
  if (normalizedCoupon) {
    const validation = await validateCoupon(normalizedCoupon, rawSubtotal, input.customerId ?? null);
    if (!validation.valid || !validation.campaign) {
      const messages: Record<string, string> = {
        INVALID_COUPON: 'Invalid coupon code',
        INACTIVE_COUPON: 'Coupon is inactive',
        EXPIRED_COUPON: 'Coupon has expired',
        CAMPAIGN_UNAVAILABLE: 'Coupon campaign is unavailable',
        USAGE_LIMIT: 'Coupon usage limit reached',
        CUSTOMER_INELIGIBLE: 'Coupon is not available to this customer',
        MINIMUM_ORDER: `Coupon requires a minimum order of GH₵ ${validation.campaign?.minOrder ?? 0}`,
      };
      throw new PricingError(validation.reason ?? 'INVALID_COUPON', messages[validation.reason ?? 'INVALID_COUPON']);
    }

    couponCode = validation.campaign.code;
    discount = calculateDiscount({
      subtotal: rawSubtotal,
      type: validation.campaign.type,
      discount: validation.campaign.discount,
      caps: [validation.campaign.maxDiscount, validation.campaign.campaignMaxDiscount],
    });
  }

  const configuredFee = numberValue((settings as SettingsRow | null)?.delivery_fee, 10);
  const configuredThreshold = numberValue((settings as SettingsRow | null)?.free_delivery_threshold, 150);
  const { subtotal, deliveryFee, total } = calculatePricingTotals({
    subtotal: rawSubtotal,
    discount,
    deliveryFee: configuredFee,
    freeDeliveryThreshold: configuredThreshold,
  });

  return {
    items,
    rawSubtotal: roundMoney(rawSubtotal),
    discount,
    subtotal,
    deliveryFee,
    total,
    couponCode,
    currency,
  };
}
