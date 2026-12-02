export interface PricedLine {
  price: number;
  quantity: number;
}

export interface DiscountInput {
  subtotal: number;
  type: 'percentage' | 'fixed';
  discount: number;
  caps: readonly (number | null)[];
}

export interface PricingTotalsInput {
  subtotal: number;
  discount: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
}

export interface PricingTotals {
  subtotal: number;
  deliveryFee: number;
  total: number;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateSubtotal(lines: readonly PricedLine[]): number {
  let subtotal = 0;
  for (const line of lines) {
    const quantity = Number.isFinite(line.quantity) && line.quantity > 0 ? Math.floor(line.quantity) : 0;
    subtotal = roundMoney(subtotal + roundMoney(line.price) * quantity);
  }
  return subtotal;
}

export function calculateDiscount(input: DiscountInput): number {
  const base =
    input.type === 'percentage'
      ? roundMoney((input.subtotal * input.discount) / 100)
      : roundMoney(input.discount);
  const caps = input.caps.filter((value): value is number => value !== null);
  const capped = caps.length > 0 ? Math.min(base, ...caps) : base;
  return roundMoney(Math.min(capped, input.subtotal));
}

export function calculateDeliveryFee(subtotal: number, deliveryFee: number, freeDeliveryThreshold: number): number {
  return subtotal <= 0 || subtotal > freeDeliveryThreshold ? 0 : deliveryFee;
}

export function calculatePricingTotals(input: PricingTotalsInput): PricingTotals {
  const subtotal = roundMoney(Math.max(0, input.subtotal - input.discount));
  const deliveryFee = calculateDeliveryFee(subtotal, input.deliveryFee, input.freeDeliveryThreshold);
  return { subtotal, deliveryFee, total: roundMoney(subtotal + deliveryFee) };
}
