import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export interface CommerceConfig {
  businessName: string;
  currency: string;
  whatsapp: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  pricing: Record<string, unknown>;
  schemaReady: boolean;
}

function client(): SupabaseClient | null {
  return createSupabaseAdminClient() as unknown as SupabaseClient | null;
}

function numberValue(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function getCommerceConfig(): Promise<CommerceConfig | null> {
  const supabase = client();
  if (!supabase) return null;

  let schemaReady = true;
  let result = await supabase
    .from('store_settings')
    .select('business_name,currency,whatsapp_number,delivery_fee,free_delivery_threshold,order_form_pricing')
    .eq('id', true)
    .maybeSingle();

  if (result.error) {
    schemaReady = false;
    result = await supabase
      .from('store_settings')
      .select('business_name,currency,delivery_fee,free_delivery_threshold')
      .eq('id', true)
      .maybeSingle();
  }

  const data = result.data;
  if (result.error || !data) return null;

  return {
    businessName: data.business_name ?? 'BRIELLE JUICI PRESS',
    currency: data.currency ?? 'GHS',
    whatsapp: data.whatsapp_number ?? '233593953835',
    deliveryFee: numberValue(data.delivery_fee, 10),
    freeDeliveryThreshold: numberValue(data.free_delivery_threshold, 150),
    pricing: (data.order_form_pricing ?? {}) as Record<string, unknown>,
    schemaReady,
  };
}

export async function updateCommerceConfig(input: {
  whatsapp?: string;
  pricing?: Record<string, unknown>;
}): Promise<void> {
  const supabase = client();
  if (!supabase) return;

  const patch: Record<string, unknown> = {};
  if (typeof input.whatsapp === 'string' && input.whatsapp.trim()) patch.whatsapp_number = input.whatsapp.trim();
  if (input.pricing && Object.keys(input.pricing).length > 0) patch.order_form_pricing = input.pricing;
  if (Object.keys(patch).length === 0) return;

  await supabase.from('store_settings').update(patch).eq('id', true);
}
