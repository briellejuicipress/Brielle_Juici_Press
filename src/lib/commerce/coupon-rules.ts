export type CouponValidationReason =
  | 'INVALID_COUPON'
  | 'INACTIVE_COUPON'
  | 'EXPIRED_COUPON'
  | 'CAMPAIGN_UNAVAILABLE'
  | 'USAGE_LIMIT'
  | 'CUSTOMER_INELIGIBLE'
  | 'MINIMUM_ORDER';

export interface CouponRulesInput {
  isActive: boolean;
  expiresAt: string | null;
  startsAt: string | null;
  status: string;
  maxUses: number | null;
  usedCount: number;
  campaignMaxUses: number | null;
  campaignUsesCount: number;
  allowedCustomerIds: string[];
  maxUsesPerCustomer: number | null;
  customerRedemptions: number | null;
  customerId: string | null;
  subtotal: number;
  minOrder: number;
  now?: number;
}

export function evaluateCouponRules(input: CouponRulesInput): CouponValidationReason | null {
  const now = input.now ?? Date.now();

  if (!input.isActive) return 'INACTIVE_COUPON';
  if (input.expiresAt && new Date(input.expiresAt).getTime() <= now) return 'EXPIRED_COUPON';
  if (input.startsAt && new Date(input.startsAt).getTime() > now) return 'CAMPAIGN_UNAVAILABLE';
  if (input.status !== 'active') return 'CAMPAIGN_UNAVAILABLE';
  if (input.maxUses !== null && input.usedCount >= input.maxUses) return 'USAGE_LIMIT';
  if (input.campaignMaxUses !== null && input.campaignUsesCount >= input.campaignMaxUses) {
    return 'USAGE_LIMIT';
  }
  if (
    input.allowedCustomerIds.length > 0 &&
    (!input.customerId || !input.allowedCustomerIds.includes(input.customerId))
  ) {
    return 'CUSTOMER_INELIGIBLE';
  }
  if (
    input.maxUsesPerCustomer !== null &&
    input.customerId &&
    input.customerRedemptions !== null &&
    input.customerRedemptions >= input.maxUsesPerCustomer
  ) {
    return 'USAGE_LIMIT';
  }
  if (input.subtotal < input.minOrder) return 'MINIMUM_ORDER';

  return null;
}
