import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertAnalyticsPayload } from '../src/lib/analytics/contract.ts';

const overview = {
  period: { from: '2026-11-01T00:00:00.000Z', to: '2026-11-24T00:00:00.000Z', timezone: 'Africa/Accra' },
  kpis: {
    totalSales: 1000,
    netSales: 900,
    orders: 20,
    averageOrderValue: 45,
    repeatPurchaseRate: 30,
    deliverySuccessRate: 90,
    paymentCollectionRate: 85,
    grossMargin: 60,
  },
  changes: {
    totalSales: 12.5,
    netSales: 10,
    orders: 5,
    averageOrderValue: 2,
    customers: 8,
    units: 7,
    conversion: 1,
  },
  revenueSeries: [],
  categoryRevenue: [],
  topProducts: [],
  deliveryStatus: [],
  paymentStatus: [],
  orderStatus: [],
  recentActivity: [],
  customerLocations: [],
};

test('analytics contract accepts SQL-shaped overview payloads', () => {
  assert.doesNotThrow(() => assertAnalyticsPayload(overview, 'overview'));
});

test('analytics contract rejects old TS-only overview keys', () => {
  assert.throws(
    () => assertAnalyticsPayload({
      ...overview,
      kpis: { ...overview.kpis, grossSales: overview.kpis.totalSales, totalSales: undefined },
    }, 'overview'),
    /totalSales must be a finite number/
  );
  assert.throws(
    () => assertAnalyticsPayload({
      ...overview,
      changes: { ...overview.changes, totalSales: { current: 100, previous: 80, changePercentage: 25 } },
    }, 'overview'),
    /totalSales must be a finite number/
  );
});

const revenue = {
  series: [],
  breakdown: [],
  totals: { gross: 100, net: 90, discount: 5, refund: 5, orders: 2, averageOrderValue: 45 },
  comparison: { gross: 10, net: 8, orders: 1, averageOrderValue: 2 },
};

const orders = {
  totals: { total: 4, pending: 1, processing: 1, shipped: 1, delivered: 1, cancelled: 0, paidRevenue: 300 },
  statusCounts: { pending: 1, processing: 1, shipped: 1, delivered: 1 },
  paymentCounts: { paid: 4 },
  trend: [],
};

const products = {
  items: [{
    id: 'p1',
    name: 'Juice',
    slug: 'juice',
    category: 'Drinks',
    units: 10,
    revenue: 200,
    orders: 4,
    stock: 12,
    reorderLevel: 5,
    status: 'in_stock',
    trend: 4,
    imageUrl: null,
  }],
  totals: { units: 10, revenue: 200, active: 1, lowStock: 0, outOfStock: 0 },
};

const customers = {
  kpis: { total: 5, new: 2, returning: 3, active: 5, averageLifetimeValue: 120, repeatRate: 60 },
  segments: [],
  items: [],
  totalCount: 5,
};

const inventory = {
  kpis: { totalProducts: 3, inStock: 2, lowStock: 1, outOfStock: 0, stockValue: 500 },
  items: [{ id: 'p1', name: 'Juice', category: 'Drinks', stock: 12, reorderLevel: 5, status: 'in_stock', value: 240, lastMovementAt: null }],
  movements: [],
};

const delivery = {
  kpis: { total: 4, delivered: 3, inTransit: 1, pending: 0, failed: 0, successRate: 75, averageDeliveryHours: 18 },
  items: [],
  drivers: [],
  timeline: [],
};

const scorecards = {
  items: [{
    key: 'gross_sales',
    label: 'Gross Sales',
    actual: 1000,
    target: 1500,
    progress: 66.67,
    status: 'Below Target',
    previous: 900,
    trend: 11.11,
    unit: 'currency',
    period: 'Last 7 days',
    lowerIsBetter: false,
    description: 'Recognised gross sales',
  }],
};

const ledger = {
  kpis: { sales: 1000, expenses: 200, refunds: 50, fees: 20, net: 730, contributions: 0, loans: 0, transfers: 0 },
  items: [{ id: 'f1', type: 'sale', category: 'paystack', description: 'Payment', reference: 'ref', amount: 100, gross: 100, discount: 0, refund: 0, occurredAt: '2026-11-01T00:00:00.000Z', createdBy: null, source: 'payment' }],
  totalCount: 1,
};

test('analytics contract accepts all remaining SQL RPC payloads', () => {
  assert.doesNotThrow(() => assertAnalyticsPayload(revenue, 'revenue'));
  assert.doesNotThrow(() => assertAnalyticsPayload(orders, 'orders'));
  assert.doesNotThrow(() => assertAnalyticsPayload(products, 'products'));
  assert.doesNotThrow(() => assertAnalyticsPayload(customers, 'customers'));
  assert.doesNotThrow(() => assertAnalyticsPayload(inventory, 'inventory'));
  assert.doesNotThrow(() => assertAnalyticsPayload(delivery, 'delivery'));
  assert.doesNotThrow(() => assertAnalyticsPayload(scorecards, 'scorecards'));
  assert.doesNotThrow(() => assertAnalyticsPayload(ledger, 'ledger'));
});

test('analytics contract rejects old TS-only orders totals keys', () => {
  assert.throws(
    () => assertAnalyticsPayload({ ...orders, totals: { totalOrders: 4, completedOrders: 1, totalRevenue: 300 } }, 'orders'),
    /total must be a finite number/
  );
});
