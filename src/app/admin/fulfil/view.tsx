'use client';

import * as React from 'react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { storageGet, storageSet, storageList, storageDelete } from '@/lib/storage';
import { formatDateTime } from '@/lib/utils';
import { RefreshCw, Download, Search, ChevronDown } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminConfirmDialog } from '@/components/analytics/AdminChartPrimitives';

const FLAVORS = [
  { name: 'Golden Passion', blend: 'Pineapple & Passion' },
  { name: 'Cool Tropics', blend: 'Pineapple & Mint' },
  { name: 'Crimson Gold', blend: 'Pineapple & Beetroot' },
  { name: 'Ginger Zing', blend: 'Pineapple & Ginger' },
  { name: 'Tropic Mist', blend: 'Pineapple & Soursop' },
  { name: 'Sweet Melon', blend: 'Watermelon & Banana' },
] as const;

const SIZES = [250, 350, 500] as const;

const CONFIG_KEY = 'bjp:config';
const ORDER_PREFIX = 'bjp:order:';

const TIER_DEFS = [
  { key: 'single', label: 'Single' },
  { key: '50-199', label: 'Wholesale 50\u2013199' },
  { key: '200-500', label: 'Wholesale 200\u2013500' },
  { key: 'above500', label: 'Wholesale 500+' },
] as const;

const TROPIC_MIST_TIER_DEFS = [
  { key: 'single', label: 'Single' },
  { key: 'flat', label: 'Wholesale (any qty)' },
] as const;

const STANDARD_PRICE_TABLE: Record<string, Record<number, number>> = {
  single: { 250: 20, 350: 25, 500: 30 },
  '50-199': { 250: 18, 350: 23, 500: 28 },
  '200-500': { 250: 16, 350: 21, 500: 26 },
  above500: { 250: 13, 350: 18, 500: 25 },
};

const TROPIC_MIST_PRICE_TABLE: Record<string, Record<number, number>> = {
  single: { 250: 25, 350: 30, 500: 40 },
  flat: { 250: 20, 350: 25, 500: 35 },
};

type PriceConfig = Record<string, Record<string, Record<string, number>>>;

function defaultPrices(): PriceConfig {
  const prices: PriceConfig = {};
  FLAVORS.forEach((f) => {
    prices[f.name] = JSON.parse(
      JSON.stringify(f.name === 'Tropic Mist' ? TROPIC_MIST_PRICE_TABLE : STANDARD_PRICE_TABLE)
    ) as Record<string, Record<string, number>>;
  });
  return prices;
}

interface Config {
  whatsapp: string;
  prices: PriceConfig;
}

function defaultConfig(): Config {
  return { whatsapp: '233593953835', prices: defaultPrices() };
}

interface SubmittedOrder {
  flavor: string;
  size: number;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

interface OrderRecord {
  id: string;
  createdAt: string;
  status: string;
  orderType: string;
  phone: string;
  neededBy: string;
  notes: string;
  customerName?: string;
  businessName?: string;
  contactPerson?: string;
  businessType?: string;
  fulfillment?: string;
  address?: string;
  frequency?: string;
  items: SubmittedOrder[] | [];
  orderTotal: number;
  paymentMethod?: string;
  customName?: string;
  customWhat?: string;
  customPurpose?: string;
  customQty?: string;
}

function formatCedi(n: number) {
  return '₵' + (Number(n) || 0).toFixed(2);
}

function formatDateGhana(dateStr: string) {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-');
  if (parts.length === 3) {
    const d = parseInt(parts[2], 10);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const m = parseInt(parts[1], 10);
    if (months[m - 1]) return `${d} ${months[m - 1]} ${parts[0]}`;
  }
  return dateStr;
}

function statusLabel(status: string) {
  return { new: 'New', confirmed: 'Confirmed', fulfilled: 'Fulfilled', cancelled: 'Cancelled' }[status] || status;
}

function paymentLabel(method?: string) {
  return { cash: 'Cash', momo: 'Mobile Money', bank: 'Bank transfer', invoice: 'Invoice (wholesale)' }[method || ''] || method || '—';
}

function purposeLabel(p?: string) {
  return { 'private-label': 'Private label / resale', event: 'Event or personal celebration', corporate: 'Corporate gifting', other: 'Other' }[p || ''] || p || '—';
}

function displayTotal(order: OrderRecord) {
  return order.orderType === 'custom' ? 'Quote pending' : formatCedi(order.orderTotal);
}

function getInitials(name: string) {
  return String(name)
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
    .slice(0, 2);
}

const STATUS_STYLES: Record<string, string> = {
  new: 'bg-white text-black',
  confirmed: 'bg-white/15 text-white border border-white/25',
  fulfilled: 'bg-white/10 text-neutral-300 border border-white/15',
  cancelled: 'bg-white/5 text-neutral-500 line-through border border-white/10',
};

export default function AdminFulfilPage() {
  const [config, setConfig] = React.useState<Config>(defaultConfig());
  const [configLoaded, setConfigLoaded] = React.useState(false);
  const [orders, setOrders] = React.useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [typeFilter, setTypeFilter] = React.useState('all');
  const [priceInputs, setPriceInputs] = React.useState<Record<string, string>>({});
  const [whatsappInput, setWhatsappInput] = React.useState('');
  const [savingSettings, setSavingSettings] = React.useState(false);
  const [settingsMsg, setSettingsMsg] = React.useState<{ text: string; ok: boolean } | null>(null);
  const [saveMsgOrderId, setSaveMsgOrderId] = React.useState<string | null>(null);
  const [orderError, setOrderError] = React.useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = React.useState<string | null>(null);
  const [confirmDeleteOrder, setConfirmDeleteOrder] = React.useState<OrderRecord | null>(null);
  const [deletingOrder, setDeletingOrder] = React.useState(false);

  React.useEffect(() => {
    (async () => {
      const res = await storageGet(CONFIG_KEY);
      if (res && res.value) {
        try {
          const parsed = JSON.parse(res.value) as Partial<Config>;
          const merged = defaultConfig();
          merged.whatsapp = parsed.whatsapp || '';
          if (parsed.prices) {
            FLAVORS.forEach((f) => {
              const src = parsed.prices![f.name];
              if (src) {
                Object.keys(src).forEach((tierKey) => {
                  if (!merged.prices[f.name][tierKey]) merged.prices[f.name][tierKey] = {};
                  Object.assign(merged.prices[f.name][tierKey], src[tierKey]);
                });
              }
            });
          }
          setConfig(merged);
        } catch {
          setConfig(defaultConfig());
        }
      } else {
        setConfig(defaultConfig());
      }
      setConfigLoaded(true);
    })();
  }, []);

  React.useEffect(() => {
    if (!configLoaded) return;
    const timer = setTimeout(() => {
      setWhatsappInput(config.whatsapp || '');
    }, 0);
    return () => clearTimeout(timer);
  }, [configLoaded, config.whatsapp]);

  async function refreshOrders() {
    setLoadingOrders(true);
    const listRes = await storageList(ORDER_PREFIX);
    const keys = (listRes && listRes.keys) || [];
    const results = await Promise.all(
      keys.map(async (k) => {
        try {
          const r = await storageGet(k);
          return r && r.value ? (JSON.parse(r.value) as OrderRecord) : null;
        } catch {
          return null;
        }
      })
    );
    const sorted = results
      .filter((o): o is OrderRecord => Boolean(o))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    setOrders(sorted);
    setLoadingOrders(false);
  }

  React.useEffect(() => {
    const timer = setTimeout(() => void refreshOrders(), 0);
    return () => clearTimeout(timer);
  }, []);

  function pickTierDefs(flavorName: string) {
    return flavorName === 'Tropic Mist' ? TROPIC_MIST_TIER_DEFS : TIER_DEFS;
  }

  function priceValue(flavor: string, tier: string, size: number): string {
    const key = `${flavor}::${tier}::${size}`;
    if (priceInputs[key] !== undefined) return priceInputs[key];
    const val = config.prices[flavor]?.[tier]?.[String(size)];
    return val != null ? String(val) : '0';
  }

  function setPriceValue(flavor: string, tier: string, size: number, value: string) {
    const key = `${flavor}::${tier}::${size}`;
    setPriceInputs((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSaveSettings() {
    setSavingSettings(true);
    const newPrices: PriceConfig = {};
    FLAVORS.forEach((f) => {
      pickTierDefs(f.name).forEach((t) => {
        SIZES.forEach((s) => {
          if (!newPrices[f.name]) newPrices[f.name] = {};
          if (!newPrices[f.name][t.key]) newPrices[f.name][t.key] = {};
          newPrices[f.name][t.key][String(s)] = parseFloat(priceValue(f.name, t.key, s)) || 0;
        });
      });
    });
    const newConfig: Config = {
      whatsapp: whatsappInput.trim(),
      prices: newPrices,
    };
    const ok = await storageSet(CONFIG_KEY, JSON.stringify(newConfig));
    setSavingSettings(false);
    if (ok) {
      setConfig(newConfig);
      setSettingsMsg({ text: 'Settings saved.', ok: true });
    } else {
      setSettingsMsg({ text: "Couldn't save settings. Try again.", ok: false });
    }
    setTimeout(() => setSettingsMsg(null), 3000);
  }

  async function updateStatus(order: OrderRecord, newStatus: string) {
    setOrderError(null);
    const prev = order.status;
    const updated = { ...order, status: newStatus };
    const ok = await storageSet(ORDER_PREFIX + order.id, JSON.stringify(updated));
    if (ok) {
      setOrders((list) => list.map((o) => (o.id === order.id ? updated : o)));
      setSaveMsgOrderId(order.id);
      setTimeout(() => setSaveMsgOrderId(null), 2000);
    } else {
      order.status = prev;
      setOrderError("Couldn't update order status. You may lack fulfilment permissions.");
    }
  }

  function requestDeleteOrder(order: OrderRecord) {
    setOrderError(null);
    setConfirmDeleteOrder(order);
  }

  async function confirmExecuteDeleteOrder() {
    if (!confirmDeleteOrder) return;
    setDeletingOrder(true);
    const target = confirmDeleteOrder;
    const ok = await storageDelete(ORDER_PREFIX + target.id);
    setDeletingOrder(false);
    if (ok) {
      setOrders((list) => list.filter((o) => o.id !== target.id));
      if (expandedOrderId === target.id) setExpandedOrderId(null);
      setConfirmDeleteOrder(null);
    } else {
      setConfirmDeleteOrder(null);
      setOrderError("Couldn't delete this order. Try again.");
    }
  }

  function filteredOrders() {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (typeFilter !== 'all' && o.orderType !== typeFilter) return false;
      if (q) {
        const haystack = [o.id, o.customerName, o.businessName, o.contactPerson, o.phone, o.customName, o.customWhat].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }

  function exportCSV() {
    const headers = ['Reference','Placed','Type','Name/Business','Contact Person','Business Type','Phone','Items','Total (GHS)','Fulfillment','Address','Frequency','Needed By','Payment','Status','Custom Request','Purpose','Est. Qty','Notes'];
    const targetOrders = filteredOrders();
    const rows = targetOrders.map((o) => [
      o.id,
      formatDateTime(o.createdAt),
      o.orderType,
      o.orderType === 'wholesale' ? o.businessName || '' : o.orderType === 'custom' ? o.customName || '' : o.customerName || '',
      o.contactPerson || '',
      o.businessType || '',
      o.phone,
      (o.items || []).map((i) => `${i.qty}x ${i.flavor} ${i.size}ml`).join('; '),
      o.orderType === 'custom' ? 'Quote pending' : (o.orderTotal || 0).toFixed(2),
      o.fulfillment || '',
      o.address || '',
      o.frequency || '',
      o.neededBy,
      o.orderType === 'custom' ? '' : paymentLabel(o.paymentMethod),
      statusLabel(o.status),
      o.customWhat || '',
      o.customPurpose ? purposeLabel(o.customPurpose) : '',
      o.customQty || '',
      (o.notes || '').replace(/\n/g, ' '),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((field) => `"${String(field).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brielle-juici-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const counts = orders.reduce(
    (acc, o) => {
      acc[o.status as keyof typeof acc] = (acc[o.status as keyof typeof acc] || 0) + 1;
      if (o.status === 'new' || o.status === 'confirmed') acc.pendingValue += o.orderTotal || 0;
      return acc;
    },
    { new: 0, confirmed: 0, fulfilled: 0, cancelled: 0, pendingValue: 0 }
  );

  const visibleOrders = filteredOrders();

  function orderWho(o: OrderRecord): string {
    if (o.orderType === 'custom') return o.customName || '(no name given)';
    if (o.orderType === 'wholesale') return `${o.businessName || ''}${o.contactPerson ? ` — ${o.contactPerson}` : ''}`;
    return o.customerName || '';
  }

  function orderItemsSummary(o: OrderRecord): string {
    if (o.orderType === 'custom') return 'Custom order inquiry';
    return (o.items || []).map((i) => `${i.qty}× ${i.flavor} ${i.size}ml`).join(', ');
  }

  function renderOrderCard(o: OrderRecord) {
    const isOpen = expandedOrderId === o.id;
    const detailRows: React.ReactNode[] = [];
    if (o.orderType === 'custom') {
      detailRows.push(
        <div key="what" className="sm:col-span-2 break-words"><strong>Looking for</strong> <span>{o.customWhat}</span></div>,
        <div key="purpose" className="break-words"><strong>Purpose</strong> <span>{purposeLabel(o.customPurpose)}</span></div>,
        o.customQty ? <div key="qty" className="break-words"><strong>Est. quantity</strong> <span>{o.customQty}</span></div> : null,
        <div key="phone" className="break-words"><strong>Phone</strong> <span>{o.phone}</span></div>,
        <div key="placed" className="break-words"><strong>Placed</strong> <span>{formatDateTime(o.createdAt)}</span></div>,
        o.notes ? <div key="notes" className="sm:col-span-2 break-words"><strong>Notes</strong> <span>{o.notes}</span></div> : null
      );
    } else {
      detailRows.push(
        <div key="type" className="break-words"><strong>Type</strong> <span>{(o.orderType === 'wholesale' ? 'Wholesale' : 'Individual')}{o.businessType ? ` · ${o.businessType}` : ''}</span></div>,
        <div key="phone" className="break-words"><strong>Phone</strong> <span>{o.phone}</span></div>,
        <div key="fulfillment" className="break-words"><strong>Fulfillment</strong> <span>{o.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}</span></div>,
        o.address ? <div key="address" className="sm:col-span-2 break-words"><strong>Address</strong> <span>{o.address}</span></div> : null,
        o.orderType === 'wholesale' ? <div key="freq" className="break-words"><strong>Frequency</strong> <span>{o.frequency}</span></div> : null,
        <div key="payment" className="break-words"><strong>Payment</strong> <span>{paymentLabel(o.paymentMethod)}</span></div>,
        <div key="placed" className="break-words"><strong>Placed</strong> <span>{formatDateTime(o.createdAt)}</span></div>,
        o.notes ? <div key="notes" className="sm:col-span-2 break-words"><strong>Notes</strong> <span>{o.notes}</span></div> : null
      );
    }

    return (
      <div key={o.id} className="rounded-xl border border-white/8 hover:border-white/20 bg-[#0b0b0b] overflow-hidden transition-colors">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setExpandedOrderId(isOpen ? null : o.id)}
          className="w-full text-left px-4 py-3 flex flex-col gap-1.5 hover:bg-white/5 transition-colors"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <Badge className={cn('rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase', STATUS_STYLES[o.status] || 'bg-white/15 text-neutral-400')}>
              {statusLabel(o.status)}
            </Badge>
            <span className="font-medium flex-1 text-sm">{orderWho(o)}</span>
            <span className="font-mono text-sm font-semibold tabular-nums">{displayTotal(o)}</span>
            <ChevronDown
              className={cn(
                'h-4 w-4 shrink-0 text-neutral-400 transition-transform duration-200',
                isOpen && 'rotate-180 text-white'
              )}
            />
          </div>
          <div className="flex gap-2 flex-wrap text-xs text-neutral-400">
            <span className="font-mono">{o.id}</span>
            <span>{orderItemsSummary(o)}</span>
            <span>Needed {formatDateGhana(o.neededBy)}</span>
          </div>
        </button>
        {isOpen && (
          <div className="px-4 pb-4 border-t border-white/5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 my-3 text-sm">
              {detailRows}
            </div>
            {o.items && o.items.length > 0 && (
              <div className="border-t border-dashed border-white/8 pt-2 mb-2.5 space-y-1">
                {o.items.map((i, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-sm min-w-0">
                    <Badge variant="lime" className="h-6 w-6 rounded-full text-[9px] shrink-0">{getInitials(i.flavor)}</Badge>
                    <span className="flex-1 min-w-0 break-words text-neutral-400">{i.qty} &times; {i.flavor} {i.size}ml</span>
                    <span className="font-mono shrink-0">{formatCedi(i.lineTotal)}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-center gap-3 flex-wrap border-t border-white/5 pt-2.5">
              <label className="text-sm font-bold flex items-center gap-2">
                Status
                <select
                  value={o.status}
                  onChange={(e) => updateStatus(o, e.target.value)}
                  className="h-10 sm:h-9 rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 py-1 text-base sm:text-sm focus:border-neutral-400 focus:ring-2 focus:ring-neutral-400/30 focus:outline-none"
                >
                  <option value="new">New</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="fulfilled">Fulfilled</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => requestDeleteOrder(o)}
                className="cta-base cta-touch min-h-[44px] sm:min-h-0 px-2 text-sm text-neutral-300 hover:text-white underline bg-transparent border-none cursor-pointer transition-colors"
              >
                Delete order
              </button>
              {saveMsgOrderId === o.id && (
                <span className="text-xs font-semibold text-white">Updated.</span>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  const statCards = [
    { label: 'New', value: counts.new, active: statusFilter === 'new', onClick: () => setStatusFilter('new') },
    { label: 'Confirmed', value: counts.confirmed, active: statusFilter === 'confirmed', onClick: () => setStatusFilter('confirmed') },
    { label: 'Fulfilled', value: counts.fulfilled, active: statusFilter === 'fulfilled', onClick: () => setStatusFilter('fulfilled') },
    { label: 'Pending value', value: formatCedi(counts.pendingValue), active: false, onClick: () => setStatusFilter('all') },
  ];

  return (
    <AdminPageShell placeholder="Search name, phone or reference..." onSearch={setSearch}>
      <main data-lenis-prevent="true" className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 sm:space-y-6 scrollbar-hide bg-[#050508] text-white">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white">Fulfil orders</h1>
          <p className="text-neutral-400 mt-1">Fulfil and manage orders placed through the order form</p>
        </div>
        <div data-tour="admin-fulfil-actions" className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={refreshOrders}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="ghost" size="sm" onClick={exportCSV}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>
      {orderError && <p className="text-xs text-red-300 break-words">{orderError}</p>}

      <>
          <div data-tour="admin-fulfil-stats" className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {statCards.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={s.onClick}
                className={cn(
                  'text-left rounded-xl p-4 transition-colors',
                    s.active ? 'bg-white/10 ring-2 ring-white border border-white/20' : 'bg-[#0b0b0b] border border-white/10 hover:bg-white/5'
                )}
              >
                <span className="block font-mono text-xl font-semibold text-white">{s.value}</span>
                <span className="text-[11px] uppercase tracking-wide text-neutral-400">{s.label}</span>
              </button>
            ))}
          </div>

          <Card data-tour="admin-fulfil-pricing">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Settings &amp; pricing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  {FLAVORS.map((f) => {
                    const tierDefs = pickTierDefs(f.name);
                    return (
                      <div key={f.name} className="border-b border-white/5 pb-3 last:border-0 last:pb-0">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                          <h4 className="text-sm font-semibold">{f.name}</h4>
                          <span className="text-xs text-neutral-400">{f.blend}</span>
                        </div>
                        <div className="overflow-x-auto -mx-1 px-1">
                          <table className="w-full min-w-[320px] text-xs">
                            <thead>
                              <tr className="text-neutral-400 text-[10px] uppercase text-center">
                                <th className="text-left font-semibold whitespace-nowrap pr-2">Tier</th>
                                {SIZES.map((s) => <th key={s} className="font-semibold min-w-[68px]">{s}ml</th>)}
                              </tr>
                            </thead>
                            <tbody>
                              {tierDefs.map((t) => (
                                <tr key={t.key}>
                                  <td className="text-left font-semibold py-1 pr-2 whitespace-nowrap">{t.label}</td>
                                  {SIZES.map((s) => (
                                    <td key={s} className="py-1 px-0.5 min-w-[68px]">
                                      <Input
                                        type="number"
                                        min={0}
                                        step={0.5}
                                        value={priceValue(f.name, t.key, s)}
                                        onChange={(e) => setPriceValue(f.name, t.key, s, e.target.value)}
                                        className="h-10 sm:h-8 px-1.5 text-center font-mono text-base sm:text-xs"
                                      />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="whatsappConfigInput">Business WhatsApp number</Label>
                    <Input
                      id="whatsappConfigInput"
                      type="tel"
                      placeholder="e.g. 233241234567"
                      value={whatsappInput}
                      onChange={(e) => setWhatsappInput(e.target.value)}
                      className="mt-1"
                    />
                    <p className="text-xs text-neutral-400 mt-1">Used to give customers a one-tap confirmation link after they order.</p>
                  </div>
                  <Button
                    type="button"
                    variant="lime"
                    size="sm"
                    state={
                      savingSettings
                        ? 'loading'
                        : settingsMsg?.ok
                          ? 'success'
                          : settingsMsg && !settingsMsg.ok
                            ? 'error'
                            : 'idle'
                    }
                    loadingLabel="Saving..."
                    successLabel="Saved!"
                    onClick={handleSaveSettings}
                    disabled={savingSettings}
                  >
                    Save settings
                  </Button>
                  {settingsMsg && (
                    <p className={cn('text-sm font-semibold', settingsMsg.ok ? 'text-white' : 'text-red-300')}>{settingsMsg.text}</p>
                  )}
                  <p className="text-xs text-neutral-400">Orders placed on the customer order form use these prices and tiers instantly.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Orders</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                <Input
                  type="text"
                  placeholder="Search name or phone"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="new">New</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="fulfilled">Fulfilled</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger><SelectValue placeholder="All types" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All types</SelectItem>
                    <SelectItem value="retail">Individual</SelectItem>
                    <SelectItem value="wholesale">Wholesale</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {loadingOrders ? (
                <div className="space-y-2 py-2">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <Skeleton key={`fulfil-skel-${idx}`} className="h-16 w-full rounded-xl" />
                  ))}
                </div>
              ) : visibleOrders.length === 0 ? (
                <p className="text-sm text-neutral-400 py-6 text-center">
                  {orders.length === 0
                    ? 'No orders yet. Orders placed through the order form will show up here.'
                    : 'No orders match your search.'}
                </p>
              ) : (
                <div className="space-y-2">{visibleOrders.map(renderOrderCard)}</div>
              )}

              <AdminConfirmDialog
                open={confirmDeleteOrder !== null}
                onOpenChange={(open) => {
                  if (!open) setConfirmDeleteOrder(null);
                }}
                title={confirmDeleteOrder ? `Delete order ${confirmDeleteOrder.id}?` : 'Delete order?'}
                description="This removes the stored fulfilment record permanently and cannot be undone."
                confirmLabel="Delete Order"
                busy={deletingOrder}
                onConfirm={confirmExecuteDeleteOrder}
              />
            </CardContent>
          </Card>
      </>
      </main>
    </AdminPageShell>
  );
}
