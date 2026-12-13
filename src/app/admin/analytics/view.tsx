'use client';

import * as React from 'react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import {
  BarChart2, ArrowUpRight, Download } from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { useAnalyticsData } from '@/hooks/use-analytics-data';
import { formatCurrency, formatNumber } from '@/lib/utils';

type RevenueResponse = {
  series?: Array<{ date?: string; gross?: number; net?: number; revenue?: number; discount?: number; refund?: number; orders?: number }>;
  breakdown?: Array<{ key?: string; label?: string; revenue?: number; gross?: number; orders?: number; units?: number }>;
  totals?: { gross?: number; net?: number; revenue?: number; orders?: number; units?: number };
  comparison?: Record<string, number | string | null | undefined>;
};

type ProductsResponse = {
  items?: Array<{ id?: string; name?: string; units?: number; revenue?: number; orders?: number }>;
  totals?: { units?: number; orders?: number; revenue?: number };
};

type OverviewResponse = {
  kpis?: {
    totalSales?: number;
    orders?: number;
    averageOrderValue?: number;
    paymentCollectionRate?: number;
    grossMargin?: number;
  };
  changes?: Record<string, number | string | null | undefined>;
};

type CustomersResponse = {
  kpis?: { total?: number; averageLifetimeValue?: number; repeatRate?: number };
};

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function readValue(source: Record<string, number | string | null | undefined> | undefined, keys: string[]): number | null {
  if (!source) return null;
  for (const key of keys) {
    const raw = source[key];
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

export default function AdminAnalyticsPage() {
  const [timeRange, setTimeRange] = React.useState('7d');
  const [searchQuery, setSearchQuery] = React.useState('');

  const { data: revenue, error: revenueError, loading: revenueLoading } = useAnalyticsData<RevenueResponse>(
    `/api/admin/analytics/revenue?preset=${encodeURIComponent(timeRange)}&granularity=day&groupBy=category`,
    [timeRange]
  );
  const { data: products, error: productsError, loading: productsLoading } = useAnalyticsData<ProductsResponse>(
    `/api/admin/analytics/products?preset=${encodeURIComponent(timeRange)}`,
    [timeRange]
  );
  const { data: overview, error: overviewError, loading: overviewLoading } = useAnalyticsData<OverviewResponse>(
    `/api/admin/analytics/overview?preset=${encodeURIComponent(timeRange)}`,
    [timeRange]
  );
  const { data: customers, error: customersError, loading: customersLoading } = useAnalyticsData<CustomersResponse>(
    `/api/admin/analytics/customers?preset=${encodeURIComponent(timeRange)}`,
    [timeRange]
  );

  const loading = revenueLoading || productsLoading || overviewLoading || customersLoading;
  const error = revenueError ?? productsError ?? overviewError ?? customersError;

  const grossSales = toNumber(revenue?.totals?.gross ?? revenue?.totals?.revenue ?? overview?.kpis?.totalSales);
  const prevGross = readValue(revenue?.comparison, ['gross']);
  const overviewSalesChange = readValue(overview?.changes, ['totalSales', 'revenue']);
  const grossChange =
    overviewSalesChange !== null
      ? overviewSalesChange
      : prevGross !== null && prevGross > 0
      ? ((grossSales - prevGross) / prevGross) * 100
      : null;
  const paymentSuccessRate =
    overview?.kpis?.paymentCollectionRate != null ? Math.round(toNumber(overview.kpis.paymentCollectionRate)) : null;
  const conversionChange = readValue(overview?.changes, ['paymentCollectionRate', 'orders']);

  const productItems = products?.items ?? [];
  const filteredVelocitySource = searchQuery.trim()
    ? productItems.filter((item) => (item.name ?? '').toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : productItems;
  const unitsDelivered = toNumber(products?.totals?.units ?? productItems.reduce((sum, item) => sum + toNumber(item?.units), 0));
  const orderCount = toNumber(revenue?.totals?.orders ?? overview?.kpis?.orders);
  const averageBottles = orderCount > 0 ? (unitsDelivered / orderCount).toFixed(1) : '—';

  const lifetimeValue = toNumber(customers?.kpis?.averageLifetimeValue);
  const rawRepeatRate = toNumber(customers?.kpis?.repeatRate);
  const retention = Math.min(100, Math.max(0, Math.round(rawRepeatRate)));

  const areaData = (revenue?.series ?? []).map((point) => ({
    date: point.date ?? '',
    revenue: toNumber(point.gross ?? point.revenue),
    orders: toNumber(point.orders),
  }));

  const categoryColors = ['#ffffff', '#d4d4d4', '#a3a3a3', '#737373', '#525252'];
  const breakdown = revenue?.breakdown ?? [];
  const breakdownTotal = breakdown.reduce((sum, item) => sum + toNumber(item?.revenue ?? item?.gross), 0);
  const categoryBreakdown = breakdown.map((item, index) => ({
    name: item.label ?? item.key ?? 'Category',
    value: breakdownTotal > 0 ? Math.round((toNumber(item.revenue ?? item.gross) / breakdownTotal) * 100) : 0,
    color: categoryColors[index % categoryColors.length],
  }));

  const velocityItems = filteredVelocitySource.slice(0, 4);
  const velocityMax = Math.max(1, ...filteredVelocitySource.map((item) => toNumber(item?.units)));

  const errorLine = error ? <p className="text-[10px] text-neutral-400">{error}</p> : null;

  return (
    <AdminPageShell placeholder="Search metrics, reports, and segments..." onSearch={setSearchQuery}>
        <main className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                <BarChart2 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Analytics & Business Intelligence</h1>
                <p className="text-xs text-neutral-400">
                  Sales velocities, customer cohorts, and cold-pressed flavor preferences.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex bg-white/5 border border-white/10 p-1 rounded-xl text-xs">
                {['7d', '30d', '90d', 'all'].map((range) => (
                  <button
                    key={range}
                    onClick={() => setTimeRange(range)}
                    className={`px-3 py-1 rounded-lg font-semibold uppercase ${
                      timeRange === range ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {range === 'all' ? 'All' : range}
                  </button>
                ))}
              </div>
              <button onClick={() => window.print()} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-neutral-300 hover:text-white">
                <Download className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Gross Sales</span>
              <p className="text-2xl font-black text-white">{loading ? '—' : formatCurrency(grossSales)}</p>
              <p className="text-[10px] text-white font-semibold flex items-center gap-0.5">
                <ArrowUpRight className="w-3 h-3" />
                <span>{loading ? '—' : changeText(grossChange)} vs. prior period</span>
              </p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Payment Collection Rate</span>
              <p className="text-2xl font-black text-white">
                {loading || paymentSuccessRate === null ? '—' : `${paymentSuccessRate}%`}
              </p>
              <p className="text-[10px] text-white font-semibold flex items-center gap-0.5">
                <ArrowUpRight className="w-3 h-3" />
                <span>{loading ? '—' : `${changeText(conversionChange)} change`}</span>
              </p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Bottles Delivered</span>
              <p className="text-2xl font-black text-white">{loading ? '—' : formatNumber(unitsDelivered)}</p>
              <p className="text-[10px] text-neutral-400">Avg {averageBottles} bottles per cart</p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Customer Lifetime Value</span>
              <p className="text-2xl font-black text-white">{loading ? '—' : formatCurrency(lifetimeValue)}</p>
              <p className="text-[10px] text-neutral-400">Cohort retention {customersLoading ? '—' : `${retention}%`}</p>
            </div>
          </div>
          {errorLine}

          {/* Revenue Velocity Chart */}
          <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-base">Revenue & Order Volume Trend</h3>
                <p className="text-xs text-neutral-400">Daily breakdown of cold-pressed juice revenue</p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-white" />
                  <span className="text-neutral-300">Revenue (GH₵)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-neutral-500" />
                  <span className="text-neutral-300">Orders</span>
                </div>
              </div>
            </div>
            {revenueError && <p className="text-[10px] text-neutral-400">{revenueError}</p>}

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={areaData}>
                  <defs>
                    <linearGradient id="anGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ffffff" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#ffffff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#6b7280" fontSize={11} tickLine={false} />
                  <YAxis stroke="#6b7280" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#121212', borderColor: '#262626', borderRadius: '8px' }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#ffffff" strokeWidth={2.5} fill="url(#anGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Two-Column Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sales by Category */}
            <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-6 space-y-4">
              <h3 className="font-bold text-white text-base">Flavor Category Share</h3>
              {revenueError && <p className="text-[10px] text-neutral-400">{revenueError}</p>}
              <div className="grid grid-cols-2 gap-4 items-center">
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Tooltip
                        contentStyle={{ backgroundColor: '#121212', borderColor: '#262626', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                        formatter={(value: unknown) => [`${value}%`, 'Share']}
                      />
                      <Pie data={categoryBreakdown} innerRadius={45} outerRadius={65} paddingAngle={4} dataKey="value">
                        {categoryBreakdown.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 text-xs">
                  {categoryBreakdown.map((c) => (
                    <div key={c.name} className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                        <span className="text-neutral-300">{c.name}</span>
                      </div>
                      <span className="font-bold text-white">{c.value}%</span>
                    </div>
                  ))}
                  {!loading && categoryBreakdown.length === 0 && <p className="text-[11px] text-neutral-500">No category data</p>}
                </div>
              </div>
            </div>

            {/* Top Products Velocity */}
            <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-6 space-y-4">
              <h3 className="font-bold text-white text-base">Bestselling Juice Velocity</h3>
              {productsError && <p className="text-[10px] text-neutral-400">{productsError}</p>}
              <div className="space-y-3">
                {velocityItems.map((p, idx) => (
                  <div key={p.id ?? idx} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-white">{p.name ?? '—'}</span>
                      <span className="font-bold text-white">{formatNumber(toNumber(p.units))} bottles ({formatCurrency(toNumber(p.revenue))})</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-white"
                        style={{ width: `${(toNumber(p.units) / velocityMax) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
                {!loading && velocityItems.length === 0 && <p className="text-[11px] text-neutral-500">No product data</p>}
              </div>
            </div>
          </div>
        </main>
    </AdminPageShell>
  );
}
