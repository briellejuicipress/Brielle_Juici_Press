'use client';

import * as React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Trash2, Download } from 'lucide-react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { isReauthRequiredResponse, useAdminReauth } from '@/hooks/use-admin-reauth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn, formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AdminChartTooltip,
  AdminConfirmDialog,
  AdminErrorBanner,
} from '@/components/analytics/AdminChartPrimitives';
import { useAnalyticsData } from '@/hooks/use-analytics-data';

const FLAVORS = [
  { name: 'Golden Passion', tier: 'standard' },
  { name: 'Cool Tropics', tier: 'standard' },
  { name: 'Crimson Gold', tier: 'standard' },
  { name: 'Ginger Zing', tier: 'standard' },
  { name: 'Tropic Mist', tier: 'premium' },
  { name: 'Sweet Melon', tier: 'standard' },
] as const;

const SIZES = [250, 350, 500] as const;
const CHANNELS = ['Wholesale', 'Events', 'Direct', 'White-label'] as const;
const EXPENSE_CATEGORIES = [
  'Produce & ingredients',
  'Packaging & bottles',
  'Transport & delivery',
  'Event & vending costs',
  'Marketing',
  'Equipment & maintenance',
  'Staff & labour',
  'Other',
] as const;

const PRICING: Record<string, Record<number, number[][]>> = {
  standard: {
    250: [[1, 49, 20], [50, 199, 18], [200, 500, 16], [501, Infinity, 13]],
    350: [[1, 49, 25], [50, 199, 23], [200, 500, 21], [501, Infinity, 18]],
    500: [[1, 49, 30], [50, 199, 28], [200, 500, 26], [501, Infinity, 25]],
  },
  premium: {
    250: [[1, 49, 25], [50, Infinity, 20]],
    350: [[1, 49, 30], [50, Infinity, 25]],
    500: [[1, 49, 40], [50, Infinity, 35]],
  },
};

const RANGE_LABELS: Record<string, string> = {
  all: 'All time',
  week: 'This week',
  month: 'This month',
  quarter: 'This quarter',
  year: 'This year',
};

function buildLedgerQuery(rangeKey: string): string {
  if (rangeKey === 'all') return 'preset=all';
  if (rangeKey === 'week') return 'preset=7d';
  if (rangeKey === 'month') return 'preset=30d';
  if (rangeKey === 'quarter') return 'preset=90d';
  if (rangeKey === 'year') {
    const now = new Date();
    const from = `${now.getFullYear()}-01-01`;
    const to = now.toISOString().slice(0, 10);
    return `preset=custom&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  }
  return 'preset=30d';
}

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'sales', label: 'Sales' },
  { key: 'expenses', label: 'Expenses' },
];

const inputClass =
  'w-full border border-white/15 px-3 py-2 text-base sm:text-sm focus:outline-none focus:border-white focus:ring-1 focus:ring-white/40 bg-[#0b0b0b] text-white';

type LedgerEntry = {
  id?: string;
  type?: string;
  category?: string;
  description?: string;
  amount?: number;
  total?: number;
  reference?: string;
  occurredAt?: string;
  date?: string;
  flavor?: string;
  size?: number;
  quantity?: number;
  unitPrice?: number;
  channel?: string;
  buyer?: string;
};

type LedgerResponse = {
  kpis?: {
    sales?: number;
    expenses?: number;
    refunds?: number;
    fees?: number;
    net?: number;
    contributions?: number;
    loans?: number;
    transfers?: number;
  };
  entries?: LedgerEntry[];
  items?: LedgerEntry[];
  trends?: Array<{
    key?: string;
    label?: string;
    date?: string;
    revenue?: number;
    expenses?: number;
  }>;
  breakdowns?: {
    flavors?: Array<{ label: string; value: number }>;
    channels?: Array<{ label: string; value: number }>;
    expenseCategories?: Array<{ label: string; value: number }>;
  };
};

interface SaleEntry {
  id: string;
  date: string;
  flavor: string;
  size: number;
  quantity: number;
  unitPrice: number;
  total: number;
  channel: string;
  buyer: string;
}

interface ExpenseEntry {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
}

interface TrendPoint {
  key: string;
  revenue: number;
  expenses: number;
  label: string;
}

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getSuggestedPrice(flavorName: string, size: number, qty: number): number {
  const flavor = FLAVORS.find((f) => f.name === flavorName);
  if (!flavor) return 0;
  const tiers = PRICING[flavor.tier] && PRICING[flavor.tier][size];
  if (!tiers) return 0;
  const q = Number(qty) || 1;
  const tier = tiers.find(([min, max]) => q >= min && q <= max);
  return tier ? tier[2] : 0;
}

function formatAxis(n: number): string {
  if (n >= 1000) return `${formatNumber(n / 1000)}k`;
  return formatNumber(n);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function formatDateShort(iso: string) {
  return iso ? formatDate(iso) : '—';
}

function getRangeStart(rangeKey: string): Date | null {
  const now = new Date();
  const start = new Date(now);
  if (rangeKey === 'week') {
    const day = now.getDay();
    const diff = day === 0 ? 6 : day - 1;
    start.setDate(now.getDate() - diff);
  } else if (rangeKey === 'month') {
    start.setDate(1);
  } else if (rangeKey === 'quarter') {
    const q = Math.floor(now.getMonth() / 3);
    start.setMonth(q * 3, 1);
  } else if (rangeKey === 'year') {
    start.setMonth(0, 1);
  } else {
    return null;
  }
  start.setHours(0, 0, 0, 0);
  return start;
}

function getBucketGranularity(rangeKey: string): 'day' | 'month' {
  return rangeKey === 'week' || rangeKey === 'month' ? 'day' : 'month';
}

function bucketKey(dateStr: string, granularity: 'day' | 'month') {
  return granularity === 'day' ? dateStr : dateStr.slice(0, 7);
}

function bucketLabel(key: string, granularity: 'day' | 'month') {
  if (granularity === 'day') {
    const d = new Date(key + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  const bits = key.split('-');
  const d = new Date(Number(bits[0]), Number(bits[1]) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

function buildTrendData(sales: SaleEntry[], expenses: ExpenseEntry[], granularity: 'day' | 'month'): TrendPoint[] {
  const map: Record<string, { revenue: number; expenses: number }> = {};
  sales.forEach((s) => {
    const k = bucketKey(s.date.slice(0, 10), granularity);
    if (!map[k]) map[k] = { revenue: 0, expenses: 0 };
    map[k].revenue += toNumber(s.total);
  });
  expenses.forEach((e) => {
    const k = bucketKey(e.date.slice(0, 10), granularity);
    if (!map[k]) map[k] = { revenue: 0, expenses: 0 };
    map[k].expenses += toNumber(e.amount);
  });
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, d]) => ({ key: k, ...d, label: bucketLabel(k, granularity) }));
}

function buildBreakdown<T>(items: T[], keyFn: (item: T) => string, valueFn: (item: T) => number) {
  const map: Record<string, number> = {};
  items.forEach((item) => {
    const k = keyFn(item);
    map[k] = (map[k] || 0) + valueFn(item);
  });
  return Object.entries(map)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

function toSaleEntry(entry: LedgerEntry): SaleEntry {
  const date = String(entry.occurredAt ?? entry.date ?? '');
  return {
    id: String(entry.id ?? entry.reference ?? ''),
    date,
    flavor: String(entry.flavor ?? entry.category ?? 'Uncategorised'),
    size: toNumber(entry.size),
    quantity: toNumber(entry.quantity),
    unitPrice: toNumber(entry.unitPrice),
    total: toNumber(entry.amount ?? entry.total),
    channel: String(entry.channel ?? entry.reference ?? '—'),
    buyer: String(entry.buyer ?? entry.description ?? ''),
  };
}

function toExpenseEntry(entry: LedgerEntry): ExpenseEntry {
  return {
    id: String(entry.id ?? entry.reference ?? ''),
    date: String(entry.occurredAt ?? entry.date ?? ''),
    category: String(entry.category ?? '—'),
    description: String(entry.description ?? ''),
    amount: toNumber(entry.amount ?? entry.total),
  };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm text-neutral-400 mb-1">{label}</span>
      {children}
    </label>
  );
}

function KPICard({ label, value, negative }: { label: string; value: string; negative?: boolean }) {
  return (
    <div className="rounded-xl bg-[#0b0b0b] p-4 sm:p-5 md:p-6 border border-white/8 min-w-0">
      <div className="text-xs sm:text-sm text-neutral-500 mb-1.5 sm:mb-2">{label}</div>
      <div className={cn('text-xl sm:text-2xl md:text-3xl font-bold break-words', negative ? 'text-neutral-300' : 'text-white')}>{value}</div>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return <p className="text-sm text-neutral-400 py-8 border border-dashed border-white/8 text-center rounded-xl">{text}</p>;
}

function RankedBarList({ data, formatValue }: { data: { label: string; value: number }[]; formatValue: (v: number) => string }) {
  if (data.length === 0) {
    return <p className="text-sm text-neutral-400 py-4">Nothing to show for this period.</p>;
  }
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.label}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-neutral-200">{d.label}</span>
            <span className="tabular-nums font-medium text-white">{formatValue(d.value)}</span>
          </div>
          <div className="h-2 bg-white/10 rounded-full">
            <div className="h-2 bg-white rounded-full" style={{ width: (d.value / max) * 100 + '%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminLedgerPage() {
  const [dateRange, setDateRange] = React.useState('month');
  const [activeTab, setActiveTab] = React.useState('overview');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [mutationError, setMutationError] = React.useState<string | null>(null);
  const [savingEntry, setSavingEntry] = React.useState(false);
  const [clearingAll, setClearingAll] = React.useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = React.useState(false);
  const { promptReauth, dialogProps: reauthDialogProps } = useAdminReauth();

  const [saleForm, setSaleForm] = React.useState<{
    date: string;
    flavor: string;
    size: number;
    quantity: number;
    unitPrice: string;
    channel: string;
    buyer: string;
  }>({
    date: todayISO(),
    flavor: FLAVORS[0].name,
    size: 250,
    quantity: 1,
    unitPrice: String(getSuggestedPrice(FLAVORS[0].name, 250, 1)),
    channel: CHANNELS[0],
    buyer: '',
  });

  const [expenseForm, setExpenseForm] = React.useState<{
    date: string;
    category: string;
    description: string;
    amount: string;
  }>({
    date: todayISO(),
    category: EXPENSE_CATEGORIES[0],
    description: '',
    amount: '',
  });

  const {
    data,
    error: fetchError,
    loading,
    refresh,
  } = useAnalyticsData<LedgerResponse>(`/api/admin/analytics/ledger?${buildLedgerQuery(dateRange)}`, [dateRange]);

  const entries = data?.entries ?? data?.items ?? [];
  const kpis: NonNullable<LedgerResponse['kpis']> = data?.kpis ?? {};

  const sales = entries
    .filter((entry) => ['sale', 'sales', 'income', 'revenue'].includes(String(entry.type ?? '').toLowerCase()))
    .map(toSaleEntry);
  const expenses = entries
    .filter((entry) => ['expense', 'expenses', 'cost', 'outflow'].includes(String(entry.type ?? '').toLowerCase()))
    .map(toExpenseEntry);

  const rangeStart = getRangeStart(dateRange);
  const rangeStartStr = rangeStart ? rangeStart.toISOString().slice(0, 10) : null;
  const filteredSales = rangeStartStr ? sales.filter((s) => s.date.slice(0, 10) >= rangeStartStr) : sales;
  const filteredExpenses = rangeStartStr ? expenses.filter((e) => e.date.slice(0, 10) >= rangeStartStr) : expenses;

  const q = searchQuery.trim().toLowerCase();
  const sortedSales = [...sales]
    .filter((s) => !q || `${s.flavor} ${s.channel} ${s.buyer} ${s.date}`.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date));
  const sortedExpenses = [...expenses]
    .filter((e) => !q || `${e.category} ${e.description} ${e.date}`.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date));

  const derivedRevenue = filteredSales.reduce((sum, s) => sum + toNumber(s.total), 0);
  const derivedExpenses = filteredExpenses.reduce((sum, e) => sum + toNumber(e.amount), 0);
  const totalRevenue = kpis.sales == null ? derivedRevenue : toNumber(kpis.sales);
  const totalExpenses = kpis.expenses == null ? derivedExpenses : toNumber(kpis.expenses);
  const netProfit = kpis.net == null
    ? totalRevenue - totalExpenses - toNumber(kpis.refunds) - toNumber(kpis.fees)
    : toNumber(kpis.net);
  const marginDisplay = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) + '%' : '—';

  const granularity = getBucketGranularity(dateRange);
  const rawTrends = data?.trends ?? [];
  const trendData: TrendPoint[] = rawTrends.length > 0
    ? rawTrends.map((point) => ({
        key: String(point.key ?? point.date ?? ''),
        revenue: toNumber(point.revenue),
        expenses: toNumber(point.expenses),
        label: String(point.label ?? bucketLabel(String(point.key ?? point.date ?? '').slice(0, 10), granularity)),
      }))
    : buildTrendData(filteredSales, filteredExpenses, granularity);

  const flavorBreakdown = data?.breakdowns?.flavors?.length
    ? data.breakdowns.flavors
    : buildBreakdown(filteredSales, (s) => s.flavor, (s) => toNumber(s.total));
  const channelBreakdown = data?.breakdowns?.channels?.length
    ? data.breakdowns.channels
    : buildBreakdown(filteredSales, (s) => s.channel, (s) => toNumber(s.total));
  const categoryBreakdown = data?.breakdowns?.expenseCategories?.length
    ? data.breakdowns.expenseCategories
    : buildBreakdown(filteredExpenses, (e) => e.category, (e) => toNumber(e.amount));

  const hasAnyData = entries.length > 0;
  const error = mutationError ?? fetchError;

  async function postLedger(
    payload: {
      type: string;
      category: string;
      description: string;
      amount: number;
      reference?: string;
      occurredAt?: string;
    },
    onSuccess?: () => void
  ): Promise<boolean> {
    setMutationError(null);
    setSavingEntry(true);
    try {
      const response = await fetch('/api/admin/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
      if (isReauthRequiredResponse(response.status, data)) {
        promptReauth('save a financial ledger entry', () => postLedger(payload, onSuccess));
        return false;
      }
      if (!response.ok) throw new Error(data.error || 'Unable to save ledger entry');
      onSuccess?.();
      refresh();
      return true;
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'We could not save this entry. Please try again.');
      return false;
    } finally {
      setSavingEntry(false);
    }
  }

  function updateSaleField(field: string, value: string | number) {
    setSaleForm((prev) => {
      const next = { ...prev } as Record<string, string | number>;
      next[field] = value;
      if (field === 'flavor' || field === 'size' || field === 'quantity') {
        const suggested = getSuggestedPrice(String(next.flavor), Number(next.size), Number(next.quantity));
        if (suggested > 0) next.unitPrice = String(suggested);
      }
      return next as typeof saleForm;
    });
  }

  async function handleAddSale(e: React.FormEvent) {
    e.preventDefault();
    const qty = Number(saleForm.quantity) || 0;
    const price = Number(saleForm.unitPrice) || 0;
    if (qty <= 0 || price <= 0) {
      setMutationError('Quantity and unit price must be greater than 0.');
      return;
    }
    const total = qty * price;
    await postLedger(
      {
        type: 'sale',
        category: saleForm.flavor,
        description: `${saleForm.size} ml ${saleForm.flavor}`,
        amount: total,
        reference: saleForm.buyer.trim() || saleForm.channel,
        occurredAt: saleForm.date,
      },
      () => {
        setSaleForm({
          date: todayISO(),
          flavor: FLAVORS[0].name,
          size: 250,
          quantity: 1,
          unitPrice: String(getSuggestedPrice(FLAVORS[0].name, 250, 1)),
          channel: CHANNELS[0],
          buyer: '',
        });
      }
    );
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(expenseForm.amount) || 0;
    if (amount <= 0) {
      setMutationError('Expense amount must be greater than 0.');
      return;
    }
    await postLedger(
      {
        type: 'expense',
        category: expenseForm.category,
        description: expenseForm.description.trim() || expenseForm.category,
        amount,
        occurredAt: expenseForm.date,
      },
      () => {
        setExpenseForm({ date: todayISO(), category: EXPENSE_CATEGORIES[0], description: '', amount: '' });
      }
    );
  }

  async function deleteById(
    id: string,
    promptIfNeeded = true
  ): Promise<'deleted' | 'protected' | 'rate_limited' | 'reauth' | 'error'> {
    if (!id) return 'error';
    setMutationError(null);
    try {
      const response = await fetch(`/api/admin/ledger?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
      if (isReauthRequiredResponse(response.status, data)) {
        if (promptIfNeeded) {
          promptReauth('delete a manual ledger entry', () => deleteById(id, true));
        }
        return 'reauth';
      }
      if (response.status === 429) {
        setMutationError('Rate limit reached while deleting entries. Wait a minute and try again.');
        return 'rate_limited';
      }
      if (response.status === 409) {
        setMutationError(data.error || 'Automatic order/payment ledger entries cannot be deleted.');
        return 'protected';
      }
      if (!response.ok) throw new Error(data.error || 'Unable to delete ledger entry');
      refresh();
      return 'deleted';
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'We could not delete this entry. Please try again.');
      return 'error';
    }
  }

  async function executeClearAll(candidates: typeof entries) {
    setClearingAll(true);
    try {
      for (const entry of candidates) {
        const outcome = await deleteById(String(entry.id ?? ''), false);
        if (outcome === 'reauth') {
          promptReauth('delete manual ledger entries', () => executeClearAll(candidates));
          break;
        }
        if (outcome === 'rate_limited' || outcome === 'error') break;
      }
    } finally {
      setClearingAll(false);
    }
  }

  function handleClearAll() {
    const manualCandidates = entries.filter((entry) => Boolean(entry.id));
    if (manualCandidates.length === 0) return;
    if (manualCandidates.length > 20) {
      setMutationError('Bulk clear is limited to 20 entries per minute to protect financial audit limits.');
      return;
    }
    setConfirmClearOpen(true);
  }

  function exportLedgerCsv() {
    const header = ['Type', 'Date', 'Category', 'Description', 'Reference', 'Amount (GHS)'];
    const rows = [
      ...sortedSales.map((s) => ['Sale', s.date.slice(0, 10), s.flavor, `${s.size}ml`, s.channel, s.total.toFixed(2)]),
      ...sortedExpenses.map((e) => ['Expense', e.date.slice(0, 10), e.category, e.description, '', e.amount.toFixed(2)]),
    ];
    const csv = [header, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `brielle-ledger-${dateRange}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <AdminPageShell placeholder="Search sales or expenses..." onSearch={setSearchQuery}>
        <main data-lenis-prevent="true" className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 sm:space-y-6 scrollbar-hide bg-[#050508] text-white">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-7 w-44" />
              <Skeleton className="h-4 w-72 max-w-full" />
            </div>
            <Skeleton className="h-9 w-48 max-w-full" />
          </div>
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={`ledger-kpi-skel-${idx}`} className="h-28 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-80 w-full rounded-xl" />
        </main>
      </AdminPageShell>
    );
  }

  return (
    <AdminPageShell placeholder="Search sales or expenses..." onSearch={setSearchQuery}>
      <main data-lenis-prevent="true" className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 sm:space-y-6 scrollbar-hide bg-[#050508] text-white">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white">Ledger</h1>
          <p className="text-neutral-400 mt-1">Sales and expenses ledger</p>
        </div>
        <div data-tour="admin-ledger-controls" className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportLedgerCsv}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All time</SelectItem>
              <SelectItem value="week">This week</SelectItem>
              <SelectItem value="month">This month</SelectItem>
              <SelectItem value="quarter">This quarter</SelectItem>
              <SelectItem value="year">This year</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {error && <AdminErrorBanner message={error} onRetry={refresh} />}

      <div data-tour="admin-ledger-tabs" className="border-b border-white/8 flex gap-6 overflow-x-auto scrollbar-hide">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'cta-touch py-3 text-sm border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0',
              activeTab === tab.key
                ? 'border-white text-white font-medium'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' &&
        (!hasAnyData ? (
          <Card>
            <CardContent className="py-20 text-center">
              <p className="text-3xl font-bold mb-2">No records yet</p>
              <p className="text-neutral-500 text-sm">Log your first sale or expense to see your numbers here.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <div data-tour="admin-ledger-kpis" className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              <KPICard label="Revenue" value={formatCurrency(totalRevenue)} />
              <KPICard label="Expenses" value={formatCurrency(totalExpenses)} />
              <KPICard label="Net profit" value={formatCurrency(netProfit)} negative={netProfit < 0} />
              <KPICard label="Margin" value={marginDisplay} negative={netProfit < 0} />
            </div>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Revenue vs. expenses</CardTitle>
                <p className="text-sm text-neutral-500">{RANGE_LABELS[dateRange]}</p>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 mb-3 text-xs text-neutral-400">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block w-3 h-3 bg-white" /> Revenue
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block w-3 h-3 border border-white" /> Expenses
                  </span>
                </div>
                {trendData.length === 0 ? (
                  <EmptyState text="No sales or expenses logged for this period yet." />
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={trendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="#262626" />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#a3a3a3' }} axisLine={{ stroke: '#262626' }} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: '#a3a3a3' }} axisLine={false} tickLine={false} width={60} tickFormatter={(v) => formatAxis(toNumber(v))} />
                      <Tooltip content={<AdminChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.06)' }} />
                      <Bar dataKey="revenue" name="Revenue" fill="#FFFFFF" radius={[2, 2, 0, 0]} isAnimationActive animationDuration={450} />
                      <Bar dataKey="expenses" name="Expenses" fill="#262626" stroke="#a3a3a3" strokeWidth={1.5} radius={[2, 2, 0, 0]} isAnimationActive animationDuration={450} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">Revenue by flavor</CardTitle>
                  <p className="text-sm text-neutral-500">
                    {formatNumber(sales.length)} sales across {flavorBreakdown.length} categor{flavorBreakdown.length === 1 ? 'y' : 'ies'}
                  </p>
                </CardHeader>
                <CardContent>
                  <RankedBarList data={flavorBreakdown} formatValue={(v) => formatCurrency(v)} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">Revenue by channel</CardTitle>
                </CardHeader>
                <CardContent>
                  <RankedBarList data={channelBreakdown} formatValue={(v) => formatCurrency(v)} />
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Expenses by category</CardTitle>
              </CardHeader>
              <CardContent>
                <RankedBarList data={categoryBreakdown} formatValue={(v) => formatCurrency(v)} />
              </CardContent>
            </Card>
          </div>
        ))}

      {activeTab === 'sales' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Log a sale</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddSale} className="space-y-4">
                <Field label="Date">
                  <Input type="date" value={saleForm.date} onChange={(e) => updateSaleField('date', e.target.value)} className={inputClass} required />
                </Field>
                <Field label="Flavor">
                  <Select value={saleForm.flavor} onValueChange={(v) => updateSaleField('flavor', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {FLAVORS.map((f) => (
                        <SelectItem key={f.name} value={f.name}>
                          {f.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Size">
                  <Select value={String(saleForm.size)} onValueChange={(v) => updateSaleField('size', Number(v))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {SIZES.map((s) => (
                        <SelectItem key={s} value={String(s)}>
                          {s} ml
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Quantity">
                    <Input
                      type="number"
                      min={1}
                      step={1}
                      value={saleForm.quantity}
                      onChange={(e) => updateSaleField('quantity', e.target.value)}
                      className={inputClass}
                      required
                    />
                  </Field>
                  <Field label="Unit price (GH¢)">
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      value={saleForm.unitPrice}
                      onChange={(e) => setSaleForm((f) => ({ ...f, unitPrice: e.target.value }))}
                      className={inputClass}
                      required
                    />
                  </Field>
                </div>
                <p className="text-xs text-neutral-400 -mt-2">
                  Catalog price for this quantity:{' '}
                  {formatCurrency(getSuggestedPrice(saleForm.flavor, Number(saleForm.size), Number(saleForm.quantity)) || 0)}
                </p>
                <Field label="Channel">
                  <Select value={saleForm.channel} onValueChange={(v) => updateSaleField('channel', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CHANNELS.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Buyer / client (optional)">
                  <Input
                    type="text"
                    placeholder="e.g. Max Mart Accra"
                    value={saleForm.buyer}
                    onChange={(e) => setSaleForm((f) => ({ ...f, buyer: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <div className="flex items-baseline justify-between pt-3 border-t border-white/8">
                  <span className="text-sm text-neutral-500">Total</span>
                  <span className="text-xl font-bold tabular-nums">
                    {formatCurrency((Number(saleForm.quantity) || 0) * (Number(saleForm.unitPrice) || 0))}
                  </span>
                </div>
                <Button type="submit" variant="lime" className="w-full" disabled={savingEntry}>
                  {savingEntry ? 'Saving...' : 'Add sale'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">
                All sales <span className="text-neutral-400 text-base">({sortedSales.length})</span>
              </h2>
              <Badge variant="lime" className="font-mono">{formatCurrency(totalRevenue)}</Badge>
            </div>
            {sortedSales.length === 0 ? (
              <EmptyState text="No sales logged yet. Add your first sale to start tracking revenue." />
            ) : (
              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-white text-left text-neutral-500">
                        <th className="py-2 px-3 font-normal">Date</th>
                        <th className="py-2 pr-3 font-normal">Flavor</th>
                        <th className="py-2 pr-3 font-normal">Size</th>
                        <th className="py-2 pr-3 font-normal">Channel</th>
                        <th className="py-2 pr-3 font-normal">Buyer</th>
                        <th className="py-2 pr-3 font-normal text-right">Qty</th>
                        <th className="py-2 pr-3 font-normal text-right">Total</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedSales.map((s) => (
                        <tr key={s.id} className="border-b border-white/5 hover:bg-white/5">
                          <td className="py-2 px-3 whitespace-nowrap">{formatDateShort(s.date)}</td>
                          <td className="py-2 pr-3">{s.flavor}</td>
                          <td className="py-2 pr-3 whitespace-nowrap">{s.size ? `${s.size}ml` : '—'}</td>
                          <td className="py-2 pr-3">{s.channel}</td>
                          <td className="py-2 pr-3 text-neutral-500">{s.buyer || '—'}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{s.quantity || '—'}</td>
                          <td className="py-2 pr-3 text-right tabular-nums font-medium">{formatCurrency(s.total)}</td>
                          <td className="py-2 text-right pr-3">
                            <button onClick={() => deleteById(s.id)} aria-label="Delete sale" className="cta-base cta-touch-square inline-flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:text-white hover:bg-white/5 transition-colors">
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {activeTab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Log an expense</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddExpense} className="space-y-4">
                <Field label="Date">
                  <Input
                    type="date"
                    value={expenseForm.date}
                    onChange={(e) => setExpenseForm((f) => ({ ...f, date: e.target.value }))}
                    className={inputClass}
                    required
                  />
                </Field>
                <Field label="Category">
                  <Select value={expenseForm.category} onValueChange={(v) => setExpenseForm((f) => ({ ...f, category: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {EXPENSE_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Description (optional)">
                  <Input
                    type="text"
                    placeholder="e.g. Pineapples, 40kg"
                    value={expenseForm.description}
                    onChange={(e) => setExpenseForm((f) => ({ ...f, description: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Amount (GH¢)">
                  <Input
                    type="number"
                    min={0}
                    step={0.01}
                    value={expenseForm.amount}
                    onChange={(e) => setExpenseForm((f) => ({ ...f, amount: e.target.value }))}
                    className={inputClass}
                    required
                  />
                </Field>
                <Button type="submit" variant="lime" className="w-full" disabled={savingEntry}>
                  {savingEntry ? 'Saving...' : 'Add expense'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">
                All expenses <span className="text-neutral-400 text-base">({sortedExpenses.length})</span>
              </h2>
              <Badge variant="lime" className="font-mono">{formatCurrency(totalExpenses)}</Badge>
            </div>
            {sortedExpenses.length === 0 ? (
              <EmptyState text="No expenses logged yet. Add your first expense to start tracking costs." />
            ) : (
              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-white text-left text-neutral-500">
                        <th className="py-2 px-3 font-normal">Date</th>
                        <th className="py-2 pr-3 font-normal">Category</th>
                        <th className="py-2 pr-3 font-normal">Description</th>
                        <th className="py-2 pr-3 font-normal text-right">Amount</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedExpenses.map((ex) => (
                        <tr key={ex.id} className="border-b border-white/5 hover:bg-white/5">
                          <td className="py-2 px-3 whitespace-nowrap">{formatDateShort(ex.date)}</td>
                          <td className="py-2 pr-3">{ex.category}</td>
                          <td className="py-2 pr-3 text-neutral-500">{ex.description || '—'}</td>
                          <td className="py-2 pr-3 text-right tabular-nums font-medium">{formatCurrency(ex.amount)}</td>
                          <td className="py-2 text-right pr-3">
                            <button
                              onClick={() => deleteById(ex.id)}
                              aria-label="Delete expense"
                              className="cta-base cta-touch-square inline-flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:text-white hover:bg-white/5 transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center justify-center">
        <Button
          variant="ghost"
          size="sm"
          disabled={clearingAll || entries.length === 0}
          onClick={handleClearAll}
          className="text-xs text-neutral-500 hover:text-white"
        >
          {clearingAll ? 'Clearing...' : 'Clear manual entries'}
        </Button>
      </div>
      </main>
      <AdminConfirmDialog
        open={confirmClearOpen}
        onOpenChange={(open) => {
          if (!open && !clearingAll) setConfirmClearOpen(false);
        }}
        title="Clear manual ledger entries?"
        description="Deletes manual sales and expense entries in this view. Automatic verified order payments remain protected."
        confirmLabel="Clear Manual Entries"
        busy={clearingAll}
        onConfirm={async () => {
          const manualCandidates = entries.filter((entry) => Boolean(entry.id));
          setConfirmClearOpen(false);
          await executeClearAll(manualCandidates);
        }}
      />
      <AdminReauthDialog {...reauthDialogProps} />
    </AdminPageShell>
  );
}
