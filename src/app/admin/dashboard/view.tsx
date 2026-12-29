'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { isReauthRequiredResponse, useAdminReauth } from '@/hooks/use-admin-reauth';
import {
  Leaf,
  ShoppingCart,
  Users,
  DollarSign,
  Package,
  TrendingUp,
  ArrowUpRight,
  ArrowRight,
  MoreVertical,
  AlertCircle,
  Star,
  ChevronRight,
  Plus,
  Crown,
  Zap,
  BarChart2,
  ShieldCheck,
  Truck,
  Megaphone,
  Clock,
  Globe,
  Receipt,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { CountUp } from '@/components/motion/CountUp';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AdminChartEmpty,
  AdminChartTooltip,
  AdminErrorBanner,
} from '@/components/analytics/AdminChartPrimitives';
import { useAnalyticsData } from '@/hooks/use-analytics-data';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';

type StatusEntry = { status?: string; name?: string; label?: string; count?: number; value?: number };
type StatusCollection = StatusEntry[] | Record<string, number | StatusEntry | undefined>;

type Overview = {
  period?: { label?: string; from?: string; to?: string } | string;
  kpis?: {
    totalSales?: number;
    netSales?: number;
    orders?: number;
    averageOrderValue?: number;
    repeatPurchaseRate?: number;
    deliverySuccessRate?: number;
    paymentCollectionRate?: number;
    grossMargin?: number;
  };
  changes?: Record<string, number | string | null | undefined>;
  revenueSeries?: Array<{ date?: string; revenue?: number; orders?: number }>;
  categoryRevenue?: Array<{ category?: string; revenue?: number; units?: number }>;
  topProducts?: Array<{
    id?: string;
    name?: string;
    category?: string;
    units?: number;
    revenue?: number;
    stock?: number;
    trend?: number;
    status?: string;
    imageUrl?: string | null;
  }>;
  deliveryStatus?: StatusCollection;
  paymentStatus?: StatusCollection;
  orderStatus?: StatusCollection;
  recentActivity?: Array<{
    id?: string;
    type?: string;
    title?: string;
    subtitle?: string;
    amount?: number | null;
    occurredAt?: string;
  }>;
  customerLocations?: Array<{ location?: string; customers?: number }>;
};

type StoreConfigResponse = { value?: string | null };

type DisplayConfig = {
  deliveryFee?: number;
  freeDeliveryThreshold?: number;
};

type QuickOrderItem = {
  id: string;
  orderNumber: string;
  customer: string;
  items: number;
  total: number;
  status: string;
};

type ChannelsStatus = {
  mode?: string;
  configured?: boolean;
  mobileMoney?: boolean;
};

type InventoryOverviewResponse = {
  kpis?: {
    totalProducts?: number;
    inStock?: number;
    lowStock?: number;
    outOfStock?: number;
    stockValue?: number;
  };
  items?: Array<{
    id: string;
    name: string;
    category: string;
    stock: number;
    reorderLevel: number;
    status: string;
  }>;
};

type DeliveryOverviewResponse = {
  kpis?: {
    total?: number;
    delivered?: number;
    inTransit?: number;
    pending?: number;
    failed?: number;
    successRate?: number;
  };
};

type LedgerOverviewResponse = {
  kpis?: {
    sales?: number;
    expenses?: number;
    refunds?: number;
    net?: number;
  };
  items?: Array<{
    id: string;
    type: string;
    category: string;
    description: string;
    amount: number;
    occurredAt: string;
    source: string;
  }>;
};

type ExperienceOverviewResponse = {
  schemaReady?: boolean;
  pages?: Array<{
    id: string;
    title: string;
    routePath: string;
    status: string;
    hasUnpublishedDraft?: boolean;
  }>;
  themes?: Array<{
    id: string;
    name: string;
    status: string;
    isActive?: boolean;
    hasUnpublishedDraft?: boolean;
  }>;
  campaigns?: Array<{
    id: string;
    title: string;
    kind: string;
    status: string;
    placement: string;
  }>;
  socialPosts?: Array<{
    id: string;
    title: string;
    status: string;
  }>;
  automation?: {
    unresolvedAlertsCount?: number;
  };
};

type PromoCampaignsResponse = {
  campaigns?: Array<{
    id: string;
    code: string;
    description?: string;
    status: string;
    isActive: boolean;
  }>;
};

type EditorialOverviewResponse = {
  schemaReady?: boolean;
  articles?: Array<{
    id: string;
    title: string;
    slug: string;
    status: string;
  }>;
};

type SeoReadinessResponse = {
  siteUrl?: string;
  activeProductsCount?: number;
  publishedArticlesCount?: number;
  indexableCoreRoutes?: string[];
};

const TAB_TO_ORDER_STATUS: Record<string, string> = {
  Pending: 'Pending',
  Preparing: 'Processing',
  'Out for Delivery': 'Shipped',
  Delivered: 'Delivered',
};

function activityHref(type: string): string {
  if (type === 'order') return '/admin/orders';
  if (type === 'customer') return '/admin/customers';
  if (type === 'payment') return '/admin/payments';
  if (type === 'alert') return '/admin/inventory';
  return '/admin/analytics';
}

function parseDisplayConfig(payload: StoreConfigResponse | null): DisplayConfig {
  if (!payload?.value) return {};
  try {
    const parsed = JSON.parse(payload.value) as Record<string, unknown>;
    const fee = Number(parsed.deliveryFee);
    const threshold = Number(parsed.freeDeliveryThreshold);
    return {
      deliveryFee: Number.isFinite(fee) ? fee : undefined,
      freeDeliveryThreshold: Number.isFinite(threshold) ? threshold : undefined,
    };
  } catch {
    return {};
  }
}

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function statusCount(source: StatusCollection | undefined, keys: string[]): number {
  if (!source) return 0;
  const wanted = keys.map((key) => key.toLowerCase());
  if (Array.isArray(source)) {
    return source.reduce((sum, entry) => {
      const label = String(entry?.status ?? entry?.name ?? entry?.label ?? '').toLowerCase();
      return wanted.some((key) => label.includes(key)) ? sum + toNumber(entry?.count ?? entry?.value) : sum;
    }, 0);
  }
  return Object.entries(source).reduce((sum, [name, value]) => {
    if (!wanted.some((key) => name.toLowerCase().includes(key))) return sum;
    if (typeof value === 'number') return sum + toNumber(value);
    return sum + toNumber(value?.count ?? value?.value);
  }, 0);
}

function changeValue(changes: Overview['changes'], keys: string[]): number | null {
  if (!changes) return null;
  for (const key of keys) {
    const raw = changes[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
    if (typeof raw === 'string' && raw.trim()) {
      const parsed = Number(raw.replace('%', '').trim());
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function changeText(value: number | null): string {
  if (value === null) return '—';
  return `${value > 0 ? '+' : ''}${Math.round(value)}%`;
}

export default function AdminDashboardPage() {
  const [activeOrderTab, setActiveOrderTab] = React.useState('Pending');
  const [activeAnalyticsTab, setActiveAnalyticsTab] = React.useState('Sales');
  const [activeSettingsTab, setActiveSettingsTab] = React.useState('General');
  const [preset, setPreset] = React.useState('7d');
  const [tabOrders, setTabOrders] = React.useState<QuickOrderItem[]>([]);
  const [channels, setChannels] = React.useState<ChannelsStatus | null>(null);
  const [deliveryFeeDraft, setDeliveryFeeDraft] = React.useState<string | null>(null);
  const [thresholdDraft, setThresholdDraft] = React.useState<string | null>(null);
  const [savingSettings, setSavingSettings] = React.useState(false);
  const [settingsMessage, setSettingsMessage] = React.useState<string | null>(null);
  const { promptReauth, dialogProps: reauthDialogProps } = useAdminReauth();

  const {
    data: overview,
    error,
    loading,
    refresh: refreshOverview,
  } = useAnalyticsData<Overview>(
    `/api/admin/analytics/overview?preset=${encodeURIComponent(preset)}`,
    [preset]
  );
  const { data: inventoryData, loading: inventoryLoading } =
    useAnalyticsData<InventoryOverviewResponse>('/api/admin/analytics/inventory');
  const { data: deliveryData, loading: deliveryLoading } =
    useAnalyticsData<DeliveryOverviewResponse>(
      `/api/admin/analytics/delivery?preset=${encodeURIComponent(preset)}`,
      [preset]
    );
  const { data: ledgerData, loading: ledgerLoading } =
    useAnalyticsData<LedgerOverviewResponse>(
      `/api/admin/analytics/ledger?preset=${encodeURIComponent(preset)}&limit=5`,
      [preset]
    );
  const { data: experienceOverview, loading: experienceLoading } =
    useAnalyticsData<ExperienceOverviewResponse>('/api/admin/experience/overview');
  const { data: promoCampaignsData } =
    useAnalyticsData<PromoCampaignsResponse>('/api/campaigns?operational=true');
  const { data: editorialData } =
    useAnalyticsData<EditorialOverviewResponse>('/api/editorial?operational=true');
  const { data: seoReadiness } =
    useAnalyticsData<SeoReadinessResponse>('/api/admin/analytics/seo-readiness');
  const { data: configPayload, refresh: refreshConfig } = useAnalyticsData<StoreConfigResponse>('/api/store?key=bjp%3Aconfig');
  const displayConfig = React.useMemo(() => parseDisplayConfig(configPayload), [configPayload]);

  const deliveryFeeInput =
    deliveryFeeDraft ?? (displayConfig.deliveryFee !== undefined ? String(displayConfig.deliveryFee) : '');
  const thresholdInput =
    thresholdDraft ?? (displayConfig.freeDeliveryThreshold !== undefined ? String(displayConfig.freeDeliveryThreshold) : '');

  React.useEffect(() => {
    const controller = new AbortController();
    fetch('/api/payments/channels', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: ChannelsStatus) => {
        if (!controller.signal.aborted) setChannels(data);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    const mappedStatus = TAB_TO_ORDER_STATUS[activeOrderTab] ?? 'Pending';
    fetch(`/api/orders?page=1&pageSize=5&status=${encodeURIComponent(mappedStatus)}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: { orders?: QuickOrderItem[] }) => {
        if (!controller.signal.aborted) setTabOrders(Array.isArray(data.orders) ? data.orders : []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setTabOrders([]);
      });
    return () => controller.abort();
  }, [activeOrderTab]);

  const handleSaveQuickSettings = async () => {
    const fee = Number(deliveryFeeInput);
    const threshold = Number(thresholdInput);
    if (!Number.isFinite(fee) || fee < 0 || !Number.isFinite(threshold) || threshold < 0) {
      setSettingsMessage('Enter valid non-negative rates before saving.');
      return;
    }
    setSavingSettings(true);
    setSettingsMessage(null);
    try {
      let existing: Record<string, unknown> = {};
      if (configPayload?.value) {
        try {
          existing = JSON.parse(configPayload.value) as Record<string, unknown>;
        } catch {
          existing = {};
        }
      }
      const response = await fetch('/api/store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: 'bjp:config',
          value: JSON.stringify({
            ...existing,
            deliveryFee: fee,
            freeDeliveryThreshold: threshold,
          }),
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
      if (isReauthRequiredResponse(response.status, body)) {
        promptReauth('save delivery fee settings', handleSaveQuickSettings);
        return;
      }
      if (!response.ok) throw new Error(body.error || 'Unable to save settings');
      setSettingsMessage('Delivery rates updated.');
      refreshConfig();
    } catch {
      setSettingsMessage('Unable to update settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const kpis: NonNullable<Overview['kpis']> = overview?.kpis ?? {};
  const changes = overview?.changes;
  const revenueSeries = overview?.revenueSeries ?? [];
  const topProducts = overview?.topProducts ?? [];
  const locations = overview?.customerLocations ?? [];

  const totalSales = toNumber(kpis.totalSales);
  const ordersCount = toNumber(kpis.orders);
  const unitsSold = topProducts.reduce((sum, product) => sum + toNumber(product?.units), 0);
  const totalCustomers = locations.reduce((sum, location) => sum + toNumber(location?.customers), 0);
  const conversionRate = toNumber(kpis.paymentCollectionRate);

  const rawRepeatRate = toNumber(kpis.repeatPurchaseRate);
  const repeatRate = Math.min(100, Math.max(0, rawRepeatRate));
  const returningPct = Math.round(repeatRate);
  const newPct = Math.max(0, 100 - returningPct);
  const customerPieData = [
    { name: 'Returning', value: returningPct, color: '#e5e5e5' },
    { name: 'New', value: newPct, color: '#a3a3a3' },
  ];

  const activityItems = (overview?.recentActivity ?? []).map((act) => {
    const type = String(act?.type ?? 'order').toLowerCase();
    const amount = act?.amount == null ? '' : ` · ${formatCurrency(toNumber(act.amount))}`;
    return {
      id: act?.id,
      type,
      title: act?.title ?? 'Activity',
      detail: `${act?.subtitle ?? ''}${amount}`.trim(),
      amount: act?.amount ?? null,
      time: act?.occurredAt ? formatDate(act.occurredAt) : '—',
      color:
        type === 'order'
          ? 'green'
          : type === 'customer'
          ? 'blue'
          : type === 'payment'
          ? 'gray'
          : type === 'alert'
          ? 'red'
          : 'yellow',
    };
  });

  const orderTabs = [
    { name: 'Pending', count: statusCount(overview?.orderStatus, ['pending']) },
    { name: 'Preparing', count: statusCount(overview?.orderStatus, ['preparing', 'processing']) },
    { name: 'Out for Delivery', count: statusCount(overview?.orderStatus, ['out for delivery', 'out_for_delivery', 'shipped']) },
    { name: 'Delivered', count: statusCount(overview?.orderStatus, ['delivered']) },
  ];

  const orderRows = tabOrders.slice(0, 5).map((order) => ({
    id: order.orderNumber || order.id,
    name: order.customer,
    items: order.items,
    total: order.total,
    status: order.status,
    color: 'bg-white/20 text-white',
  }));
  const periodComparisonLabel = preset === '7d' ? 'vs. last week' : 'vs. prior period';
  const presetLabel =
    preset === 'today' ? 'Today' : preset === '7d' ? 'Last 7 days' : preset === '90d' ? 'Last 90 days' : 'Last 30 days';

  const inventoryRows = topProducts.slice(0, 5).map((product) => ({
    id: product.id,
    name: product.name ?? '—',
    subtitle: product.category ?? '',
    image: product.imageUrl ?? null,
    stock: toNumber(product.stock),
    status: product.status ?? (toNumber(product.stock) > 0 ? 'In Stock' : 'Out of Stock'),
  }));

  const pendingOrdersCount = statusCount(overview?.orderStatus, ['pending']);
  const completedOrdersCount = statusCount(overview?.orderStatus, ['delivered']);
  const productCount = inventoryData?.kpis?.totalProducts ?? null;
  const lowStockItems = (inventoryData?.items ?? []).filter(
    (item) =>
      item.status === 'low_stock' ||
      item.status === 'out_of_stock' ||
      (item.reorderLevel > 0 && item.stock <= item.reorderLevel)
  );
  const lowStockCount =
    inventoryData?.kpis?.lowStock != null
      ? toNumber(inventoryData.kpis.lowStock) + toNumber(inventoryData.kpis.outOfStock)
      : lowStockItems.length;

  const experienceSchemaReady = experienceOverview ? experienceOverview.schemaReady !== false : null;
  const publishedPages = (experienceOverview?.pages ?? []).filter((p) => p.status === 'published');
  const activeTheme = (experienceOverview?.themes ?? []).find((t) => t.isActive) ?? null;
  const activeExperienceCampaigns = (experienceOverview?.campaigns ?? []).filter(
    (c) => c.status === 'published'
  );
  const activePromoCampaigns = (promoCampaignsData?.campaigns ?? []).filter(
    (c) => c.isActive && c.status === 'active'
  );
  const activeCampaignsTotal = activeExperienceCampaigns.length + activePromoCampaigns.length;

  const pendingApprovalQueue = [
    ...(experienceOverview?.pages ?? [])
      .filter((p) => p.status === 'preview' || p.status === 'approved' || p.hasUnpublishedDraft)
      .map((p) => ({
        id: `page:${p.id}`,
        title: p.title,
        kind: `Page (${p.routePath})`,
        stage: p.hasUnpublishedDraft ? 'Draft pending' : p.status,
        href: p.routePath === '/' ? '/admin/experience/landing' : '/admin/experience/pages',
      })),
    ...(experienceOverview?.themes ?? [])
      .filter((t) => t.status === 'preview' || t.status === 'approved' || t.hasUnpublishedDraft)
      .map((t) => ({
        id: `theme:${t.id}`,
        title: t.name,
        kind: 'Theme',
        stage: t.hasUnpublishedDraft ? 'Draft pending' : t.status,
        href: '/admin/experience/themes',
      })),
    ...(experienceOverview?.campaigns ?? [])
      .filter((c) => c.status === 'preview' || c.status === 'approved')
      .map((c) => ({
        id: `camp:${c.id}`,
        title: c.title,
        kind: c.kind.replace(/_/g, ' '),
        stage: c.status,
        href: c.kind === 'visual_campaign' ? '/admin/experience/campaigns' : '/admin/experience/ads',
      })),
    ...(experienceOverview?.socialPosts ?? [])
      .filter((s) => s.status === 'in_review' || s.status === 'approved')
      .map((s) => ({
        id: `social:${s.id}`,
        title: s.title,
        kind: 'Social Post',
        stage: s.status.replace(/_/g, ' '),
        href: '/admin/experience/social',
      })),
    ...(editorialData?.articles ?? [])
      .filter((a) => a.status === 'in_review' || a.status === 'approved')
      .map((a) => ({
        id: `article:${a.id}`,
        title: a.title,
        kind: 'Editorial Guide',
        stage: a.status.replace(/_/g, ' '),
        href: '/admin/marketing',
      })),
  ];

  const recentTransactions = (ledgerData?.items ?? []).slice(0, 5);
  const deliveryKpis = deliveryData?.kpis ?? {};
  const fulfilmentTotal = toNumber(deliveryKpis.total);
  const fulfilmentPending = toNumber(deliveryKpis.pending);
  const fulfilmentInTransit = toNumber(deliveryKpis.inTransit);
  const fulfilmentDelivered = toNumber(deliveryKpis.delivered);
  const fulfilmentFailed = toNumber(deliveryKpis.failed);

  const analyticsBarData =
    activeAnalyticsTab === 'Products'
      ? topProducts.map((product) => ({ label: product.name ?? '', value: toNumber(product.units) }))
      : activeAnalyticsTab === 'Customers' || activeAnalyticsTab === 'Locations'
      ? locations.map((location) => ({ label: location.location ?? '', value: toNumber(location.customers) }))
      : revenueSeries.map((point) => ({ label: point.date ?? '', value: toNumber(point.revenue) }));

  const locationRows = [0, 1, 2].map((index) => {
    const location = locations[index];
    const count = toNumber(location?.customers);
    return {
      location: location?.location ?? '—',
      share: location && totalCustomers > 0 ? `${Math.round((count / totalCustomers) * 100)}%` : '—',
    };
  });

  const errorLine = error ? (
    <AdminErrorBanner
      message={error}
      onRetry={refreshOverview}
      className="py-1.5 px-2.5 text-[11px]"
    />
  ) : null;
  const loadingLine = loading ? <p className="text-[11px] text-neutral-500">Loading…</p> : null;

  return (
    <AdminPageShell placeholder="Search anything...">
        {/* Scrollable Dashboard Body */}
        <main
          data-lenis-prevent="true"
          className="flex-1 overflow-y-auto p-3 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-6 scrollbar-hide"
        >
          {/* Welcome Banner */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
              <Leaf className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Welcome Back, Admin!
              </h1>
              <p className="text-xs sm:text-sm text-neutral-400">
                Here&apos;s what&apos;s happening with your Brielle Juici Press business today.
              </p>
            </div>
          </div>

          {/* Top Row: 4 Metric Cards + 1 Right Promo Banner (Exact replica of Image 5) */}
          <div data-tour="admin-kpis" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-3.5 sm:gap-4">
            {/* 1. Total Orders */}
            <div className="xl:col-span-1 rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 flex flex-col justify-between hover:border-white/30 transition-all lift-sm animate-rise">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-400">Total Orders</span>
                <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-white">
                  <ShoppingCart className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-4">
                {loading ? (
                  <Skeleton className="h-8 w-20" />
                ) : (
                  <p className="text-2xl font-black text-white tracking-tight tabular-nums">
                    <CountUp value={ordersCount} />
                  </p>
                )}
                <div className="flex items-center gap-1 text-[11px] font-semibold text-white mt-1">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{loading ? '—' : changeText(changeValue(changes, ['orders']))}</span>
                  <span className="text-neutral-500 font-normal">{periodComparisonLabel}</span>
                </div>
              </div>
            </div>

            {/* 2. Total Customers */}
            <div className="xl:col-span-1 rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 flex flex-col justify-between hover:border-white/30 transition-all lift-sm animate-rise">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-400">Total Customers</span>
                <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-white">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-4">
                {loading ? (
                  <Skeleton className="h-8 w-20" />
                ) : (
                  <p className="text-2xl font-black text-white tracking-tight tabular-nums">
                    <CountUp value={totalCustomers} />
                  </p>
                )}
                <div className="flex items-center gap-1 text-[11px] font-semibold text-white mt-1">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{loading ? '—' : changeText(changeValue(changes, ['customers', 'totalCustomers']))}</span>
                  <span className="text-neutral-500 font-normal">{periodComparisonLabel}</span>
                </div>
              </div>
            </div>

            {/* 3. Revenue */}
            <div className="xl:col-span-1 rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 flex flex-col justify-between hover:border-white/30 transition-all lift-sm animate-rise">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-400">Revenue</span>
                <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-white">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-4">
                {loading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <p className="text-2xl font-black text-white tracking-tight tabular-nums">
                    <CountUp value={totalSales} format={(value) => formatCurrency(value)} />
                  </p>
                )}
                <div className="flex items-center gap-1 text-[11px] font-semibold text-white mt-1">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{loading ? '—' : changeText(changeValue(changes, ['totalSales', 'revenue']))}</span>
                  <span className="text-neutral-500 font-normal">{periodComparisonLabel}</span>
                </div>
              </div>
            </div>

            {/* 4. Products Sold */}
            <div className="xl:col-span-1 rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 flex flex-col justify-between hover:border-white/30 transition-all lift-sm animate-rise">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-400">Products Sold</span>
                <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-white">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-4">
                {loading ? (
                  <Skeleton className="h-8 w-20" />
                ) : (
                  <p className="text-2xl font-black text-white tracking-tight tabular-nums">
                    <CountUp value={unitsSold} />
                  </p>
                )}
                <div className="flex items-center gap-1 text-[11px] font-semibold text-white mt-1">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{loading ? '—' : changeText(changeValue(changes, ['units', 'productsSold']))}</span>
                  <span className="text-neutral-500 font-normal">{periodComparisonLabel}</span>
                </div>
              </div>
            </div>

            {/* 5. Nature's Goodness Promo Banner (Image 5 right side) */}
            <div className="sm:col-span-2 lg:col-span-4 xl:col-span-2 rounded-2xl bg-gradient-to-r from-[#0b0b0b] to-[#0c0c0c] border border-white/20 p-4 sm:p-5 flex items-center justify-between overflow-hidden relative shadow-lg">
              <div className="space-y-2 z-10 max-w-[68%] sm:max-w-[65%]">
                <div className="flex items-center gap-1 text-[10px] font-bold text-white tracking-wider">
                  <Leaf className="w-3 h-3 shrink-0" />
                  <span>BRIELLE JUICI PRESS</span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                  Nature&apos;s Goodness <br /> in Every Sip
                </h3>
                <p className="text-[11px] text-neutral-300">Fresh. Natural. Healthy.</p>
                <Link
                  href="/admin/products"
                  className="cta-base cta-touch inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full shine bg-white hover:bg-neutral-300 text-black text-xs font-bold transition-all shadow-[0_0_15px_rgba(255,255,255,0.3)] hover:shadow-[0_0_24px_rgba(255,255,255,0.5)]"
                >
                  <span>View Products</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Bottles Thumbnail Preview */}
              <div className="relative w-20 h-20 sm:w-28 sm:h-28 flex-shrink-0">
                <Image
                  src="/images/hero-bottles.png"
                  alt="Juice Bottles"
                  fill
                  sizes="112px"
                  className="object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)]"
                />
              </div>
            </div>
          </div>

          {/* Real Database Summary Strip: Orders Breakdown, Stock Alerts, Publishing & Approvals */}
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-6 gap-3.5 sm:gap-4">
            <Link
              href="/admin/orders"
              className="rounded-2xl bg-[#0b0b0b] border border-white/8 hover:border-white/25 p-3.5 space-y-1 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span>Pending Orders</span>
                <Clock className="w-3.5 h-3.5 text-neutral-300" />
              </div>
              <p className="text-xl font-black text-white tabular-nums">
                {loading ? '—' : formatNumber(pendingOrdersCount)}
              </p>
              <p className="text-[10px] text-neutral-500">Awaiting fulfilment</p>
            </Link>

            <Link
              href="/admin/orders"
              className="rounded-2xl bg-[#0b0b0b] border border-white/8 hover:border-white/25 p-3.5 space-y-1 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span>Completed Orders</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#84cc16]" />
              </div>
              <p className="text-xl font-black text-white tabular-nums">
                {loading ? '—' : formatNumber(completedOrdersCount)}
              </p>
              <p className="text-[10px] text-neutral-500">Delivered in {presetLabel.toLowerCase()}</p>
            </Link>

            <Link
              href="/admin/products"
              className="rounded-2xl bg-[#0b0b0b] border border-white/8 hover:border-white/25 p-3.5 space-y-1 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span>Product Count</span>
                <Package className="w-3.5 h-3.5 text-neutral-300" />
              </div>
              <p className="text-xl font-black text-white tabular-nums">
                {inventoryLoading ? '—' : productCount != null ? formatNumber(productCount) : '—'}
              </p>
              <p className="text-[10px] text-neutral-500">Active SKUs in database</p>
            </Link>

            <Link
              href="/admin/inventory"
              className="rounded-2xl bg-[#0b0b0b] border border-white/8 hover:border-white/25 p-3.5 space-y-1 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span>Low-Stock Products</span>
                <AlertTriangle
                  className={`w-3.5 h-3.5 ${lowStockCount > 0 ? 'text-amber-300' : 'text-neutral-400'}`}
                />
              </div>
              <p className="text-xl font-black text-white tabular-nums">
                {inventoryLoading ? '—' : formatNumber(lowStockCount)}
              </p>
              <p className="text-[10px] text-neutral-500 truncate">
                {inventoryLoading
                  ? 'Checking stock...'
                  : lowStockItems.length > 0
                    ? lowStockItems
                        .slice(0, 2)
                        .map((i) => i.name)
                        .join(', ')
                    : 'All blends above threshold'}
              </p>
            </Link>

            <Link
              href="/admin/experience/ads"
              className="rounded-2xl bg-[#0b0b0b] border border-white/8 hover:border-white/25 p-3.5 space-y-1 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span>Active Campaigns</span>
                <Megaphone className="w-3.5 h-3.5 text-[#a3e635]" />
              </div>
              <p className="text-xl font-black text-white tabular-nums">
                {experienceLoading ? '—' : formatNumber(activeCampaignsTotal)}
              </p>
              <p className="text-[10px] text-neutral-500">
                {experienceSchemaReady === false
                  ? 'Experience schema pending'
                  : `${activeExperienceCampaigns.length} web · ${activePromoCampaigns.length} promo`}
              </p>
            </Link>

            <Link
              href="/admin/experience/pages"
              className="rounded-2xl bg-[#0b0b0b] border border-white/8 hover:border-white/25 p-3.5 space-y-1 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span>Pending Approvals</span>
                <Globe className="w-3.5 h-3.5 text-sky-300" />
              </div>
              <p className="text-xl font-black text-white tabular-nums">
                {experienceLoading ? '—' : formatNumber(pendingApprovalQueue.length)}
              </p>
              <p className="text-[10px] text-neutral-500 truncate">
                {experienceSchemaReady === false
                  ? 'CMS tables pending'
                  : `${publishedPages.length} live page(s)`}
              </p>
            </Link>
          </div>

          {/* Middle Row: Revenue Overview (Area Chart) + Top Products + Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Revenue Overview (6 cols) */}
            <div data-tour="admin-revenue-chart" className="lg:col-span-5 rounded-2xl bg-[#0b0b0b] border border-white/8 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-white" />
                  <h3 className="text-sm font-bold text-white">Revenue Overview</h3>
                </div>
                <select
                  value={preset}
                  onChange={(event) => setPreset(event.target.value)}
                  aria-label="Revenue timeframe"
                  className="bg-white/5 border border-white/10 rounded-lg text-xs text-neutral-300 px-2.5 py-1 focus:outline-none"
                >
                  <option value="today">Today</option>
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 90 days</option>
                </select>
              </div>
              {errorLine}

              <div className="flex items-center gap-6 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-white" />
                  <span className="text-neutral-400">Revenue</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-neutral-500" />
                  <span className="text-neutral-400">Orders</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 lg:grid-cols-1 xl:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-8 lg:col-span-1 xl:col-span-8 h-48 w-full">
                  {loading ? (
                    <Skeleton className="h-full w-full rounded-xl" />
                  ) : revenueSeries.length === 0 ? (
                    <AdminChartEmpty
                      title="No sales curve for this preset"
                      subtitle="Try another range to inspect order revenue over time."
                      className="h-full"
                    />
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={revenueSeries} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
                        <defs>
                          <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ffffff" stopOpacity={0.38} />
                            <stop offset="95%" stopColor="#ffffff" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="#ffffff" strokeOpacity={0.05} vertical={false} />
                        <XAxis dataKey="date" stroke="#737373" fontSize={10} tickLine={false} axisLine={false} />
                        <YAxis
                          stroke="#737373"
                          fontSize={10}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(value: number) => `₵${value}`}
                        />
                        <Tooltip
                          content={
                            <AdminChartTooltip
                              formatValue={(val, name) =>
                                name.toLowerCase().includes('order') ? formatNumber(val) : formatCurrency(val)
                              }
                            />
                          }
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          name="Revenue"
                          stroke="#ffffff"
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill="url(#revenueGrad)"
                          isAnimationActive
                          animationDuration={550}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>

                <div className="sm:col-span-4 lg:col-span-1 xl:col-span-4 grid grid-cols-2 sm:grid-cols-1 lg:grid-cols-2 xl:grid-cols-1 gap-4 pt-3 sm:pt-0 sm:pl-3 lg:pt-3 lg:pl-0 xl:pt-0 xl:pl-3 border-t sm:border-t-0 sm:border-l lg:border-t lg:border-l-0 xl:border-t-0 xl:border-l border-white/8">
                  <div className="min-w-0">
                    <p className="text-[11px] text-neutral-400">Total Revenue</p>
                    <p className="text-base sm:text-lg font-black text-white break-words">{loading ? '—' : formatCurrency(totalSales)}</p>
                    <p className="text-[10px] font-semibold text-white flex items-center gap-0.5">
                      <ArrowUpRight className="w-3 h-3" />
                      <span>{loading ? '—' : changeText(changeValue(changes, ['totalSales', 'revenue']))} {periodComparisonLabel}</span>
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] text-neutral-400">Total Orders</p>
                    <p className="text-lg font-black text-white">{loading ? '—' : formatNumber(ordersCount)}</p>
                    <p className="text-[10px] font-semibold text-white flex items-center gap-0.5">
                      <ArrowUpRight className="w-3 h-3" />
                      <span>{loading ? '—' : changeText(changeValue(changes, ['orders']))} {periodComparisonLabel}</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Top Products (4 cols) */}
            <div className="lg:col-span-4 rounded-2xl bg-[#0b0b0b] border border-white/8 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Crown className="w-4 h-4 text-white" />
                  <h3 className="text-sm font-bold text-white">Top Products</h3>
                </div>
                <span className="text-[11px] text-neutral-500 uppercase tracking-wider">Ranked</span>
              </div>
              {errorLine}
              {loadingLine}

              <div className="divide-y divide-white/5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500 pb-2">
                  <span>Product</span>
                  <div className="flex gap-4 sm:gap-6 shrink-0">
                    <span>Units</span>
                    <span className="min-w-[68px] text-right">Revenue</span>
                  </div>
                </div>

                {topProducts.map((product, idx) => (
                  <div key={product.id ?? idx} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg overflow-hidden bg-white/5 relative flex-shrink-0">
                        {product.imageUrl ? (
                          <Image src={product.imageUrl} alt={product.name ?? ''} fill sizes="28px" className="object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-neutral-400">
                            •
                          </div>
                        )}
                      </div>
                      <span className="font-semibold text-white truncate">{product.name ?? '—'}</span>
                    </div>

                    <div className="flex shrink-0 items-center gap-4 sm:gap-6">
                      <span className="text-neutral-400 text-right">{formatNumber(toNumber(product.units))}</span>
                      <span className="font-bold text-white min-w-[68px] text-right">
                        {formatCurrency(toNumber(product.revenue))}
                      </span>
                    </div>
                  </div>
                ))}
                {!loading && topProducts.length === 0 && <p className="py-2 text-[11px] text-neutral-500">No products found</p>}
              </div>
            </div>

            {/* Recent Activity (3 cols) */}
            <div className="lg:col-span-3 rounded-2xl bg-[#0b0b0b] border border-white/8 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-white" />
                  <h3 className="text-sm font-bold text-white">Recent Activity</h3>
                </div>
              </div>
              {errorLine}
              {loadingLine}

              <div className="space-y-3">
                {activityItems.map((act, i) => (
                  <Link
                    key={act.id ?? i}
                    href={activityHref(act.type)}
                    className="flex items-start gap-2.5 group cursor-pointer"
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-xs mt-0.5 ${
                        act.color === 'green'
                          ? 'bg-white/15 text-white'
                          : act.color === 'blue'
                          ? 'bg-white/15 text-white'
                          : act.color === 'red'
                          ? 'bg-white/15 text-white'
                          : act.color === 'yellow'
                          ? 'bg-white/15 text-white'
                          : 'bg-white/10 text-neutral-300'
                      }`}
                    >
                      {act.type === 'order' && <ShoppingCart className="w-3.5 h-3.5" />}
                      {act.type === 'customer' && <Users className="w-3.5 h-3.5" />}
                      {act.type === 'payment' && <DollarSign className="w-3.5 h-3.5" />}
                      {act.type === 'alert' && <AlertCircle className="w-3.5 h-3.5" />}
                      {act.type === 'review' && <Star className="w-3.5 h-3.5" />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-white group-hover:text-white transition-colors truncate">
                        {act.title}
                      </p>
                      <p className="text-[10px] text-neutral-400 truncate">{act.detail}</p>
                    </div>

                    <div className="flex items-center gap-1 text-[10px] text-neutral-500 flex-shrink-0">
                      <span>{act.time}</span>
                      <ChevronRight className="w-3 h-3 text-neutral-600 group-hover:text-neutral-400" />
                    </div>
                  </Link>
                ))}
                {!loading && activityItems.length === 0 && <p className="text-[11px] text-neutral-500">No activity yet</p>}
              </div>
            </div>
          </div>

          {/* Bottom Row: 5 Cards Grid (Orders Management, Products Inventory, Analytics, Customer Insights, Settings) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 1. Orders Management Mini-Table (4 cols) */}
            <div className="lg:col-span-4 rounded-2xl bg-[#0b0b0b] border border-white/8 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-white" />
                  <h3 className="text-sm font-bold text-white">Orders Management</h3>
                </div>
                <Link
                  href="/admin/orders"
                  className="text-xs text-white hover:text-white font-semibold flex items-center gap-1"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {/* Status Mini Tabs */}
              <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg text-[10px] overflow-x-auto scrollbar-hide">
                {orderTabs.map((tab) => (
                  <button
                    key={tab.name}
                    onClick={() => setActiveOrderTab(tab.name)}
                    className={`px-2 py-1 rounded font-medium whitespace-nowrap transition-colors ${
                      activeOrderTab === tab.name
                        ? 'bg-white text-black font-bold'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {tab.name} {loading ? 0 : tab.count}
                  </button>
                ))}
              </div>
              {errorLine}

              {/* 5 Rows */}
              <div className="space-y-2.5">
                {loadingLine}
                {orderRows.map((order) => (
                  <Link
                    key={order.id}
                    href="/admin/orders"
                    className="flex items-center justify-between text-xs py-1.5 border-b border-white/5 last:border-0 hover:bg-white/[0.02]"
                  >
                    <div>
                      <p className="font-bold text-white">{order.id}</p>
                      <p className="text-[10px] text-neutral-400">{order.name} · {order.items ?? '—'} items</p>
                    </div>
                    <div className="text-right space-y-0.5">
                      <p className="font-bold text-white">{order.total === null ? '—' : formatCurrency(order.total)}</p>
                      <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-semibold ${order.color}`}>
                        {order.status}
                      </span>
                    </div>
                  </Link>
                ))}
                {!loading && orderRows.length === 0 && <p className="text-[11px] text-neutral-500">No recent orders</p>}
              </div>
            </div>

            {/* 2. Products Inventory Mini-Table (4 cols) */}
            <div className="lg:col-span-4 rounded-2xl bg-[#0b0b0b] border border-white/8 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-white" />
                  <h3 className="text-sm font-bold text-white">Products Inventory</h3>
                </div>
                <Link
                  href="/admin/products"
                  className="cta-base cta-touch inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-black text-xs font-bold hover:bg-neutral-300 shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Product</span>
                </Link>
              </div>
              {errorLine}
              {loadingLine}

              <div className="space-y-2.5">
                {inventoryRows.map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-xs py-1.5 border-b border-white/5 last:border-0">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg overflow-hidden bg-white/5 relative flex-shrink-0">
                        {item.image ? (
                          <Image src={item.image} alt={item.name} fill sizes="28px" className="object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-neutral-400">
                            •
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-white truncate max-w-[120px]">{item.name}</p>
                        <p className="text-[10px] text-neutral-400">{loading ? '—' : item.stock} in stock</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                          item.status === 'In Stock'
                            ? 'bg-white/15 text-white'
                            : 'bg-white/15 text-white'
                        }`}
                      >
                        {loading ? '—' : item.status}
                      </span>
                      <Link
                        href="/admin/products"
                        aria-label={`Manage ${item.name}`}
                        className="text-neutral-500 hover:text-white"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
                {!loading && inventoryRows.length === 0 && <p className="text-[11px] text-neutral-500">No inventory found</p>}
              </div>
            </div>

            {/* 3. Analytics & Reports Mini Chart (4 cols) */}
            <div className="lg:col-span-4 rounded-2xl bg-[#0b0b0b] border border-white/8 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-white" />
                  <h3 className="text-sm font-bold text-white">Analytics & Reports</h3>
                </div>
                <span className="text-[10px] text-neutral-400 bg-white/5 px-2 py-0.5 rounded">
                  {presetLabel}
                </span>
              </div>
              {errorLine}

              {/* Tabs */}
              <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide border-b border-white/5 pb-2 text-[10px]">
                {['Sales', 'Customers', 'Products', 'Locations'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveAnalyticsTab(tab)}
                    className={`cta-touch shrink-0 px-2.5 py-1 rounded-md font-medium transition-colors ${
                      activeAnalyticsTab === tab
                        ? 'bg-white text-black font-bold'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {/* Bar Chart */}
              <div className="h-32 w-full">
                {loading ? (
                  <Skeleton className="h-full w-full rounded-xl" />
                ) : analyticsBarData.length === 0 ? (
                  <AdminChartEmpty
                    title="No points in this breakdown"
                    subtitle="Adjust preset or tab."
                    className="h-full py-3"
                  />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analyticsBarData}>
                      <XAxis dataKey="label" hide />
                      <Tooltip
                        cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                        content={
                          <AdminChartTooltip
                            formatValue={(val) =>
                              activeAnalyticsTab === 'Sales' ? formatCurrency(val) : formatNumber(val)
                            }
                          />
                        }
                      />
                      <Bar
                        dataKey="value"
                        name={activeAnalyticsTab}
                        fill="#ffffff"
                        radius={[4, 4, 0, 0]}
                        isAnimationActive
                        animationDuration={500}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2 pt-2 border-t border-white/5 text-center">
                <div>
                  <p className="text-[9px] text-neutral-400 uppercase">Total Sales</p>
                  <p className="text-xs font-black text-white">{loading ? '—' : formatCurrency(totalSales)}</p>
                  <p className="text-[9px] text-white">{loading ? '—' : changeText(changeValue(changes, ['totalSales', 'revenue']))}</p>
                </div>
                <div>
                  <p className="text-[9px] text-neutral-400 uppercase">Total Orders</p>
                  <p className="text-xs font-black text-white">{loading ? '—' : formatNumber(ordersCount)}</p>
                  <p className="text-[9px] text-white">{loading ? '—' : changeText(changeValue(changes, ['orders']))}</p>
                </div>
                <div>
                  <p className="text-[9px] text-neutral-400 uppercase">Conversion</p>
                  <p className="text-xs font-black text-white">{loading ? '—' : `${Math.round(conversionRate)}%`}</p>
                  <p className="text-[9px] text-white">{loading ? '—' : changeText(changeValue(changes, ['conversion', 'paymentCollectionRate']))}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Settings & Customer Insights Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Customer Insights Donut Chart (5 cols) */}
            <div className="lg:col-span-5 rounded-2xl bg-[#0b0b0b] border border-white/8 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-white" />
                <h3 className="text-sm font-bold text-white">Customer Insights</h3>
              </div>
              {errorLine}

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4 items-center">
                <div className="h-36 relative flex items-center justify-center">
                  {loading ? (
                    <Skeleton className="h-24 w-24 rounded-full" />
                  ) : (
                    <>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Tooltip content={<AdminChartTooltip formatValue={(val) => `${val}%`} />} />
                          <Pie
                            data={customerPieData}
                            innerRadius={40}
                            outerRadius={55}
                            paddingAngle={4}
                            dataKey="value"
                            stroke="none"
                            isAnimationActive
                            animationDuration={500}
                          >
                            {customerPieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-xs font-bold text-white tabular-nums">{formatNumber(totalCustomers)}</span>
                        <span className="text-[9px] text-neutral-400">Customers</span>
                      </div>
                    </>
                  )}
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-white" />
                      <span className="text-neutral-300">Returning</span>
                    </div>
                    <span className="font-bold text-white">{loading ? '—' : `${returningPct}%`}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-white" />
                      <span className="text-neutral-300">New</span>
                    </div>
                    <span className="font-bold text-white">{loading ? '—' : `${newPct}%`}</span>
                  </div>

                  <div className="pt-2 border-t border-white/5 space-y-1">
                    <p className="text-[10px] text-neutral-400 font-semibold uppercase">Top Locations</p>
                    {locationRows.map((row, index) => (
                      <div key={index} className="flex justify-between text-[11px] text-neutral-300">
                        <span>{row.location}</span>
                        <span className="font-bold">{row.share}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Settings Panel (7 cols) - Exact replica from Image 5 */}
            <div className="lg:col-span-7 rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-white" />
                  <h3 className="text-sm font-bold text-white">Settings &amp; Integrations</h3>
                </div>
                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                  {['General', 'Payment', 'Delivery', 'Notification'].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveSettingsTab(tab)}
                      className={`cta-touch px-2.5 py-1 rounded transition-colors ${
                        activeSettingsTab === tab
                          ? 'bg-white/10 text-white font-bold'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* Payment Gateway Box */}
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">
                      {activeSettingsTab === 'Notification'
                        ? 'Dispatch Alerts'
                        : activeSettingsTab === 'General'
                        ? 'Payment Gateway'
                        : `${activeSettingsTab} Gateway`}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-white/20 text-white font-bold">
                      {channels?.configured || channels?.mobileMoney
                        ? `Connected (${channels.mode === 'production' || channels.mode === 'live' ? 'Production' : 'Sandbox'})`
                        : 'Setup Required'}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-400">
                    {activeSettingsTab === 'Notification'
                      ? 'WhatsApp & email order updates require provider configuration.'
                      : 'MTN Mobile Money Collections & Cash on Delivery'}
                  </p>
                  <Link
                    href="/admin/settings"
                    className="inline-block px-3 py-1 rounded bg-white/10 text-white text-[11px] font-semibold hover:bg-white/20"
                  >
                    Manage API Keys
                  </Link>
                </div>

                {/* Delivery Settings Box */}
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/5 space-y-2">
                  <span className="font-semibold text-white">Delivery Rates</span>
                  <div className="space-y-1.5 text-[11px] text-neutral-300">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-neutral-400">Standard Delivery Fee (GH₵):</span>
                      <input
                        type="number"
                        min={0}
                        value={deliveryFeeInput}
                        onChange={(e) => setDeliveryFeeDraft(e.target.value)}
                        aria-label="Standard Delivery Fee"
                        className="w-20 rounded bg-white/5 border border-white/10 px-2 py-0.5 text-right font-bold text-white"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-neutral-400">Free Threshold (GH₵):</span>
                      <input
                        type="number"
                        min={0}
                        value={thresholdInput}
                        onChange={(e) => setThresholdDraft(e.target.value)}
                        aria-label="Free Delivery Threshold"
                        className="w-20 rounded bg-white/5 border border-white/10 px-2 py-0.5 text-right font-bold text-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-2 border-t border-white/5 gap-3">
                <span className="min-w-0 text-[11px] text-neutral-400 break-words">
                  {settingsMessage ? (
                    <span className="text-white font-medium">{settingsMessage}</span>
                  ) : (
                    <>
                      Business: <strong className="text-white">BRIELLE JUICI PRESS</strong> · Synced via Store Settings
                    </>
                  )}
                </span>
                <button
                  type="button"
                  disabled={savingSettings}
                  aria-busy={savingSettings || undefined}
                  onClick={() => void handleSaveQuickSettings()}
                  className="cta-base cta-touch shrink-0 px-4 py-1.5 rounded-lg bg-white hover:bg-neutral-200 text-black text-xs font-bold shadow-[0_0_12px_rgba(255,255,255,0.3)]"
                >
                  {savingSettings ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>

          {/* Operational & Website Publishing Summary Row (Live DB State Only) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Fulfilment Status + Recent Financial Transactions (6 cols) */}
            <div className="lg:col-span-6 rounded-2xl bg-[#0b0b0b] border border-white/8 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-white" />
                  <h3 className="text-sm font-bold text-white">Fulfilment &amp; Recent Transactions</h3>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <Link href="/admin/fulfil" className="text-neutral-300 hover:text-white font-semibold">
                    Fulfilment
                  </Link>
                  <Link href="/admin/ledger" className="text-white hover:underline font-semibold flex items-center gap-1">
                    <span>Ledger</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {[
                  { label: 'Pending Dispatch', val: fulfilmentPending },
                  { label: 'In Transit', val: fulfilmentInTransit },
                  { label: 'Delivered', val: fulfilmentDelivered },
                  { label: 'Failed / Issue', val: fulfilmentFailed },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-white/8 bg-white/[0.02] p-2.5"
                  >
                    <p className="text-[10px] text-neutral-400">{stat.label}</p>
                    <p className="mt-0.5 text-sm font-extrabold text-white tabular-nums">
                      {deliveryLoading ? '—' : formatNumber(stat.val)}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-neutral-400">
                Fulfilment volume ({presetLabel.toLowerCase()}):{' '}
                <strong className="text-white">{deliveryLoading ? '—' : formatNumber(fulfilmentTotal)}</strong>{' '}
                deliveries · Success rate:{' '}
                <strong className="text-white">
                  {deliveryLoading ? '—' : `${Math.round(toNumber(deliveryKpis.successRate))}%`}
                </strong>
              </p>

              <div className="border-t border-white/8 pt-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 font-semibold text-neutral-300">
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Recent Transactions</span>
                  </span>
                  <Link href="/admin/payments" className="text-neutral-400 hover:text-white">
                    Payments &amp; MoMo →
                  </Link>
                </div>
                {ledgerLoading ? (
                  <p className="text-[11px] text-neutral-500">Loading recent ledger entries...</p>
                ) : recentTransactions.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/10 px-3 py-3 text-[11px] text-neutral-400">
                    No financial transactions recorded in the selected window.
                  </p>
                ) : (
                  <div className="divide-y divide-white/5">
                    {recentTransactions.map((tx) => (
                      <Link
                        key={tx.id}
                        href="/admin/ledger"
                        className="flex items-center justify-between gap-2 py-2 text-xs hover:bg-white/[0.02]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white">{tx.description || tx.category}</p>
                          <p className="text-[10px] text-neutral-400">
                            {tx.type.toUpperCase()} · {tx.source} · {formatDate(tx.occurredAt)}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono font-bold text-white tabular-nums">
                          {formatCurrency(toNumber(tx.amount))}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Website Publishing Status, Active Campaigns & Content Approvals (6 cols) */}
            <div className="lg:col-span-6 rounded-2xl bg-[#0b0b0b] border border-white/8 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#a3e635]" />
                  <h3 className="text-sm font-bold text-white">Website Publishing &amp; Campaign Status</h3>
                </div>
                <Link
                  href="/admin/experience"
                  className="text-xs text-[#d9f99d] hover:underline font-semibold flex items-center gap-1"
                >
                  <span>Control Hub</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {experienceSchemaReady === false && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100">
                  Experience Management tables (`0028`–`0036`) are unavailable or not yet migrated on this database. Website publishing studio controls require schema provisioning before publishing live updates.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3 space-y-0.5">
                  <p className="text-[10px] text-neutral-400">Website Publishing</p>
                  <p className="font-bold text-white">
                    {experienceLoading
                      ? '—'
                      : experienceSchemaReady === false
                        ? 'Schema Unavailable'
                        : `${publishedPages.length} / ${(experienceOverview?.pages ?? []).length} Live`}
                  </p>
                  <p className="text-[10px] text-neutral-500 truncate">
                    Theme: {activeTheme?.name ?? 'Default / None active'}
                  </p>
                </div>

                <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3 space-y-0.5">
                  <p className="text-[10px] text-neutral-400">Active Campaigns</p>
                  <p className="font-bold text-white">
                    {experienceLoading ? '—' : `${activeCampaignsTotal} Active`}
                  </p>
                  <p className="text-[10px] text-neutral-500 truncate">
                    {activePromoCampaigns.map((c) => c.code).join(', ') || 'No active promo codes'}
                  </p>
                </div>

                <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3 space-y-0.5">
                  <p className="text-[10px] text-neutral-400">Published Guides &amp; Alerts</p>
                  <p className="font-bold text-white">
                    {seoReadiness?.publishedArticlesCount != null
                      ? `${formatNumber(seoReadiness.publishedArticlesCount)} Articles`
                      : '—'}
                  </p>
                  <p className="text-[10px] text-neutral-500">
                    {experienceOverview?.automation?.unresolvedAlertsCount ?? 0} automation alert(s)
                  </p>
                </div>
              </div>

              <div className="border-t border-white/8 pt-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-neutral-300">
                    Pending Content Approvals ({pendingApprovalQueue.length})
                  </span>
                  <Link href="/admin/experience/calendar" className="text-neutral-400 hover:text-white">
                    Publishing Calendar →
                  </Link>
                </div>
                {experienceLoading ? (
                  <p className="text-[11px] text-neutral-500">Checking approval queue...</p>
                ) : pendingApprovalQueue.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/10 px-3 py-3 text-[11px] text-neutral-400">
                    No content, themes, or campaigns are currently awaiting approval.
                  </p>
                ) : (
                  <div className="divide-y divide-white/5">
                    {pendingApprovalQueue.slice(0, 4).map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        className="flex items-center justify-between gap-2 py-2 text-xs hover:bg-white/[0.02]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white">{item.title}</p>
                          <p className="text-[10px] text-neutral-400">{item.kind}</p>
                        </div>
                        <span className="shrink-0 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] uppercase text-neutral-200">
                          {item.stage}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}

                {lowStockItems.length > 0 && (
                  <div className="pt-2 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-amber-200 font-medium">
                      Low Stock Alert: {lowStockItems.slice(0, 3).map((i) => `${i.name} (${i.stock})`).join(', ')}
                    </span>
                    <Link href="/admin/inventory" className="text-white underline font-semibold">
                      Restock →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
        <AdminReauthDialog {...reauthDialogProps} />
    </AdminPageShell>
  );
}
