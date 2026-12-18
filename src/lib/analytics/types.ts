export type AnalyticsPreset = 'today' | '7d' | '30d' | '90d' | 'custom' | 'all';

export type AnalyticsTimezone = 'Africa/Accra';

export type ScorecardStatus = 'On Track' | 'Needs Attention' | 'Below Target' | 'Exceeding Target';

export type RevenueGranularity = 'day' | 'week' | 'month';

export type RevenueGroupBy = 'category' | 'payment_method' | 'product';

export type MetricUnit = 'currency' | 'percent' | 'number' | 'count';

export type MetricKey =
  | 'gross_sales'
  | 'net_sales'
  | 'total_orders'
  | 'average_order_value'
  | 'repeat_purchase_rate'
  | 'delivery_success_rate'
  | 'payment_collection_rate';

export interface AnalyticsRange {
  from: Date;
  to: Date;
  previousFrom: Date;
  previousTo: Date;
  preset: AnalyticsPreset;
  timezone: AnalyticsTimezone;
}

export interface MetricDefinition {
  key: MetricKey;
  label: string;
  formula: string;
  source: string;
  unit: MetricUnit;
  defaultTarget: number;
  lowerIsBetter: boolean;
  description: string;
}

export interface AnalyticsPeriod {
  from: string;
  to: string;
  timezone: AnalyticsTimezone;
}

export type AnalyticsChanges = Record<string, number>;

export interface OverviewKpis {
  totalSales: number;
  netSales: number;
  orders: number;
  averageOrderValue: number;
  repeatPurchaseRate: number;
  deliverySuccessRate: number;
  paymentCollectionRate: number;
  grossMargin: number;
}

export interface RevenueSeriesPoint {
  date: string;
  revenue: number;
  orders: number;
  gross?: number;
  net?: number;
  discount?: number;
  refund?: number;
}

export interface RevenueBreakdownItem {
  key?: string;
  label?: string;
  category?: string;
  name?: string;
  revenue: number;
  gross?: number;
  units?: number;
  orders?: number;
  stock?: number;
  trend?: number;
  id?: string;
}

export interface StatusCount {
  status: string;
  count: number;
}

export interface RecentActivity {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  amount: number;
  occurredAt: string;
}

export interface CustomerLocation {
  location: string;
  customers: number;
}

export interface AnalyticsOverview {
  period: AnalyticsPeriod;
  kpis: OverviewKpis;
  changes: AnalyticsChanges;
  revenueSeries: RevenueSeriesPoint[];
  categoryRevenue: RevenueBreakdownItem[];
  topProducts: RevenueBreakdownItem[];
  deliveryStatus: StatusCount[];
  paymentStatus: StatusCount[];
  orderStatus: StatusCount[];
  recentActivity: RecentActivity[];
  customerLocations: CustomerLocation[];
}

export interface RevenueTotals {
  gross: number;
  net: number;
  discount: number;
  refund: number;
  orders: number;
  averageOrderValue: number;
}

export interface RevenueComparison {
  gross: number;
  net: number;
  orders: number;
  averageOrderValue: number;
}

export interface RevenueAnalytics {
  series: Array<{
    date: string;
    gross: number;
    net: number;
    discount: number;
    refund: number;
    orders: number;
  }>;
  breakdown: Array<{
    key: string;
    label: string;
    revenue: number;
    gross: number;
    orders: number;
    units: number;
  }>;
  totals: RevenueTotals;
  comparison: RevenueComparison;
}

export interface OrdersAnalytics {
  totals: {
    total: number;
    pending: number;
    processing: number;
    shipped: number;
    delivered: number;
    cancelled: number;
    paidRevenue: number;
  };
  statusCounts: StatusCount[] | Record<string, number>;
  paymentCounts: StatusCount[] | Record<string, number>;
  trend: Array<{ date: string; orders: number; revenue: number }>;
}

export interface ProductAnalyticsItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  units: number;
  revenue: number;
  orders: number;
  stock: number;
  reorderLevel: number;
  status: string;
  trend: number;
  imageUrl: string | null;
}

export interface ProductsAnalytics {
  items: ProductAnalyticsItem[];
  totals: {
    units: number;
    revenue: number;
    active: number;
    lowStock: number;
    outOfStock: number;
  };
}

export interface CustomerSegment {
  key: string;
  label: string;
  customers: number;
  revenue: number;
}

export interface CustomerAnalyticsItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  orders: number;
  totalSpent: number;
  averageOrderValue: number;
  status: string;
  lastOrderAt: string | null;
}

export interface CustomersAnalytics {
  kpis: {
    total: number;
    new: number;
    returning: number;
    active: number;
    averageLifetimeValue: number;
    repeatRate: number;
  };
  segments: CustomerSegment[];
  items: CustomerAnalyticsItem[];
  totalCount: number;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: string;
  quantity: number;
  reason: string;
  createdAt: string;
  actorName: string;
}

export interface InventoryAnalytics {
  kpis: {
    totalProducts: number;
    inStock: number;
    lowStock: number;
    outOfStock: number;
    stockValue: number;
  };
  items: Array<{
    id: string;
    name: string;
    category: string;
    stock: number;
    reorderLevel: number;
    status: string;
    value: number;
    lastMovementAt: string | null;
  }>;
  movements: StockMovement[];
}

export interface DeliveryAnalytics {
  kpis: {
    total: number;
    delivered: number;
    inTransit: number;
    pending: number;
    failed: number;
    successRate: number;
    averageDeliveryHours: number;
  };
  items: Array<{
    id: string;
    orderNumber: string;
    customer: string;
    phone: string;
    address: string;
    status: string;
    driver: string;
    eta: string | null;
    placedAt: string | null;
    deliveredAt: string | null;
  }>;
  drivers: Array<{
    id: string;
    name: string;
    phone: string;
    vehicle: string;
    total: number;
    delivered: number;
    successRate: number;
    rating: number;
  }>;
  timeline: Array<{
    id: string;
    orderNumber: string;
    status: string;
    driver: string;
    at: string;
    note: string;
  }>;
}

export interface ScorecardItem {
  key: string;
  label: string;
  actual: number;
  target: number;
  progress: number;
  status: ScorecardStatus;
  previous: number;
  trend: number;
  unit: string;
  period: string;
  lowerIsBetter: boolean;
  description: string;
}

export interface ScorecardsAnalytics {
  items: ScorecardItem[];
}

export interface LedgerEntryMetadata {
  flavor?: string | null;
  size?: number | null;
  quantity?: number | null;
  unitPrice?: number | null;
  channel?: string | null;
  buyer?: string | null;
}

export interface LedgerEntry {
  id: string;
  type: string;
  category: string;
  description: string;
  reference: string;
  amount: number;
  gross: number;
  discount: number;
  refund: number;
  occurredAt: string;
  createdBy: string | null;
  source: string;
  flavor?: string | null;
  size?: number | null;
  quantity?: number | null;
  unitPrice?: number | null;
  channel?: string | null;
  buyer?: string | null;
  metadata?: LedgerEntryMetadata | null;
}

export interface LedgerAnalytics {
  kpis: {
    sales: number;
    expenses: number;
    refunds: number;
    fees: number;
    net: number;
    contributions: number;
    loans: number;
    transfers: number;
  };
  items: LedgerEntry[];
  totalCount: number;
}

export interface CreateLedgerEntryInput {
  type: string;
  category: string;
  description: string;
  amount: number;
  reference?: string | null;
  occurredAt?: string | null;
  metadata?: LedgerEntryMetadata | null;
  actorId: string;
}

export interface UpdateLedgerEntryInput extends CreateLedgerEntryInput {
  id: string;
}

export interface AdjustInventoryStockInput {
  productId: string;
  movementType: string;
  quantity: number;
  reason: string;
  referenceOrderId?: string | null;
  actorId: string;
}

export interface UpdateDeliveryStatusInput {
  deliveryId: string;
  status: string;
  driverId?: string | null;
  note?: string | null;
  actorId: string;
}

export interface SetScorecardTargetInput {
  metricKey: string;
  target: number;
  label: string;
  unit: string;
  lowerIsBetter: boolean;
  period: string;
  actorId: string;
}
