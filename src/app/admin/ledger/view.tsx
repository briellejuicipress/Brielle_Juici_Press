'use client';

import * as React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Trash2, Download, Pencil, Plus, Lock } from 'lucide-react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { isReauthRequiredResponse, useAdminReauth } from '@/hooks/use-admin-reauth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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

const SIZES = [250, 350, 500, 4000] as const;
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
    4000: [[1, Infinity, 230]],
  },
  premium: {
    250: [[1, 49, 25], [50, Infinity, 20]],
    350: [[1, 49, 30], [50, Infinity, 25]],
    500: [[1, 49, 40], [50, Infinity, 35]],
    4000: [[1, Infinity, 230]],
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

type LedgerEntryMetadata = {
  flavor?: string | null;
  size?: number | null;
  quantity?: number | null;
  unitPrice?: number | null;
  channel?: string | null;
  buyer?: string | null;
};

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
  source?: string;
  flavor?: string | null;
  size?: number | null;
  quantity?: number | null;
  unitPrice?: number | null;
  channel?: string | null;
  buyer?: string | null;
  metadata?: LedgerEntryMetadata | null;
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
  description: string;
  source: 'manual' | 'payment';
}

interface ExpenseEntry {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  source: 'manual' | 'payment';
}

interface TrendPoint {
  key: string;
  revenue: number;
  expenses: number;
  label: string;
}

interface SaleFormState {
  date: string;
  flavor: string;
  size: number;
  quantity: string;
  unitPrice: string;
  channel: string;
  buyer: string;
}

interface ExpenseFormState {
  date: string;
  category: string;
  description: string;
  amount: string;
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

function toDateInputValue(iso: string): string {
  if (!iso) return todayISO();
  return iso.slice(0, 10);
}

function toUtcOccurredAt(dateValue: string): string {
  const clean = dateValue.trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return `${clean}T12:00:00.000Z`;
  }
  return new Date().toISOString();
}

function formatDateShort(iso: string) {
  return iso ? formatDate(iso) : '—';
}

function formatSizeLabel(size: number) {
  if (!size || size <= 0) return '—';
  if (size === 4000) return '4L';
  return `${size}ml`;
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
  const meta = entry.metadata ?? {};
  const description = String(entry.description ?? '');
  const reference = String(entry.reference ?? '').trim();
  const parsedDescMatch = description.match(/^(\d+)\s*ml\s+(.+)$/i);
  const size = toNumber(entry.size ?? meta.size ?? (parsedDescMatch ? parsedDescMatch[1] : 0));
  const quantity = toNumber(entry.quantity ?? meta.quantity);
  const total = toNumber(entry.amount ?? entry.total);
  const rawUnitPrice = toNumber(entry.unitPrice ?? meta.unitPrice);
  const unitPrice = rawUnitPrice > 0 ? rawUnitPrice : quantity > 0 && total > 0 ? Number((total / quantity).toFixed(2)) : 0;

  const explicitFlavor = String(entry.flavor ?? meta.flavor ?? '').trim();
  const flavor = explicitFlavor || (parsedDescMatch ? parsedDescMatch[2].trim() : '') || String(entry.category ?? 'Uncategorised');

  const isKnownChannel = (CHANNELS as readonly string[]).includes(reference);
  const explicitChannel = String(entry.channel ?? meta.channel ?? '').trim();
  const channel = explicitChannel || (isKnownChannel ? reference : entry.source === 'payment' ? 'Online Store' : 'Direct');

  const explicitBuyer = String(entry.buyer ?? meta.buyer ?? '').trim();
  const buyer = explicitBuyer || (!isKnownChannel && reference ? reference : '');

  return {
    id: String(entry.id ?? reference),
    date,
    flavor,
    size,
    quantity,
    unitPrice,
    total,
    channel,
    buyer,
    description,
    source: entry.source === 'payment' ? 'payment' : 'manual',
  };
}

function toExpenseEntry(entry: LedgerEntry): ExpenseEntry {
  return {
    id: String(entry.id ?? entry.reference ?? ''),
    date: String(entry.occurredAt ?? entry.date ?? ''),
    category: String(entry.category ?? '—'),
    description: String(entry.description ?? ''),
    amount: toNumber(entry.amount ?? entry.total),
    source: entry.source === 'payment' ? 'payment' : 'manual',
  };
}

function defaultSaleForm(): SaleFormState {
  return {
    date: todayISO(),
    flavor: FLAVORS[0].name,
    size: 250,
    quantity: '1',
    unitPrice: String(getSuggestedPrice(FLAVORS[0].name, 250, 1)),
    channel: CHANNELS[0],
    buyer: '',
  };
}

function defaultExpenseForm(): ExpenseFormState {
  return {
    date: todayISO(),
    category: EXPENSE_CATEGORIES[0],
    description: '',
    amount: '',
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
  const [modalError, setModalError] = React.useState<string | null>(null);
  const [savingEntry, setSavingEntry] = React.useState(false);
  const [deletingEntries, setDeletingEntries] = React.useState(false);

  const [saleDialogOpen, setSaleDialogOpen] = React.useState(false);
  const [editingSaleId, setEditingSaleId] = React.useState<string | null>(null);
  const [saleForm, setSaleForm] = React.useState<SaleFormState>(defaultSaleForm);

  const [expenseDialogOpen, setExpenseDialogOpen] = React.useState(false);
  const [editingExpenseId, setEditingExpenseId] = React.useState<string | null>(null);
  const [expenseForm, setExpenseForm] = React.useState<ExpenseFormState>(defaultExpenseForm);

  const [selectedSaleIds, setSelectedSaleIds] = React.useState<Record<string, boolean>>({});
  const [selectedExpenseIds, setSelectedExpenseIds] = React.useState<Record<string, boolean>>({});
  const [confirmDelete, setConfirmDelete] = React.useState<{
    ids: string[];
    scope: 'sales' | 'expenses';
    summary: string;
  } | null>(null);

  const { promptReauth, dialogProps: reauthDialogProps } = useAdminReauth();

  const {
    data,
    error: fetchError,
    loading,
    refresh,
  } = useAnalyticsData<LedgerResponse>(`/api/admin/analytics/ledger?${buildLedgerQuery(dateRange)}`, [dateRange]);

  const entries = React.useMemo(() => data?.entries ?? data?.items ?? [], [data]);
  const kpis: NonNullable<LedgerResponse['kpis']> = data?.kpis ?? {};

  const sales = React.useMemo(
    () =>
      entries
        .filter((entry) => ['sale', 'sales', 'income', 'revenue'].includes(String(entry.type ?? '').toLowerCase()))
        .map(toSaleEntry),
    [entries]
  );

  const expenses = React.useMemo(
    () =>
      entries
        .filter((entry) => ['expense', 'expenses', 'cost', 'outflow'].includes(String(entry.type ?? '').toLowerCase()))
        .map(toExpenseEntry),
    [entries]
  );

  const rangeStart = getRangeStart(dateRange);
  const rangeStartStr = rangeStart ? rangeStart.toISOString().slice(0, 10) : null;
  const filteredSales = rangeStartStr ? sales.filter((s) => s.date.slice(0, 10) >= rangeStartStr) : sales;
  const filteredExpenses = rangeStartStr ? expenses.filter((e) => e.date.slice(0, 10) >= rangeStartStr) : expenses;

  const q = searchQuery.trim().toLowerCase();
  const sortedSales = React.useMemo(
    () =>
      [...sales]
        .filter((s) => !q || `${s.flavor} ${s.size} ${s.channel} ${s.buyer} ${s.quantity} ${s.date}`.toLowerCase().includes(q))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [sales, q]
  );

  const sortedExpenses = React.useMemo(
    () =>
      [...expenses]
        .filter((e) => !q || `${e.category} ${e.description} ${e.date}`.toLowerCase().includes(q))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, q]
  );

  const manualVisibleSales = React.useMemo(
    () => sortedSales.filter((s) => s.source === 'manual' && Boolean(s.id)),
    [sortedSales]
  );
  const manualVisibleExpenses = React.useMemo(
    () => sortedExpenses.filter((ex) => ex.source === 'manual' && Boolean(ex.id)),
    [sortedExpenses]
  );

  const activeSelectedSaleIds = manualVisibleSales
    .filter((s) => selectedSaleIds[s.id])
    .map((s) => s.id);
  const activeSelectedExpenseIds = manualVisibleExpenses
    .filter((ex) => selectedExpenseIds[ex.id])
    .map((ex) => ex.id);

  const allManualSalesSelected =
    manualVisibleSales.length > 0 && manualVisibleSales.every((s) => Boolean(selectedSaleIds[s.id]));
  const allManualExpensesSelected =
    manualVisibleExpenses.length > 0 && manualVisibleExpenses.every((ex) => Boolean(selectedExpenseIds[ex.id]));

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

  const saleFlavorOptions = React.useMemo(() => {
    const names: string[] = FLAVORS.map((f) => f.name);
    if (saleForm.flavor && !names.includes(saleForm.flavor)) {
      names.push(saleForm.flavor);
    }
    return names;
  }, [saleForm.flavor]);

  const saleSizeOptions = React.useMemo(() => {
    const values: number[] = [...SIZES];
    if (saleForm.size > 0 && !values.includes(saleForm.size)) {
      values.push(saleForm.size);
      values.sort((a, b) => a - b);
    }
    return values;
  }, [saleForm.size]);

  const expenseCategoryOptions = React.useMemo(() => {
    const cats: string[] = [...EXPENSE_CATEGORIES];
    if (expenseForm.category && !cats.includes(expenseForm.category)) {
      cats.push(expenseForm.category);
    }
    return cats;
  }, [expenseForm.category]);

  async function saveLedger(
    method: 'POST' | 'PATCH',
    payload: {
      id?: string;
      type: string;
      category: string;
      description: string;
      amount: number;
      reference?: string;
      occurredAt: string;
      metadata?: LedgerEntryMetadata;
    },
    onSuccess?: () => void
  ): Promise<boolean> {
    setMutationError(null);
    setModalError(null);
    setSavingEntry(true);
    try {
      const response = await fetch('/api/admin/ledger', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const resData = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
      if (isReauthRequiredResponse(response.status, resData)) {
        promptReauth(
          method === 'PATCH' ? 'update a financial ledger entry' : 'save a financial ledger entry',
          () => saveLedger(method, payload, onSuccess)
        );
        return false;
      }
      if (!response.ok) throw new Error(resData.error || 'Unable to save ledger entry');
      onSuccess?.();
      refresh();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'We could not save this entry. Please try again.';
      setModalError(message);
      setMutationError(message);
      return false;
    } finally {
      setSavingEntry(false);
    }
  }

  function openAddSaleDialog() {
    setEditingSaleId(null);
    setModalError(null);
    setSaleForm(defaultSaleForm());
    setSaleDialogOpen(true);
  }

  function openEditSaleDialog(sale: SaleEntry) {
    if (sale.source !== 'manual') return;
    const qty = sale.quantity > 0 ? sale.quantity : 1;
    const unitPrice =
      sale.unitPrice > 0
        ? sale.unitPrice
        : sale.total > 0
          ? Number((sale.total / qty).toFixed(2))
          : getSuggestedPrice(sale.flavor, sale.size || 250, qty);
    setEditingSaleId(sale.id);
    setModalError(null);
    setSaleForm({
      date: toDateInputValue(sale.date),
      flavor: sale.flavor || FLAVORS[0].name,
      size: sale.size > 0 ? sale.size : 250,
      quantity: String(qty),
      unitPrice: String(unitPrice > 0 ? unitPrice : ''),
      channel: sale.channel && (CHANNELS as readonly string[]).includes(sale.channel) ? sale.channel : CHANNELS[0],
      buyer: sale.buyer || '',
    });
    setSaleDialogOpen(true);
  }

  function openAddExpenseDialog() {
    setEditingExpenseId(null);
    setModalError(null);
    setExpenseForm(defaultExpenseForm());
    setExpenseDialogOpen(true);
  }

  function openEditExpenseDialog(expense: ExpenseEntry) {
    if (expense.source !== 'manual') return;
    setEditingExpenseId(expense.id);
    setModalError(null);
    setExpenseForm({
      date: toDateInputValue(expense.date),
      category: expense.category || EXPENSE_CATEGORIES[0],
      description: expense.description || '',
      amount: expense.amount > 0 ? String(expense.amount) : '',
    });
    setExpenseDialogOpen(true);
  }

  function updateSaleField(field: keyof SaleFormState, value: string | number) {
    setModalError(null);
    setSaleForm((prev) => {
      const next: SaleFormState = { ...prev, [field]: value } as SaleFormState;
      if (field === 'flavor' || field === 'size' || field === 'quantity') {
        const parsedQty = Math.max(1, Math.floor(Number(next.quantity) || 1));
        const suggested = getSuggestedPrice(next.flavor, Number(next.size), parsedQty);
        if (suggested > 0) next.unitPrice = String(suggested);
      }
      return next;
    });
  }

  async function handleSaveSale(e: React.FormEvent) {
    e.preventDefault();
    const qtyRaw = Number(saleForm.quantity);
    const priceRaw = Number(saleForm.unitPrice);
    const buyer = saleForm.buyer.trim();

    if (!saleForm.date) {
      setModalError('Sale date is required.');
      return;
    }
    if (!Number.isInteger(qtyRaw) || qtyRaw < 1) {
      setModalError('Quantity must be a whole number of at least 1.');
      return;
    }
    if (!Number.isFinite(priceRaw) || priceRaw <= 0) {
      setModalError('Unit price must be greater than 0.');
      return;
    }
    if (!buyer) {
      setModalError('Buyer / client name is required.');
      return;
    }

    const total = Number((qtyRaw * priceRaw).toFixed(2));
    const size = Number(saleForm.size) || 250;
    const isEdit = Boolean(editingSaleId);

    await saveLedger(
      isEdit ? 'PATCH' : 'POST',
      {
        ...(isEdit ? { id: editingSaleId ?? undefined } : {}),
        type: 'sale',
        category: saleForm.flavor,
        description: `${size === 4000 ? '4L' : `${size} ml`} ${saleForm.flavor} × ${qtyRaw} (${buyer})`,
        amount: total,
        reference: buyer,
        occurredAt: toUtcOccurredAt(saleForm.date),
        metadata: {
          flavor: saleForm.flavor,
          size,
          quantity: qtyRaw,
          unitPrice: priceRaw,
          channel: saleForm.channel,
          buyer,
        },
      },
      () => {
        setSaleDialogOpen(false);
        setEditingSaleId(null);
        setSaleForm(defaultSaleForm());
      }
    );
  }

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(expenseForm.amount);
    const description = expenseForm.description.trim();

    if (!expenseForm.date) {
      setModalError('Expense date is required.');
      return;
    }
    if (!description) {
      setModalError('Expense description is required.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setModalError('Expense amount must be greater than 0.');
      return;
    }

    const isEdit = Boolean(editingExpenseId);

    await saveLedger(
      isEdit ? 'PATCH' : 'POST',
      {
        ...(isEdit ? { id: editingExpenseId ?? undefined } : {}),
        type: 'expense',
        category: expenseForm.category,
        description,
        amount: Number(amount.toFixed(2)),
        occurredAt: toUtcOccurredAt(expenseForm.date),
      },
      () => {
        setExpenseDialogOpen(false);
        setEditingExpenseId(null);
        setExpenseForm(defaultExpenseForm());
      }
    );
  }

  async function executeDeleteIds(ids: string[], scope: 'sales' | 'expenses') {
    if (ids.length === 0) return;
    setMutationError(null);
    setDeletingEntries(true);
    try {
      const response =
        ids.length === 1
          ? await fetch(`/api/admin/ledger?id=${encodeURIComponent(ids[0])}`, { method: 'DELETE' })
          : await fetch('/api/admin/ledger', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ids }),
            });
      const resData = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
      if (isReauthRequiredResponse(response.status, resData)) {
        promptReauth('delete selected manual ledger entries', () => executeDeleteIds(ids, scope));
        return;
      }
      if (response.status === 429) {
        setMutationError('Rate limit reached while deleting entries. Wait a minute and try again.');
        return;
      }
      if (response.status === 409) {
        setMutationError(resData.error || 'Automatic order/payment ledger entries cannot be deleted.');
        return;
      }
      if (!response.ok) throw new Error(resData.error || 'Unable to delete ledger entries');

      if (scope === 'sales') {
        setSelectedSaleIds((prev) => {
          const next = { ...prev };
          for (const id of ids) delete next[id];
          return next;
        });
      } else {
        setSelectedExpenseIds((prev) => {
          const next = { ...prev };
          for (const id of ids) delete next[id];
          return next;
        });
      }
      refresh();
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'We could not delete the selected entries. Please try again.');
    } finally {
      setDeletingEntries(false);
    }
  }

  function toggleAllManualSales() {
    if (allManualSalesSelected) {
      setSelectedSaleIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const s of manualVisibleSales) next[s.id] = true;
    setSelectedSaleIds(next);
  }

  function toggleAllManualExpenses() {
    if (allManualExpensesSelected) {
      setSelectedExpenseIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const ex of manualVisibleExpenses) next[ex.id] = true;
    setSelectedExpenseIds(next);
  }

  function exportLedgerCsv() {
    const header = ['Type', 'Source', 'Date', 'Sale / Category', 'Size', 'Qty', 'Channel', 'Buyer / Description', 'Amount (GHS)'];
    const rows = [
      ...sortedSales.map((s) => [
        'Sale',
        s.source,
        s.date.slice(0, 10),
        s.flavor,
        formatSizeLabel(s.size),
        s.quantity > 0 ? String(s.quantity) : '',
        s.channel,
        s.buyer,
        s.total.toFixed(2),
      ]),
      ...sortedExpenses.map((e) => [
        'Expense',
        e.source,
        e.date.slice(0, 10),
        e.category,
        '',
        '',
        '',
        e.description,
        e.amount.toFixed(2),
      ]),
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
      <AdminPageShell placeholder="Search sales, buyers, or expenses..." onSearch={setSearchQuery}>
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
    <AdminPageShell placeholder="Search sales, buyers, or expenses..." onSearch={setSearchQuery}>
      <main data-lenis-prevent="true" className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 sm:space-y-6 scrollbar-hide bg-[#050508] text-white">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white">Ledger</h1>
          <p className="text-neutral-400 mt-1">Sales and expenses ledger</p>
        </div>
        <div data-tour="admin-ledger-controls" className="flex flex-wrap items-center gap-2">
          {activeTab === 'sales' && (
            <Button type="button" variant="lime" size="sm" onClick={openAddSaleDialog}>
              <Plus className="h-4 w-4 mr-1.5" />
              Add or Log Sale
            </Button>
          )}
          {activeTab === 'expenses' && (
            <Button type="button" variant="lime" size="sm" onClick={openAddExpenseDialog}>
              <Plus className="h-4 w-4 mr-1.5" />
              Add or Log Expense
            </Button>
          )}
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
            <CardContent className="py-16 text-center space-y-4">
              <div>
                <p className="text-3xl font-bold mb-2">No records yet</p>
                <p className="text-neutral-500 text-sm">Log your first sale or expense to see your numbers here.</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Button type="button" variant="lime" size="sm" onClick={() => { setActiveTab('sales'); openAddSaleDialog(); }}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  Add or Log Sale
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => { setActiveTab('expenses'); openAddExpenseDialog(); }}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  Add or Log Expense
                </Button>
              </div>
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
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-semibold">
                All sales <span className="text-neutral-400 text-base">({sortedSales.length})</span>
              </h2>
              {activeSelectedSaleIds.length > 0 && (
                <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 text-xs">
                  <span className="font-medium text-white">{activeSelectedSaleIds.length} selected</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSaleIds({})}
                    className="text-neutral-400 hover:text-white underline"
                  >
                    Clear
                  </button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={deletingEntries}
                    onClick={() =>
                      setConfirmDelete({
                        ids: activeSelectedSaleIds,
                        scope: 'sales',
                        summary: `${activeSelectedSaleIds.length} selected manual sale ${activeSelectedSaleIds.length === 1 ? 'entry' : 'entries'}`,
                      })
                    }
                    className="h-7 px-2.5 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Delete selected
                  </Button>
                </div>
              )}
            </div>
            <Badge variant="lime" className="font-mono">{formatCurrency(totalRevenue)}</Badge>
          </div>

          {sortedSales.length === 0 ? (
            <EmptyState text='No sales logged yet. Click "Add or Log Sale" above to record your first sale.' />
          ) : (
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/15 text-left text-neutral-400">
                      <th className="py-3 pl-3 pr-2 w-10">
                        <input
                          type="checkbox"
                          checked={allManualSalesSelected}
                          disabled={manualVisibleSales.length === 0}
                          onChange={toggleAllManualSales}
                          aria-label="Select all manual sales"
                          className="rounded border-white/25 bg-white/5 accent-white disabled:opacity-40"
                        />
                      </th>
                      <th className="py-3 pr-3 font-normal">Date</th>
                      <th className="py-3 pr-3 font-normal">Sales</th>
                      <th className="py-3 pr-3 font-normal">Size</th>
                      <th className="py-3 pr-3 font-normal">Channel</th>
                      <th className="py-3 pr-3 font-normal">Buyer</th>
                      <th className="py-3 pr-3 font-normal text-right">Qty</th>
                      <th className="py-3 pr-3 font-normal text-right">Total</th>
                      <th className="py-3 pr-3 font-normal text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedSales.map((s) => {
                      const isManual = s.source === 'manual' && Boolean(s.id);
                      const isChecked = isManual && Boolean(selectedSaleIds[s.id]);
                      return (
                        <tr
                          key={s.id}
                          className={cn(
                            'border-b border-white/5 transition-colors',
                            isChecked ? 'bg-white/[0.06]' : 'hover:bg-white/5'
                          )}
                        >
                          <td className="py-2.5 pl-3 pr-2">
                            {isManual ? (
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() =>
                                  setSelectedSaleIds((prev) => ({ ...prev, [s.id]: !prev[s.id] }))
                                }
                                aria-label={`Select sale ${s.flavor}${s.buyer ? ` for ${s.buyer}` : ''}`}
                                className="rounded border-white/25 bg-white/5 accent-white"
                              />
                            ) : (
                              <span title="Automatic online payment entries are protected" className="inline-flex items-center text-neutral-600">
                                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap text-neutral-200">{formatDateShort(s.date)}</td>
                          <td className="py-2.5 pr-3 font-medium text-white">
                            <span>{s.flavor}</span>
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap text-neutral-300">{formatSizeLabel(s.size)}</td>
                          <td className="py-2.5 pr-3 whitespace-nowrap text-neutral-300">{s.channel || '—'}</td>
                          <td className="py-2.5 pr-3 text-neutral-200">{s.buyer || '—'}</td>
                          <td className="py-2.5 pr-3 text-right tabular-nums text-white">
                            {s.quantity > 0 ? formatNumber(s.quantity) : '—'}
                          </td>
                          <td className="py-2.5 pr-3 text-right tabular-nums font-semibold text-white">
                            {formatCurrency(s.total)}
                          </td>
                          <td className="py-2.5 pr-3 text-right whitespace-nowrap">
                            {isManual ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditSaleDialog(s)}
                                  aria-label={`Edit sale ${s.flavor}${s.buyer ? ` for ${s.buyer}` : ''}`}
                                  className="cta-base cta-touch-square inline-flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDelete({
                                      ids: [s.id],
                                      scope: 'sales',
                                      summary: `${s.flavor}${s.buyer ? ` (${s.buyer})` : ''}`,
                                    })
                                  }
                                  aria-label={`Delete sale ${s.flavor}${s.buyer ? ` for ${s.buyer}` : ''}`}
                                  className="cta-base cta-touch-square inline-flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            ) : (
                              <Badge variant="secondary" className="text-[10px]">Verified</Badge>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'expenses' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-semibold">
                All expenses <span className="text-neutral-400 text-base">({sortedExpenses.length})</span>
              </h2>
              {activeSelectedExpenseIds.length > 0 && (
                <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 text-xs">
                  <span className="font-medium text-white">{activeSelectedExpenseIds.length} selected</span>
                  <button
                    type="button"
                    onClick={() => setSelectedExpenseIds({})}
                    className="text-neutral-400 hover:text-white underline"
                  >
                    Clear
                  </button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={deletingEntries}
                    onClick={() =>
                      setConfirmDelete({
                        ids: activeSelectedExpenseIds,
                        scope: 'expenses',
                        summary: `${activeSelectedExpenseIds.length} selected manual expense ${activeSelectedExpenseIds.length === 1 ? 'entry' : 'entries'}`,
                      })
                    }
                    className="h-7 px-2.5 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Delete selected
                  </Button>
                </div>
              )}
            </div>
            <Badge variant="lime" className="font-mono">{formatCurrency(totalExpenses)}</Badge>
          </div>

          {sortedExpenses.length === 0 ? (
            <EmptyState text='No expenses logged yet. Click "Add or Log Expense" above to record your first expense.' />
          ) : (
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/15 text-left text-neutral-400">
                      <th className="py-3 pl-3 pr-2 w-10">
                        <input
                          type="checkbox"
                          checked={allManualExpensesSelected}
                          disabled={manualVisibleExpenses.length === 0}
                          onChange={toggleAllManualExpenses}
                          aria-label="Select all manual expenses"
                          className="rounded border-white/25 bg-white/5 accent-white disabled:opacity-40"
                        />
                      </th>
                      <th className="py-3 pr-3 font-normal">Date</th>
                      <th className="py-3 pr-3 font-normal">Category</th>
                      <th className="py-3 pr-3 font-normal">Description</th>
                      <th className="py-3 pr-3 font-normal text-right">Amount</th>
                      <th className="py-3 pr-3 font-normal text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedExpenses.map((ex) => {
                      const isManual = ex.source === 'manual' && Boolean(ex.id);
                      const isChecked = isManual && Boolean(selectedExpenseIds[ex.id]);
                      return (
                        <tr
                          key={ex.id}
                          className={cn(
                            'border-b border-white/5 transition-colors',
                            isChecked ? 'bg-white/[0.06]' : 'hover:bg-white/5'
                          )}
                        >
                          <td className="py-2.5 pl-3 pr-2">
                            {isManual ? (
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() =>
                                  setSelectedExpenseIds((prev) => ({ ...prev, [ex.id]: !prev[ex.id] }))
                                }
                                aria-label={`Select expense ${ex.description || ex.category}`}
                                className="rounded border-white/25 bg-white/5 accent-white"
                              />
                            ) : (
                              <span title="System-synced entries are protected" className="inline-flex items-center text-neutral-600">
                                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap text-neutral-200">{formatDateShort(ex.date)}</td>
                          <td className="py-2.5 pr-3 text-white font-medium">{ex.category}</td>
                          <td className="py-2.5 pr-3 text-neutral-300">{ex.description || '—'}</td>
                          <td className="py-2.5 pr-3 text-right tabular-nums font-semibold text-white">{formatCurrency(ex.amount)}</td>
                          <td className="py-2.5 pr-3 text-right whitespace-nowrap">
                            {isManual ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditExpenseDialog(ex)}
                                  aria-label={`Edit expense ${ex.description || ex.category}`}
                                  className="cta-base cta-touch-square inline-flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDelete({
                                      ids: [ex.id],
                                      scope: 'expenses',
                                      summary: `${ex.category}${ex.description ? ` — ${ex.description}` : ''}`,
                                    })
                                  }
                                  aria-label={`Delete expense ${ex.description || ex.category}`}
                                  className="cta-base cta-touch-square inline-flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            ) : (
                              <Badge variant="secondary" className="text-[10px]">Verified</Badge>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>
      )}
      </main>

      <Dialog
        open={saleDialogOpen}
        onOpenChange={(open) => {
          if (!savingEntry) {
            setSaleDialogOpen(open);
            if (!open) {
              setEditingSaleId(null);
              setModalError(null);
            }
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingSaleId ? 'Edit manual sale' : 'Add or Log Sale'}</DialogTitle>
            <DialogDescription>
              {editingSaleId
                ? 'Update flavor, quantity, buyer, or channel details for this manual sale.'
                : 'Log a direct, event, wholesale, or white-label juice sale into the financial ledger.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSale} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Date">
                <Input
                  type="date"
                  value={saleForm.date}
                  onChange={(e) => updateSaleField('date', e.target.value)}
                  className={inputClass}
                  required
                />
              </Field>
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Flavor / Sale item">
                <Select value={saleForm.flavor} onValueChange={(v) => updateSaleField('flavor', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {saleFlavorOptions.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Bottle size">
                <Select value={String(saleForm.size)} onValueChange={(v) => updateSaleField('size', Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {saleSizeOptions.map((s) => (
                      <SelectItem key={s} value={String(s)}>
                        {s === 4000 ? '4L (4000 ml)' : `${s} ml`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Qty (bottles)">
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
                  min={0.01}
                  step={0.01}
                  value={saleForm.unitPrice}
                  onChange={(e) => {
                    setModalError(null);
                    setSaleForm((f) => ({ ...f, unitPrice: e.target.value }));
                  }}
                  className={inputClass}
                  required
                />
              </Field>
            </div>

            <p className="text-xs text-neutral-400 -mt-2">
              Catalog price for this quantity:{' '}
              {formatCurrency(
                getSuggestedPrice(saleForm.flavor, Number(saleForm.size), Math.max(1, Math.floor(Number(saleForm.quantity) || 1))) || 0
              )}
            </p>

            <Field label="Buyer / Client">
              <Input
                type="text"
                placeholder="e.g. Max Mart Accra"
                value={saleForm.buyer}
                onChange={(e) => {
                  setModalError(null);
                  setSaleForm((f) => ({ ...f, buyer: e.target.value }));
                }}
                className={inputClass}
                required
              />
            </Field>

            <div className="flex items-baseline justify-between pt-3 border-t border-white/8">
              <span className="text-sm text-neutral-400">Calculated Total</span>
              <span className="text-xl font-bold tabular-nums text-white">
                {formatCurrency((Math.max(0, Number(saleForm.quantity) || 0)) * (Math.max(0, Number(saleForm.unitPrice) || 0)))}
              </span>
            </div>

            {modalError && (
              <p role="alert" className="rounded-lg border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {modalError}
              </p>
            )}

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSaleDialogOpen(false)}
                disabled={savingEntry}
              >
                Cancel
              </Button>
              <Button type="submit" variant="lime" disabled={savingEntry}>
                {savingEntry ? 'Saving...' : editingSaleId ? 'Save changes' : 'Add sale'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={expenseDialogOpen}
        onOpenChange={(open) => {
          if (!savingEntry) {
            setExpenseDialogOpen(open);
            if (!open) {
              setEditingExpenseId(null);
              setModalError(null);
            }
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingExpenseId ? 'Edit manual expense' : 'Add or Log Expense'}</DialogTitle>
            <DialogDescription>
              {editingExpenseId
                ? 'Update category, description, date, or amount for this manual expense.'
                : 'Record operating expenses such as produce, bottles, transport, or labour.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveExpense} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Date">
                <Input
                  type="date"
                  value={expenseForm.date}
                  onChange={(e) => {
                    setModalError(null);
                    setExpenseForm((f) => ({ ...f, date: e.target.value }));
                  }}
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Category">
                <Select
                  value={expenseForm.category}
                  onValueChange={(v) => {
                    setModalError(null);
                    setExpenseForm((f) => ({ ...f, category: v }));
                  }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {expenseCategoryOptions.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field label="Description">
              <Input
                type="text"
                placeholder="e.g. Pineapples, 40kg"
                value={expenseForm.description}
                onChange={(e) => {
                  setModalError(null);
                  setExpenseForm((f) => ({ ...f, description: e.target.value }));
                }}
                className={inputClass}
                required
              />
            </Field>

            <Field label="Amount (GH¢)">
              <Input
                type="number"
                min={0.01}
                step={0.01}
                value={expenseForm.amount}
                onChange={(e) => {
                  setModalError(null);
                  setExpenseForm((f) => ({ ...f, amount: e.target.value }));
                }}
                className={inputClass}
                required
              />
            </Field>

            {modalError && (
              <p role="alert" className="rounded-lg border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {modalError}
              </p>
            )}

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setExpenseDialogOpen(false)}
                disabled={savingEntry}
              >
                Cancel
              </Button>
              <Button type="submit" variant="lime" disabled={savingEntry}>
                {savingEntry ? 'Saving...' : editingExpenseId ? 'Save changes' : 'Add expense'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AdminConfirmDialog
        open={confirmDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deletingEntries) setConfirmDelete(null);
        }}
        title={
          confirmDelete && confirmDelete.ids.length > 1
            ? `Delete ${confirmDelete.ids.length} selected entries?`
            : 'Delete manual ledger entry?'
        }
        description={
          confirmDelete
            ? `This will permanently delete ${confirmDelete.summary} from the manual ledger and record the action in the financial audit log. Automatic payment entries remain untouched.`
            : ''
        }
        confirmLabel={
          confirmDelete && confirmDelete.ids.length > 1 ? `Delete ${confirmDelete.ids.length} Entries` : 'Delete Entry'
        }
        busy={deletingEntries}
        onConfirm={async () => {
          if (!confirmDelete) return;
          const target = confirmDelete;
          setConfirmDelete(null);
          await executeDeleteIds(target.ids, target.scope);
        }}
      />
      <AdminReauthDialog {...reauthDialogProps} />
    </AdminPageShell>
  );
}
