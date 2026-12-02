import type { MetricDefinition, ScorecardStatus } from './types';

export const METRIC_DEFINITIONS: MetricDefinition[] = [
  {
    key: 'gross_sales',
    label: 'Gross Sales',
    formula: 'sum(order_items.quantity * order_items.unit_price)',
    source: 'orders + order_items',
    unit: 'currency',
    defaultTarget: 1500,
    lowerIsBetter: false,
    description: 'Total value of all ordered items before discounts, delivery fees and refunds.',
  },
  {
    key: 'net_sales',
    label: 'Net Sales',
    formula: 'gross_sales - discounts - refunds',
    source: 'orders + payments',
    unit: 'currency',
    defaultTarget: 1400,
    lowerIsBetter: false,
    description: 'Revenue retained after discounts and refunds have been applied.',
  },
  {
    key: 'total_orders',
    label: 'Total Orders',
    formula: 'count(orders)',
    source: 'orders',
    unit: 'number',
    defaultTarget: 30,
    lowerIsBetter: false,
    description: 'Number of orders placed during the selected period.',
  },
  {
    key: 'average_order_value',
    label: 'Average Order Value',
    formula: 'net_sales / total_orders',
    source: 'orders',
    unit: 'currency',
    defaultTarget: 50,
    lowerIsBetter: false,
    description: 'Average net revenue earned per order in the selected period.',
  },
  {
    key: 'repeat_purchase_rate',
    label: 'Repeat Purchase Rate',
    formula: 'repeat_customers / customers * 100',
    source: 'orders + customers',
    unit: 'percent',
    defaultTarget: 25,
    lowerIsBetter: false,
    description: 'Share of customers who placed more than one order.',
  },
  {
    key: 'delivery_success_rate',
    label: 'Delivery Success Rate',
    formula: 'delivered_deliveries / total_deliveries * 100',
    source: 'deliveries',
    unit: 'percent',
    defaultTarget: 90,
    lowerIsBetter: false,
    description: 'Share of deliveries that were completed successfully.',
  },
  {
    key: 'payment_collection_rate',
    label: 'Payment Collection Rate',
    formula: 'paid_orders / total_orders * 100',
    source: 'orders + payments',
    unit: 'percent',
    defaultTarget: 85,
    lowerIsBetter: false,
    description: 'Share of orders whose payments have been collected in full.',
  },
];

export function safeDivide(numerator: number, denominator: number, fallback = 0): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return fallback;
  const result = numerator / denominator;
  return Number.isFinite(result) ? result : fallback;
}

export function percentageChange(current: number, previous: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return 0;
  if (previous === 0) {
    if (current === 0) return 0;
    return current > 0 ? 100 : -100;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

export function evaluateScorecard(input: {
  actual: number;
  target: number;
  lowerIsBetter?: boolean;
}): { progress: number; status: ScorecardStatus } {
  const lowerIsBetter = input.lowerIsBetter === true;
  const actual = input.actual;
  const target = input.target;

  if (!Number.isFinite(actual) || !Number.isFinite(target)) {
    return { progress: 0, status: 'Below Target' };
  }

  if (target <= 0) {
    if (actual === 0) return { progress: 100, status: 'On Track' };
    if (actual > 0) {
      return { progress: 0, status: lowerIsBetter ? 'Below Target' : 'Exceeding Target' };
    }
    return { progress: 100, status: lowerIsBetter ? 'Exceeding Target' : 'Below Target' };
  }

  const ratio = safeDivide(actual, target);
  const epsilon = 1e-9;

  if (lowerIsBetter) {
    let status: ScorecardStatus;
    if (ratio <= 0.8 + epsilon) status = 'Exceeding Target';
    else if (ratio <= 1 + epsilon) status = 'On Track';
    else if (ratio <= 1.2 + epsilon) status = 'Needs Attention';
    else status = 'Below Target';
    const progress = actual <= 0 ? 100 : clampProgress(safeDivide(target, actual) * 100);
    return { progress, status };
  }

  let status: ScorecardStatus;
  if (ratio >= 1.1 - epsilon) status = 'Exceeding Target';
  else if (ratio >= 1 - epsilon) status = 'On Track';
  else if (ratio >= 0.8 - epsilon) status = 'Needs Attention';
  else status = 'Below Target';
  return { progress: clampProgress(ratio * 100), status };
}
