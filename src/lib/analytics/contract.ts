export type AnalyticsPayloadKind =
  | 'overview'
  | 'revenue'
  | 'orders'
  | 'products'
  | 'customers'
  | 'inventory'
  | 'delivery'
  | 'scorecards'
  | 'ledger';

type ObjectValue = Record<string, unknown>;

function isObject(value: unknown): value is ObjectValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireObject(value: unknown, label: string): ObjectValue {
  if (!isObject(value)) throw new Error(`${label} must be an object`);
  return value;
}

function requireArray(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value;
}

function requireNumbers(source: ObjectValue, keys: string[], label: string): void {
  for (const key of keys) {
    if (typeof source[key] !== 'number' || !Number.isFinite(source[key] as number)) {
      throw new Error(`${label}.${key} must be a finite number`);
    }
  }
}

function requireStrings(source: ObjectValue, keys: string[], label: string): void {
  for (const key of keys) {
    const value = source[key];
    if (typeof value !== 'string' && value !== null && value !== undefined) {
      throw new Error(`${label}.${key} must be a string or null`);
    }
  }
}

function requireKeys(source: ObjectValue, keys: string[], label: string): void {
  for (const key of keys) {
    if (!(key in source)) throw new Error(`${label}.${key} is missing`);
  }
}

function assertOverview(value: unknown): void {
  const root = requireObject(value, 'analytics_overview');
  requireKeys(root, [
    'period',
    'kpis',
    'changes',
    'revenueSeries',
    'categoryRevenue',
    'topProducts',
    'deliveryStatus',
    'paymentStatus',
    'orderStatus',
    'recentActivity',
    'customerLocations',
  ], 'analytics_overview');
  const period = requireObject(root.period, 'analytics_overview.period');
  requireKeys(period, ['from', 'to', 'timezone'], 'analytics_overview.period');
  if (period.timezone !== 'Africa/Accra') throw new Error('analytics_overview.period.timezone must be Africa/Accra');
  const kpis = requireObject(root.kpis, 'analytics_overview.kpis');
  requireNumbers(kpis, [
    'totalSales',
    'netSales',
    'orders',
    'averageOrderValue',
    'repeatPurchaseRate',
    'deliverySuccessRate',
    'paymentCollectionRate',
    'grossMargin',
  ], 'analytics_overview.kpis');
  const changes = requireObject(root.changes, 'analytics_overview.changes');
  requireNumbers(changes, ['totalSales', 'netSales', 'orders', 'averageOrderValue'], 'analytics_overview.changes');
  requireArray(root.revenueSeries, 'analytics_overview.revenueSeries');
  requireArray(root.categoryRevenue, 'analytics_overview.categoryRevenue');
  requireArray(root.topProducts, 'analytics_overview.topProducts');
  requireArray(root.deliveryStatus, 'analytics_overview.deliveryStatus');
  requireArray(root.paymentStatus, 'analytics_overview.paymentStatus');
  requireArray(root.orderStatus, 'analytics_overview.orderStatus');
  requireArray(root.recentActivity, 'analytics_overview.recentActivity');
  requireArray(root.customerLocations, 'analytics_overview.customerLocations');
}

function assertRevenue(value: unknown): void {
  const root = requireObject(value, 'analytics_revenue');
  requireKeys(root, ['series', 'breakdown', 'totals', 'comparison'], 'analytics_revenue');
  requireArray(root.series, 'analytics_revenue.series');
  requireArray(root.breakdown, 'analytics_revenue.breakdown');
  const totals = requireObject(root.totals, 'analytics_revenue.totals');
  requireNumbers(totals, ['gross', 'net', 'discount', 'refund', 'orders', 'averageOrderValue'], 'analytics_revenue.totals');
  requireObject(root.comparison, 'analytics_revenue.comparison');
}

function assertOrders(value: unknown): void {
  const root = requireObject(value, 'analytics_orders');
  requireKeys(root, ['totals', 'statusCounts', 'paymentCounts', 'trend'], 'analytics_orders');
  const totals = requireObject(root.totals, 'analytics_orders.totals');
  requireNumbers(totals, ['total', 'pending', 'processing', 'shipped', 'delivered', 'cancelled', 'paidRevenue'], 'analytics_orders.totals');
  requireObject(root.statusCounts, 'analytics_orders.statusCounts');
  requireObject(root.paymentCounts, 'analytics_orders.paymentCounts');
  requireArray(root.trend, 'analytics_orders.trend');
}

function assertProducts(value: unknown): void {
  const root = requireObject(value, 'analytics_products');
  requireKeys(root, ['items', 'totals'], 'analytics_products');
  const items = requireArray(root.items, 'analytics_products.items');
  const totals = requireObject(root.totals, 'analytics_products.totals');
  requireNumbers(totals, ['units', 'revenue', 'active', 'lowStock', 'outOfStock'], 'analytics_products.totals');
  for (const item of items) {
    const product = requireObject(item, 'analytics_products.items[]');
    requireNumbers(product, ['units', 'revenue', 'orders', 'stock', 'reorderLevel', 'trend'], 'analytics_products.items[]');
    requireStrings(product, ['id', 'name', 'slug', 'category', 'status', 'imageUrl'], 'analytics_products.items[]');
  }
}

function assertCustomers(value: unknown): void {
  const root = requireObject(value, 'analytics_customers');
  requireKeys(root, ['kpis', 'segments', 'items', 'totalCount'], 'analytics_customers');
  const kpis = requireObject(root.kpis, 'analytics_customers.kpis');
  requireNumbers(kpis, ['total', 'new', 'returning', 'active', 'averageLifetimeValue', 'repeatRate'], 'analytics_customers.kpis');
  if (typeof root.totalCount !== 'number') throw new Error('analytics_customers.totalCount must be a number');
  requireArray(root.segments, 'analytics_customers.segments');
  requireArray(root.items, 'analytics_customers.items');
}

function assertInventory(value: unknown): void {
  const root = requireObject(value, 'analytics_inventory');
  requireKeys(root, ['kpis', 'items', 'movements'], 'analytics_inventory');
  const kpis = requireObject(root.kpis, 'analytics_inventory.kpis');
  requireNumbers(kpis, ['totalProducts', 'inStock', 'lowStock', 'outOfStock', 'stockValue'], 'analytics_inventory.kpis');
  const items = requireArray(root.items, 'analytics_inventory.items');
  requireArray(root.movements, 'analytics_inventory.movements');
  for (const item of items) {
    const product = requireObject(item, 'analytics_inventory.items[]');
    requireNumbers(product, ['stock', 'reorderLevel', 'value'], 'analytics_inventory.items[]');
  }
}

function assertDelivery(value: unknown): void {
  const root = requireObject(value, 'analytics_delivery');
  requireKeys(root, ['kpis', 'items', 'drivers', 'timeline'], 'analytics_delivery');
  const kpis = requireObject(root.kpis, 'analytics_delivery.kpis');
  requireNumbers(kpis, ['total', 'delivered', 'inTransit', 'pending', 'failed', 'successRate', 'averageDeliveryHours'], 'analytics_delivery.kpis');
  requireArray(root.items, 'analytics_delivery.items');
  requireArray(root.drivers, 'analytics_delivery.drivers');
  requireArray(root.timeline, 'analytics_delivery.timeline');
}

function assertScorecards(value: unknown): void {
  const root = requireObject(value, 'analytics_scorecards');
  requireKeys(root, ['items'], 'analytics_scorecards');
  const items = requireArray(root.items, 'analytics_scorecards.items');
  for (const item of items) {
    const card = requireObject(item, 'analytics_scorecards.items[]');
    requireNumbers(card, ['actual', 'target', 'progress', 'previous', 'trend'], 'analytics_scorecards.items[]');
    requireStrings(card, ['key', 'label', 'status', 'unit', 'period', 'description'], 'analytics_scorecards.items[]');
    if (typeof card.lowerIsBetter !== 'boolean') throw new Error('analytics_scorecards.items[].lowerIsBetter must be a boolean');
  }
}

function assertLedger(value: unknown): void {
  const root = requireObject(value, 'analytics_ledger');
  requireKeys(root, ['kpis', 'items', 'totalCount'], 'analytics_ledger');
  const kpis = requireObject(root.kpis, 'analytics_ledger.kpis');
  requireNumbers(kpis, ['sales', 'expenses', 'refunds', 'fees', 'net', 'contributions', 'loans', 'transfers'], 'analytics_ledger.kpis');
  if (typeof root.totalCount !== 'number') throw new Error('analytics_ledger.totalCount must be a number');
  const items = requireArray(root.items, 'analytics_ledger.items');
  for (const item of items) {
    const entry = requireObject(item, 'analytics_ledger.items[]');
    requireNumbers(entry, ['amount', 'gross', 'discount', 'refund'], 'analytics_ledger.items[]');
  }
}

export function assertAnalyticsPayload(value: unknown, kind: AnalyticsPayloadKind): void {
  switch (kind) {
    case 'overview':
      assertOverview(value);
      return;
    case 'revenue':
      assertRevenue(value);
      return;
    case 'orders':
      assertOrders(value);
      return;
    case 'products':
      assertProducts(value);
      return;
    case 'customers':
      assertCustomers(value);
      return;
    case 'inventory':
      assertInventory(value);
      return;
    case 'delivery':
      assertDelivery(value);
      return;
    case 'scorecards':
      assertScorecards(value);
      return;
    case 'ledger':
      assertLedger(value);
      return;
  }
}
