import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { CampaignInput, CommerceCampaign } from './types';
import { evaluateCouponRules, type CouponValidationReason } from './coupon-rules';

export type { CouponValidationReason } from './coupon-rules';

interface CampaignLinkRow {
  id: string;
  name: string;
  description: string | null;
  status: CommerceCampaign['status'];
  starts_at: string | null;
  ends_at: string | null;
  max_uses: number | null;
  uses_count: number;
  max_discount_amount: number | string | null;
  is_active: boolean;
}

interface CampaignRow {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number | string;
  min_order_amount: number | string;
  max_uses: number | null;
  used_count: number;
  max_uses_per_customer?: number | null;
  max_discount_amount?: number | string | null;
  expires_at: string | null;
  is_active: boolean;
  stackable?: boolean;
  campaign_id: string | null;
  allowed_customer_ids?: string[] | null;
  campaigns: CampaignLinkRow | CampaignLinkRow[] | null;
}

const campaignSelect = [
  'id',
  'code',
  'discount_type',
  'discount_value',
  'min_order_amount',
  'max_uses',
  'used_count',
  'max_uses_per_customer',
  'max_discount_amount',
  'expires_at',
  'is_active',
  'stackable',
  'allowed_customer_ids',
  'campaigns(id,name,description,status,starts_at,ends_at,max_uses,uses_count,max_discount_amount,is_active)',
].join(',');

const legacyCampaignSelect = [
  'id',
  'code',
  'discount_type',
  'discount_value',
  'min_order_amount',
  'max_uses',
  'used_count',
  'expires_at',
  'is_active',
  'campaigns(id,name,description,status,starts_at,ends_at,max_uses,uses_count,is_active)',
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

function mapCampaign(row: CampaignRow): CommerceCampaign {
  const campaign = first(row.campaigns);
  return {
    id: row.id,
    code: row.code,
    discount: numberValue(row.discount_value),
    type: row.discount_type,
    minOrder: numberValue(row.min_order_amount),
    description: campaign?.description ?? '',
    status: campaign?.status ?? 'active',
    isActive: Boolean(row.is_active) && Boolean(campaign?.is_active ?? true),
    expiresAt: row.expires_at,
    maxUses: row.max_uses,
    usedCount: numberValue(row.used_count),
    maxUsesPerCustomer: row.max_uses_per_customer ?? null,
    maxDiscount: row.max_discount_amount == null ? null : numberValue(row.max_discount_amount),
    campaignMaxDiscount: campaign?.max_discount_amount == null ? null : numberValue(campaign.max_discount_amount),
    campaignMaxUses: campaign?.max_uses ?? null,
    campaignUsesCount: numberValue(campaign?.uses_count),
    startsAt: campaign?.starts_at ?? null,
    allowedCustomerIds: Array.isArray(row.allowed_customer_ids) ? row.allowed_customer_ids : [],
    stackable: Boolean(row.stackable ?? false),
    campaignId: row.campaign_id,
  };
}

export async function listCampaigns(options: {
  code?: string | null;
  includeInactive?: boolean;
} = {}): Promise<CommerceCampaign[]> {
  const supabase = client();
  if (!supabase) throw new Error('Campaign database is unavailable');

  let query = supabase.from('coupons').select(campaignSelect).order('code', { ascending: true });
  if (options.code) query = query.eq('code', options.code.toUpperCase());
  if (!options.includeInactive) query = query.eq('is_active', true);

  let result = await query;
  if (result.error) {
    let fallback = supabase.from('coupons').select(legacyCampaignSelect).order('code', { ascending: true });
    if (options.code) fallback = fallback.eq('code', options.code.toUpperCase());
    if (!options.includeInactive) fallback = fallback.eq('is_active', true);
    result = await fallback;
  }
  if (result.error) throw new Error('Unable to load campaigns');

  const data = result.data;

  let campaigns = ((data ?? []) as unknown as CampaignRow[]).map(mapCampaign);
  if (!options.includeInactive) {
    campaigns = campaigns.filter(
      (campaign) =>
        campaign.status === 'active' &&
        (!campaign.startsAt || new Date(campaign.startsAt).getTime() <= Date.now()) &&
        (!campaign.expiresAt || new Date(campaign.expiresAt).getTime() > Date.now()) &&
        (campaign.campaignMaxUses === null || campaign.campaignUsesCount < campaign.campaignMaxUses)
    );
  }
  return campaigns;
}

export async function getCampaign(idOrCode: string, includeInactive = false): Promise<CommerceCampaign | null> {
  const campaigns = await listCampaigns({ includeInactive });
  return campaigns.find((campaign) => campaign.id === idOrCode || campaign.code === idOrCode.toUpperCase()) ?? null;
}

export async function validateCoupon(
  code: string,
  subtotal: number,
  customerId?: string | null
): Promise<{ valid: boolean; reason?: CouponValidationReason; campaign?: CommerceCampaign }> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { valid: false, reason: 'INVALID_COUPON' };

  const supabase = client();
  if (!supabase) throw new Error('Campaign database is unavailable');

  let result = await supabase
    .from('coupons')
    .select(campaignSelect)
    .eq('code', normalized)
    .maybeSingle();

  if (result.error) {
    result = await supabase
      .from('coupons')
      .select(legacyCampaignSelect)
      .eq('code', normalized)
      .maybeSingle();
  }

  const data = result.data;
  if (result.error || !data) return { valid: false, reason: 'INVALID_COUPON' };
  const row = data as unknown as CampaignRow;
  const campaign = mapCampaign(row);

  let customerRedemptions: number | null = null;
  if (campaign.maxUsesPerCustomer !== null && customerId) {
    const { count, error: countError } = await supabase
      .from('coupon_redemptions')
      .select('id', { count: 'exact', head: true })
      .eq('coupon_id', campaign.id)
      .eq('customer_id', customerId);
    if (countError) throw new Error('Unable to validate coupon usage');
    customerRedemptions = count ?? 0;
  }

  const reason = evaluateCouponRules({
    isActive: campaign.isActive,
    expiresAt: campaign.expiresAt,
    startsAt: campaign.startsAt,
    status: campaign.status,
    maxUses: campaign.maxUses,
    usedCount: campaign.usedCount,
    campaignMaxUses: campaign.campaignMaxUses,
    campaignUsesCount: campaign.campaignUsesCount,
    allowedCustomerIds: campaign.allowedCustomerIds,
    maxUsesPerCustomer: campaign.maxUsesPerCustomer,
    customerRedemptions,
    customerId: customerId ?? null,
    subtotal,
    minOrder: campaign.minOrder,
  });

  if (reason) return { valid: false, reason, campaign };
  return { valid: true, campaign };
}

export async function createCampaign(input: CampaignInput): Promise<CommerceCampaign> {
  const supabase = client();
  if (!supabase) throw new Error('Campaign database is unavailable');

  const { data: campaignRow, error: campaignError } = await supabase
    .from('campaigns')
    .insert({
      name: input.code,
      description: input.description,
      status: input.status,
      discount_type: input.type,
      discount_value: input.discount,
      min_order_amount: input.minOrder,
      max_uses: input.maxUses ?? null,
      max_discount_amount: input.maxDiscount ?? null,
      is_active: input.isActive,
      starts_at: null,
      ends_at: input.expiresAt ?? null,
    })
    .select('id')
    .single();

  if (campaignError || !campaignRow) throw new Error('Unable to create campaign');

  const { error: couponError } = await supabase.from('coupons').insert({
    campaign_id: campaignRow.id as string,
    code: input.code.toUpperCase(),
    discount_type: input.type,
    discount_value: input.discount,
    min_order_amount: input.minOrder,
    max_uses: input.maxUses ?? null,
    max_uses_per_customer: input.maxUsesPerCustomer ?? null,
    max_discount_amount: input.maxDiscount ?? null,
    expires_at: input.expiresAt ?? null,
    is_active: input.isActive,
    stackable: input.stackable ?? false,
  });

  if (couponError) {
    await supabase.from('campaigns').delete().eq('id', campaignRow.id as string);
    throw new Error('Unable to create coupon');
  }

  return (await getCampaign(input.code.toUpperCase(), true))!;
}

export async function updateCampaign(idOrCode: string, input: CampaignInput): Promise<CommerceCampaign | null> {
  const supabase = client();
  if (!supabase) throw new Error('Campaign database is unavailable');

  const existing = await getCampaign(idOrCode, true);
  if (!existing) return null;

  if (existing.campaignId) {
    const { error } = await supabase
      .from('campaigns')
      .update({
        name: input.code,
        description: input.description,
        status: input.status,
        discount_type: input.type,
        discount_value: input.discount,
        min_order_amount: input.minOrder,
        max_uses: input.maxUses ?? null,
        max_discount_amount: input.maxDiscount ?? null,
        is_active: input.isActive,
        ends_at: input.expiresAt ?? null,
      })
      .eq('id', existing.campaignId);
    if (error) throw new Error('Unable to update campaign');
  }

  const { error } = await supabase
    .from('coupons')
    .update({
      code: input.code.toUpperCase(),
      discount_type: input.type,
      discount_value: input.discount,
      min_order_amount: input.minOrder,
      max_uses: input.maxUses ?? null,
      max_uses_per_customer: input.maxUsesPerCustomer ?? null,
      max_discount_amount: input.maxDiscount ?? null,
      expires_at: input.expiresAt ?? null,
      is_active: input.isActive,
      stackable: input.stackable ?? false,
    })
    .eq('id', existing.id);

  if (error) throw new Error('Unable to update coupon');
  return getCampaign(input.code.toUpperCase(), true);
}

export async function deleteCampaign(idOrCode: string): Promise<boolean> {
  const supabase = client();
  if (!supabase) throw new Error('Campaign database is unavailable');

  const existing = await getCampaign(idOrCode, true);
  if (!existing) return false;

  const { error } = await supabase.from('coupons').delete().eq('id', existing.id);
  if (error) throw new Error('Unable to delete coupon');

  if (existing.campaignId) {
    const { count } = await supabase
      .from('coupons')
      .select('id', { count: 'exact', head: true })
      .eq('campaign_id', existing.campaignId);
    if ((count ?? 0) === 0) {
      await supabase.from('campaigns').delete().eq('id', existing.campaignId);
    }
  }

  return true;
}
