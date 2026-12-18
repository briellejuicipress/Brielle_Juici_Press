'use client';

import * as React from 'react';
import Image from 'next/image';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import {
  ShoppingCart,
  Clock,
  Package,
  CheckCircle2,
  XCircle,
  Search,
  MoreVertical,
  Calendar,
  MessageSquare,
  Copy,
  Printer,
  Ban,
  Truck,
  CreditCard,
  Smartphone,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  ArrowUpDown,
  Check,
  Plus,
  Pencil,
  Trash2,
  Eye,
} from 'lucide-react';
import {
  AdminConfirmDialog,
  AdminErrorBanner,
  AdminTableSkeletonRows,
} from '@/components/analytics/AdminChartPrimitives';
import { useAnalyticsData } from '@/hooks/use-analytics-data';
import { formatCurrency, formatDate } from '@/lib/utils';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { OrderFormDialog } from '@/components/admin/OrderFormDialog';
import { isReauthRequiredResponse, useAdminReauth } from '@/hooks/use-admin-reauth';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type OrderStatus = 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
type OrderItemDetail = {
  name: string;
  qty: number;
  price: number;
  img?: string;
  productId?: string | null;
  productSlug?: string | null;
};
type AdminOrder = {
  id: string;
  orderNumber: string;
  customer: string;
  email: string;
  phone: string;
  items: number;
  total: number;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  payment: string;
  paymentMethod?: string;
  paymentStatus: string;
  status: OrderStatus;
  date: string;
  time: string;
  createdAt: string;
  itemDetails: OrderItemDetail[];
  address: string;
  area: string;
  notes: string;
  cardLast4: string | null;
  customerId: string | null;
};

type OrdersAnalyticsResponse = {
  totals?: {
    total?: number;
    pending?: number;
    processing?: number;
    shipped?: number;
    delivered?: number;
    cancelled?: number;
    paidRevenue?: number;
  };
  statusCounts?: Record<string, number>;
  paymentCounts?: Record<string, number>;
  trend?: Array<{ date?: string; orders?: number; revenue?: number }>;
};

const PAGE_SIZE = 10;

const statusTransitions: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Processing', 'Cancelled'],
  Processing: ['Shipped', 'Delivered', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

const emptyOrder: AdminOrder = {
  id: '',
  orderNumber: '',
  customer: '',
  email: '',
  phone: '',
  items: 0,
  total: 0,
  subtotal: 0,
  discount: 0,
  deliveryFee: 0,
  payment: '',
  paymentStatus: '',
  status: 'Pending',
  date: '',
  time: '',
  createdAt: '',
  itemDetails: [],
  address: '',
  area: '',
  notes: '',
  cardLast4: null,
  customerId: null,
};

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getOrderStatusBadgeClass(status: OrderStatus | string): string {
  if (status === 'Delivered') {
    return 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/35';
  }
  if (status === 'Shipped') {
    return 'bg-[#22C55E]/10 text-[#84CC16] border border-[#22C55E]/30';
  }
  if (status === 'Processing') {
    return 'bg-[#84CC16]/15 text-[#84CC16] border border-[#84CC16]/35';
  }
  if (status === 'Cancelled') {
    return 'bg-red-500/10 text-red-300 border border-red-400/25';
  }
  return 'bg-[#84CC16]/10 text-[#84CC16]/90 border border-[#84CC16]/25';
}

export default function OrdersManagementPage() {
  const [orderList, setOrderList] = React.useState<AdminOrder[]>([]);
  const [selectedOrder, setSelectedOrder] = React.useState<AdminOrder | null>(null);
  const [activeTab, setActiveTab] = React.useState('All Orders');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const [selectedCheckboxes, setSelectedCheckboxes] = React.useState<Record<string, boolean>>({});
  const [page, setPage] = React.useState(1);
  const [sort] = React.useState('date');
  const [direction, setDirection] = React.useState<'asc' | 'desc'>('desc');
  const [totalOrders, setTotalOrders] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [updatingStatus, setUpdatingStatus] = React.useState(false);
  const [detailSheetOpen, setDetailSheetOpen] = React.useState(false);
  const [confirmCancelOrder, setConfirmCancelOrder] = React.useState<AdminOrder | null>(null);
  const [confirmDeleteIdentifiers, setConfirmDeleteIdentifiers] = React.useState<string[] | null>(null);
  const [deletingOrders, setDeletingOrders] = React.useState(false);
  const [orderModalMode, setOrderModalMode] = React.useState<'create' | 'edit' | null>(null);
  const [editingOrder, setEditingOrder] = React.useState<AdminOrder | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState(0);
  const reauth = useAdminReauth();

  const {
    data: analytics,
    error: analyticsError,
    loading: analyticsLoading,
    refresh: refreshAnalytics,
  } = useAnalyticsData<OrdersAnalyticsResponse>('/api/admin/analytics/orders?preset=7d');

  React.useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
        sort,
        direction,
      });
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (activeTab !== 'All Orders') params.set('status', activeTab);

      try {
        const res = await fetch(`/api/orders?${params.toString()}`, { signal: controller.signal });
        const data = (await res.json()) as { orders?: AdminOrder[]; total?: number; error?: string };
        if (controller.signal.aborted) return;
        if (!res.ok) throw new Error(data.error || 'Unable to load orders');

        const orders = Array.isArray(data.orders) ? data.orders : [];
        setOrderList(orders);
        setTotalOrders(Number(data.total) || 0);
        setSelectedOrder((current) => orders.find((order) => order.id === current?.id) ?? orders[0] ?? null);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('Failed to load orders:', err);
        setOrderList([]);
        setTotalOrders(0);
        setSelectedOrder(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [searchQuery, activeTab, page, sort, direction, reloadNonce]);

  const toggleCheckbox = (id: string) => {
    setSelectedCheckboxes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openCreateOrderModal = () => {
    setEditingOrder(null);
    setOrderModalMode('create');
  };

  const openEditOrderModal = (order: AdminOrder) => {
    setEditingOrder(order);
    setOrderModalMode('edit');
  };

  const performDeleteOrders = async (identifiers: string[]) => {
    if (identifiers.length === 0 || deletingOrders) return;
    setDeletingOrders(true);
    setActionError(null);
    try {
      const executeDelete = async () => {
        const res = await fetch('/api/orders', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifiers }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          code?: string;
          deletedCount?: number;
        };
        if (isReauthRequiredResponse(res.status, data)) {
          return 'reauth' as const;
        }
        if (!res.ok) {
          throw new Error(data.error || 'Unable to delete selected orders');
        }
        return 'ok' as const;
      };

      const outcome = await executeDelete();
      if (outcome === 'reauth') {
        setConfirmDeleteIdentifiers(null);
        reauth.promptReauth(
          identifiers.length === 1 ? 'delete this order' : `delete ${identifiers.length} orders`,
          () => performDeleteOrders(identifiers)
        );
        return;
      }

      setConfirmDeleteIdentifiers(null);
      setSelectedCheckboxes({});
      if (selectedOrder && (identifiers.includes(selectedOrder.id) || (selectedOrder.orderNumber && identifiers.includes(selectedOrder.orderNumber)))) {
        setSelectedOrder(null);
        setDetailSheetOpen(false);
      }
      setReloadNonce((n) => n + 1);
      refreshAnalytics();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to delete selected orders');
    } finally {
      setDeletingOrders(false);
    }
  };

  const performStatusUpdate = async (targetOrder: AdminOrder, status: OrderStatus) => {
    const previousOrder = targetOrder;
    const previousList = orderList;
    setUpdatingStatus(true);
    setActionError(null);

    try {
      const response = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: previousOrder.id, status }),
      });
      const data = (await response.json().catch(() => ({}))) as { order?: AdminOrder; error?: string };
      const updatedOrder = data.order;
      if (!response.ok || !updatedOrder) throw new Error(data.error || 'Unable to update order');

      setOrderList((prev) => prev.map((order) => (order.id === previousOrder.id ? updatedOrder : order)));
      setSelectedOrder(updatedOrder);
      setConfirmCancelOrder(null);
      refreshAnalytics();
    } catch (err) {
      setOrderList(previousList);
      setSelectedOrder(previousOrder);
      setActionError(err instanceof Error ? err.message : 'Unable to update order status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const updateStatus = async (status: OrderStatus) => {
    if (!selectedOrder || updatingStatus) return;
    if (status === 'Cancelled') {
      setActionError(null);
      setConfirmCancelOrder(selectedOrder);
      return;
    }
    await performStatusUpdate(selectedOrder, status);
  };

  const copyAddress = () => {
    const fullAddress = `${activeOrder.address}${activeOrder.area ? `, ${activeOrder.area}` : ''}`;
    navigator.clipboard.writeText(fullAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const filteredOrders = orderList;
  const activeOrder = selectedOrder ?? emptyOrder;
  const allowedTransitions = statusTransitions[activeOrder.status] ?? [];
  const nextStatus = allowedTransitions.find((status) => status !== 'Cancelled') ?? null;
  const canCancel = allowedTransitions.includes('Cancelled');
  const NextStatusIcon = nextStatus === 'Processing' ? Package : nextStatus === 'Delivered' ? CheckCircle2 : Truck;
  const nextStatusLabel =
    nextStatus === 'Processing'
      ? 'Mark as Processing'
      : nextStatus === 'Delivered'
      ? 'Mark as Delivered'
      : 'Mark as Shipped';

  const analyticsKpis: NonNullable<OrdersAnalyticsResponse['totals']> = analytics?.totals ?? {};
  const analyticsTrend = analytics?.trend ?? [];
  const rangeFrom = analyticsTrend[0]?.date;
  const rangeTo = analyticsTrend[analyticsTrend.length - 1]?.date;
  const dateLabel =
    rangeFrom && rangeTo && rangeFrom !== rangeTo
      ? `${formatDate(rangeFrom)} – ${formatDate(rangeTo)}`
      : rangeFrom
        ? formatDate(rangeFrom)
        : '—';

  const getDelta = () => ({ Icon: ArrowUpRight, text: '—' });

  const totalDelta = getDelta();
  const pendingDelta = getDelta();
  const processingDelta = getDelta();
  const deliveredDelta = getDelta();
  const cancelledDelta = getDelta();
  const TotalDeltaIcon = totalDelta.Icon;
  const PendingDeltaIcon = pendingDelta.Icon;
  const ProcessingDeltaIcon = processingDelta.Icon;
  const DeliveredDeltaIcon = deliveredDelta.Icon;
  const CancelledDeltaIcon = cancelledDelta.Icon;

  const pendingCount = analyticsKpis.pending == null ? orderList.filter((order) => order.status === 'Pending').length : toNumber(analyticsKpis.pending);
  const processingCount = analyticsKpis.processing == null ? orderList.filter((order) => order.status === 'Processing').length : toNumber(analyticsKpis.processing);
  const shippedCount = analyticsKpis.shipped == null ? orderList.filter((order) => order.status === 'Shipped').length : toNumber(analyticsKpis.shipped);
  const deliveredCount = analyticsKpis.delivered == null ? orderList.filter((order) => order.status === 'Delivered').length : toNumber(analyticsKpis.delivered);
  const cancelledCount = analyticsKpis.cancelled == null ? orderList.filter((order) => order.status === 'Cancelled').length : toNumber(analyticsKpis.cancelled);
  const displayTotal = analyticsKpis.total == null ? totalOrders : Math.max(toNumber(analyticsKpis.total), totalOrders);
  const tableTotal = totalOrders;

  const allVisibleSelected =
    filteredOrders.length > 0 && filteredOrders.every((order) => Boolean(selectedCheckboxes[order.id]));
  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedCheckboxes((prev) => {
        const next = { ...prev };
        for (const order of filteredOrders) delete next[order.id];
        return next;
      });
    } else {
      setSelectedCheckboxes((prev) => {
        const next = { ...prev };
        for (const order of filteredOrders) next[order.id] = true;
        return next;
      });
    }
  };

  const selectedCount = React.useMemo(
    () => Object.values(selectedCheckboxes).filter(Boolean).length,
    [selectedCheckboxes]
  );

  const totalPages = Math.max(1, Math.ceil(tableTotal / PAGE_SIZE));
  const startPage = Math.max(1, Math.min(page - 2, totalPages - 4));
  const visiblePages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => startPage + index);
  const showingFrom = tableTotal === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const showingTo = Math.min(page * PAGE_SIZE, tableTotal);

  return (
    <AdminPageShell placeholder="Search orders, customers, products..." onSearch={(value) => { setSearchQuery(value); setPage(1); }}>
        {/* Orders Layout: Left Table + Right Order Details Panel */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Main Table Area */}
          <main
            data-lenis-prevent="true"
            className="flex-1 min-w-0 overflow-y-auto p-3 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-6 scrollbar-hide"
          >
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-[#84CC16]/15 border border-[#84CC16]/35 flex items-center justify-center text-[#84CC16]">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                    Orders Management
                  </h1>
                  <p className="text-xs text-neutral-400">
                    Track, manage and fulfill customer orders.
                  </p>
                </div>
              </div>

              {/* Header Controls: Date Filter & Add Manual Order */}
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <div className="flex items-center gap-2 bg-[#0b0b0b] border border-[#84CC16]/20 px-3 py-2 rounded-xl text-xs text-neutral-300">
                  <Calendar className="w-3.5 h-3.5 text-[#84CC16]" />
                  <span>{dateLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={openCreateOrderModal}
                  aria-label="Add Order"
                  className="cta-base cta-touch h-9 sm:h-10 px-3 sm:px-4 rounded-xl bg-gradient-to-r from-[#84CC16] to-[#22C55E] hover:brightness-110 text-black font-bold text-xs shadow-[0_0_16px_rgba(132,204,22,0.28)] whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Add Order</span>
                </button>
              </div>
            </div>

            {analyticsError && (
              <AdminErrorBanner message={analyticsError} onRetry={refreshAnalytics} />
            )}
            {actionError && (
              <AdminErrorBanner message={actionError} onRetry={() => setActionError(null)} />
            )}
            {analyticsLoading && !analyticsError && (
              <p className="text-[10px] text-neutral-400">Syncing order metrics...</p>
            )}

            {/* 5 Summary KPI Cards (Exact replica of Image 2) */}
            <div data-tour="admin-orders-kpis" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
              {/* Total Orders */}
              <div className="rounded-xl bg-[#0b0b0b] border border-white/8 hover:border-[#84CC16]/30 transition-colors p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-neutral-400">Total Orders</span>
                  <div className="w-7 h-7 rounded-lg bg-[#84CC16]/15 text-[#84CC16] border border-[#84CC16]/25 flex items-center justify-center">
                    <ShoppingCart className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div>
                  <p className="text-xl font-black text-white">{displayTotal}</p>
                  <p className="text-[10px] font-semibold text-[#84CC16] flex items-center gap-0.5 mt-0.5">
                    <TotalDeltaIcon className="w-3 h-3" />
                    <span>{totalDelta.text}</span>
                  </p>
                </div>
              </div>

              {/* Pending */}
              <div className="rounded-xl bg-[#0b0b0b] border border-white/8 hover:border-[#84CC16]/30 transition-colors p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-neutral-400">Pending</span>
                  <div className="w-7 h-7 rounded-lg bg-[#84CC16]/10 text-[#84CC16] border border-[#84CC16]/20 flex items-center justify-center">
                    <Clock className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div>
                  <p className="text-xl font-black text-white">{pendingCount}</p>
                  <p className="text-[10px] font-semibold text-[#84CC16]/90 flex items-center gap-0.5 mt-0.5">
                    <PendingDeltaIcon className="w-3 h-3" />
                    <span>{pendingDelta.text}</span>
                  </p>
                </div>
              </div>

              {/* Processing */}
              <div className="rounded-xl bg-[#0b0b0b] border border-white/8 hover:border-[#84CC16]/30 transition-colors p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-neutral-400">Processing</span>
                  <div className="w-7 h-7 rounded-lg bg-[#84CC16]/20 text-[#84CC16] border border-[#84CC16]/35 flex items-center justify-center">
                    <Package className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div>
                  <p className="text-xl font-black text-white">{processingCount}</p>
                  <p className="text-[10px] font-semibold text-[#84CC16] flex items-center gap-0.5 mt-0.5">
                    <ProcessingDeltaIcon className="w-3 h-3" />
                    <span>{processingDelta.text}</span>
                  </p>
                </div>
              </div>

              {/* Delivered */}
              <div className="rounded-xl bg-[#0b0b0b] border border-white/8 hover:border-[#22C55E]/35 transition-colors p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-neutral-400">Delivered</span>
                  <div className="w-7 h-7 rounded-lg bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/35 flex items-center justify-center">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div>
                  <p className="text-xl font-black text-[#22C55E]">{deliveredCount}</p>
                  <p className="text-[10px] font-semibold text-[#22C55E] flex items-center gap-0.5 mt-0.5">
                    <DeliveredDeltaIcon className="w-3 h-3" />
                    <span>{deliveredDelta.text}</span>
                  </p>
                </div>
              </div>

              {/* Cancelled */}
              <div className="rounded-xl bg-[#0b0b0b] border border-white/8 hover:border-red-400/25 transition-colors p-3.5 space-y-2 col-span-2 sm:col-span-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-neutral-400">Cancelled</span>
                  <div className="w-7 h-7 rounded-lg bg-red-500/10 text-red-300 border border-red-400/20 flex items-center justify-center">
                    <XCircle className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div>
                  <p className="text-xl font-black text-white">{cancelledCount}</p>
                  <p className="text-[10px] font-semibold text-neutral-400 flex items-center gap-0.5 mt-0.5">
                    <CancelledDeltaIcon className="w-3 h-3" />
                    <span>{cancelledDelta.text}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Filter Tabs Bar + Search & Filter Button */}
            <div data-tour="admin-orders-filters" className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Tab Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide py-1">
                {[
                  { name: 'All Orders', count: displayTotal },
                  { name: 'Pending', count: pendingCount },
                  { name: 'Processing', count: processingCount },
                  { name: 'Shipped', count: shippedCount },
                  { name: 'Delivered', count: deliveredCount },
                  { name: 'Cancelled', count: cancelledCount },
                ].map((tab) => (
                  <button
                    key={tab.name}
                    onClick={() => { setActiveTab(tab.name); setPage(1); }}
                    className={`cta-touch px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      activeTab === tab.name
                        ? 'bg-[#84CC16] text-black font-bold shadow-[0_0_16px_rgba(132,204,22,0.3)]'
                        : 'bg-white/5 text-neutral-300 border border-white/8 hover:border-[#84CC16]/35 hover:bg-[#84CC16]/10 hover:text-[#84CC16]'
                    }`}
                  >
                    {tab.name} ({tab.count})
                  </button>
                ))}
              </div>

              {/* Table Search & Filter Button */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-500" />
                  <input
                    type="text"
                    placeholder="Search order, customer, or product..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    className="w-full h-10 sm:h-9 pl-9 pr-3 rounded-lg bg-white/5 border border-white/10 text-base sm:text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#84CC16]/60 focus:ring-1 focus:ring-[#84CC16]/30"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
                    setPage(1);
                  }}
                  aria-label={`Sort orders (${direction === 'desc' ? 'newest first' : 'oldest first'})`}
                  className="cta-base cta-touch flex shrink-0 items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-xs font-medium text-neutral-300 hover:border-[#84CC16]/35 hover:bg-[#84CC16]/10 hover:text-[#84CC16] transition-colors"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>{direction === 'desc' ? 'Newest' : 'Oldest'}</span>
                </button>
              </div>
            </div>

            {/* Orders Table */}
            <div data-tour="admin-orders-table" className="rounded-2xl bg-[#0b0b0b] border border-white/8 overflow-hidden">
              <div className="overflow-x-auto" data-lenis-prevent="true">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.02] border-b border-white/8 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    <tr>
                      <th className="py-3.5 pl-4 pr-2 w-10">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAll}
                          aria-label="Select all visible orders"
                          className="rounded border-white/20 bg-white/5 accent-[#84CC16] focus:ring-0"
                        />
                      </th>
                      <th className="py-3.5 px-3">Order #</th>
                      <th className="py-3.5 px-3">Customer</th>
                      <th className="py-3.5 px-3">Items</th>
                      <th className="py-3.5 px-3">Total</th>
                      <th className="py-3.5 px-3">Payment</th>
                      <th className="py-3.5 px-3">Status</th>
                      <th className="py-3.5 px-3">Date & Time</th>
                      <th className="py-3.5 pr-4 pl-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {loading && orderList.length === 0 && (
                      <AdminTableSkeletonRows rows={6} cols={9} />
                    )}
                    {filteredOrders.map((order) => {
                      const isSelected = activeOrder.id === order.id;
                      return (
                        <tr
                          key={order.id}
                          onClick={() => {
                            setSelectedOrder(order);
                            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                              setDetailSheetOpen(true);
                            }
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-[#84CC16]/10' : 'hover:bg-white/[0.02]'
                          }`}
                        >
                          <td className="py-3.5 pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={!!selectedCheckboxes[order.id]}
                              onChange={() => toggleCheckbox(order.id)}
                              className="rounded border-white/20 bg-white/5 accent-[#84CC16] focus:ring-0"
                            />
                          </td>
                          <td className="py-3.5 px-3 font-bold text-[#84CC16] whitespace-nowrap">
                            #{order.id}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-[#84CC16]/20 border border-[#84CC16]/30 text-[#84CC16] flex items-center justify-center font-bold text-xs flex-shrink-0">
                                {order.customer.charAt(0)}
                              </div>
                              <div>
                                <p className="font-semibold text-white">{order.customer}</p>
                                <p className="text-[10px] text-neutral-500">{order.phone}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <div className="flex -space-x-1.5">
                                <div className="w-4 h-6 rounded bg-[#84CC16]/40 border border-[#84CC16]/80" />
                                <div className="w-4 h-6 rounded bg-[#22C55E]/40 border border-[#22C55E]/80" />
                                <div className="w-4 h-6 rounded bg-[#84CC16]/30 border border-[#84CC16]/70" />
                              </div>
                              <span className="text-[11px] text-neutral-400">{order.items} items</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 font-bold text-white whitespace-nowrap">
                            {formatCurrency(order.total)}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5 text-neutral-300">
                              {order.payment?.toLowerCase().includes('card') ? (
                                <CreditCard className="w-3.5 h-3.5 text-[#84CC16]" />
                              ) : (
                                <Smartphone className="w-3.5 h-3.5 text-[#22C55E]" />
                              )}
                              <span>{order.payment}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getOrderStatusBadgeClass(order.status)}`}
                            >
                              {order.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <p className="text-white">{order.createdAt ? formatDate(order.createdAt) : order.date || '—'}</p>
                            <p className="text-[10px] text-neutral-500">{order.time}</p>
                          </td>
                          <td className="py-3.5 pr-4 pl-2 text-right" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  aria-label={`Order actions for #${order.orderNumber || order.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="cta-base cta-touch h-9 w-9 rounded-lg text-neutral-400 hover:bg-white/10 hover:text-white inline-flex items-center justify-center"
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="w-48 border-white/10 bg-[#121216] text-white"
                              >
                                <DropdownMenuLabel className="text-[11px] font-semibold text-neutral-400">
                                  Order #{order.orderNumber || order.id}
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator className="bg-white/10" />
                                <DropdownMenuItem
                                  onSelect={() => {
                                    setSelectedOrder(order);
                                    setDetailSheetOpen(true);
                                  }}
                                  className="gap-2 text-xs focus:bg-white/10 focus:text-white cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 text-[#84CC16]" />
                                  <span>View Details</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onSelect={() => openEditOrderModal(order)}
                                  className="gap-2 text-xs focus:bg-white/10 focus:text-white cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5 text-[#22C55E]" />
                                  <span>Edit Order</span>
                                </DropdownMenuItem>
                                {statusTransitions[order.status]
                                  .filter((next) => next !== 'Cancelled')
                                  .map((next) => (
                                    <DropdownMenuItem
                                      key={next}
                                      disabled={updatingStatus}
                                      onSelect={() => void performStatusUpdate(order, next)}
                                      className="gap-2 text-xs focus:bg-white/10 focus:text-white cursor-pointer"
                                    >
                                      {next === 'Processing' ? (
                                        <Package className="w-3.5 h-3.5 text-[#84CC16]" />
                                      ) : next === 'Shipped' ? (
                                        <Truck className="w-3.5 h-3.5 text-[#22C55E]" />
                                      ) : (
                                        <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" />
                                      )}
                                      <span>Mark as {next}</span>
                                    </DropdownMenuItem>
                                  ))}
                                {statusTransitions[order.status].includes('Cancelled') && (
                                  <DropdownMenuItem
                                    disabled={updatingStatus}
                                    onSelect={() => setConfirmCancelOrder(order)}
                                    className="gap-2 text-xs text-amber-300 focus:bg-amber-500/15 focus:text-amber-200 cursor-pointer"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>Cancel Order</span>
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuSeparator className="bg-white/10" />
                                <DropdownMenuItem
                                  onSelect={() => setConfirmDeleteIdentifiers([order.orderNumber || order.id])}
                                  className="gap-2 text-xs text-red-300 focus:bg-red-500/15 focus:text-red-200 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete Order</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-white/8 text-xs text-neutral-400">
                <div className="flex items-center gap-3">
                  <span>Showing {showingFrom}-{showingTo} of {tableTotal} orders</span>
                  {selectedCount > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-2 rounded-full border border-[#84CC16]/30 bg-[#84CC16]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#84CC16]">
                        {selectedCount} selected
                        <button
                          type="button"
                          onClick={() => setSelectedCheckboxes({})}
                          className="text-neutral-300 hover:text-white underline"
                        >
                          Clear
                        </button>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const ids = Object.entries(selectedCheckboxes)
                            .filter(([, checked]) => checked)
                            .map(([id]) => id);
                          if (ids.length > 0) setConfirmDeleteIdentifiers(ids);
                        }}
                        className="cta-base inline-flex items-center gap-1.5 rounded-full border border-red-400/30 bg-red-500/15 px-3 py-1 text-[11px] font-semibold text-red-200 hover:bg-red-500/25"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete selected</span>
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous page"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={page === 1}
                    className={`cta-base cta-touch h-9 w-9 rounded-lg hover:bg-white/5 text-neutral-400 transition-colors ${page === 1 ? 'opacity-40 cursor-not-allowed' : 'hover:text-white'}`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {visiblePages.map((pageNumber) => (
                    <button
                      type="button"
                      key={pageNumber}
                      aria-label={`Page ${pageNumber}`}
                      aria-current={page === pageNumber ? 'page' : undefined}
                      onClick={() => setPage(pageNumber)}
                      className={`cta-base cta-touch h-9 min-w-[36px] px-2 rounded-lg flex items-center justify-center text-xs transition-colors ${
                        page === pageNumber ? 'bg-[#84CC16] text-black font-bold shadow-[0_0_12px_rgba(132,204,22,0.3)]' : 'hover:bg-white/5 text-neutral-400'
                      }`}
                    >
                      {pageNumber}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-label="Next page"
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                    disabled={page >= totalPages}
                    className={`cta-base cta-touch h-9 w-9 rounded-lg hover:bg-white/5 text-neutral-400 transition-colors ${page >= totalPages ? 'opacity-40 cursor-not-allowed' : 'hover:text-white'}`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </main>

          {/* Right Panel: Order Details */}
          <aside
            data-lenis-prevent="true"
            className="hidden xl:flex w-80 2xl:w-96 shrink-0 bg-[#0c0c0c] border-l border-white/8 p-5 2xl:p-6 flex-col justify-between overflow-y-auto"
          >
            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">Order Details</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getOrderStatusBadgeClass(activeOrder.status)}`}>
                      {activeOrder.status}
                    </span>
                    <span className="text-[11px] text-neutral-400">
                      {activeOrder.createdAt ? formatDate(activeOrder.createdAt) : activeOrder.date || '—'} • {activeOrder.time || '—'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-mono font-bold text-[#84CC16] bg-[#84CC16]/10 border border-[#84CC16]/25 px-2 py-0.5 rounded">
                    #{activeOrder.orderNumber || activeOrder.id || '—'}
                  </span>
                  {activeOrder.id && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditOrderModal(activeOrder)}
                        aria-label={`Edit order #${activeOrder.orderNumber || activeOrder.id}`}
                        className="cta-base h-8 w-8 rounded-lg border border-white/10 bg-white/5 text-neutral-300 hover:border-[#84CC16]/40 hover:text-white inline-flex items-center justify-center"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteIdentifiers([activeOrder.orderNumber || activeOrder.id])}
                        aria-label={`Delete order #${activeOrder.orderNumber || activeOrder.id}`}
                        className="cta-base h-8 w-8 rounded-lg border border-red-400/20 bg-red-500/10 text-red-200 hover:bg-red-500/25 inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Customer Box with WhatsApp Chat button */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#84CC16] to-[#22C55E] text-black font-extrabold flex items-center justify-center text-sm">
                    {activeOrder.customer.charAt(0)}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">{activeOrder.customer}</p>
                    <p className="text-[10px] text-neutral-400">{activeOrder.phone}</p>
                  </div>
                </div>
                <a
                  href={`https://wa.me/${activeOrder.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                    `Hello ${activeOrder.customer}! This is BRIELLE JUICI PRESS regarding your order #${activeOrder.id}.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1 rounded-lg bg-[#22C55E]/20 hover:bg-[#22C55E]/30 border border-[#22C55E]/35 text-[#22C55E] text-xs font-semibold flex items-center gap-1 transition-colors"
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>Chat</span>
                </a>
              </div>

              {/* Order Items */}
              <div className="space-y-3">
                <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
                  Order Items ({activeOrder.itemDetails?.length || activeOrder.items})
                </p>

                <div className="space-y-2.5">
                  {activeOrder.itemDetails && activeOrder.itemDetails.length > 0 ? (
                    activeOrder.itemDetails.map((item: OrderItemDetail, idx: number) => (
                      <div key={idx} className="flex items-center justify-between text-xs py-1">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg overflow-hidden bg-white/5 border border-white/10 relative flex-shrink-0 flex items-center justify-center">
                            {item.img ? (
                              <Image
                                src={item.img}
                                alt={item.name}
                                fill
                                sizes="32px"
                                className="object-cover"
                              />
                            ) : (
                              <Package className="w-3.5 h-3.5 text-neutral-400" />
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-white">{item.name}</p>
                            <p className="text-[10px] text-neutral-400">
                              {item.qty} × {formatCurrency(item.price ?? 0)}
                            </p>
                          </div>
                        </div>
                        <span className="font-bold text-white">
                          {formatCurrency((item.qty || 1) * (item.price || 0))}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[11px] text-neutral-500">No item details available.</p>
                  )}
                </div>
              </div>

              {/* Subtotal, Fee, Total */}
              <div className="pt-3 border-t border-white/8 space-y-1.5 text-xs">
                <div className="flex justify-between text-neutral-400">
                  <span>Subtotal</span>
                  <span className="text-white">{formatCurrency(activeOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-neutral-400">
                  <span>Delivery Fee</span>
                  <span className="text-white">{formatCurrency(activeOrder.deliveryFee)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm text-white pt-1 border-t border-white/5">
                  <span>Total</span>
                  <span className="text-[#84CC16]">{formatCurrency(activeOrder.total ?? 0)}</span>
                </div>
              </div>

              {/* Payment Method */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  Payment Method
                </p>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 text-xs">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#84CC16]" />
                    <span className="text-white">
                      {activeOrder.payment} {activeOrder.cardLast4 ? `(**** ${activeOrder.cardLast4})` : ''}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      ['paid', 'successful'].includes(activeOrder.paymentStatus.toLowerCase())
                        ? 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/35'
                        : 'bg-[#84CC16]/15 text-[#84CC16] border-[#84CC16]/30'
                    }`}
                  >
                    {activeOrder.paymentStatus
                      ? activeOrder.paymentStatus.charAt(0).toUpperCase() + activeOrder.paymentStatus.slice(1)
                      : 'Pending'}
                  </span>
                </div>
              </div>

              {/* Delivery Address */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  Delivery Address
                </p>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 text-xs text-neutral-300">
                  <span className="truncate max-w-[200px]">{activeOrder.address}{activeOrder.area ? `, ${activeOrder.area}` : ''}</span>
                  <button onClick={copyAddress} className="text-neutral-500 hover:text-white" title="Copy Address">
                    {copied ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* 3 Action Buttons (Image 2) */}
            <div className="pt-6 space-y-2">
              {selectedOrder && nextStatus && (
                <button
                  type="button"
                  onClick={() => void updateStatus(nextStatus)}
                  disabled={updatingStatus}
                  aria-busy={updatingStatus || undefined}
                  className="cta-base cta-touch w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#84CC16] to-[#22C55E] hover:brightness-110 text-black font-bold text-xs shadow-[0_0_18px_rgba(132,204,22,0.32)] transition-all"
                >
                  <NextStatusIcon className="w-4 h-4" />
                  <span>{updatingStatus ? 'Updating...' : nextStatusLabel}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="cta-base cta-touch w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold text-xs"
              >
                <Printer className="w-4 h-4" />
                <span>Print Invoice</span>
              </button>

              {selectedOrder && canCancel && (
                <button
                  type="button"
                  onClick={() => void updateStatus('Cancelled')}
                  disabled={updatingStatus}
                  className="cta-base cta-touch w-full py-2.5 px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/25 text-red-100 font-semibold text-xs"
                >
                  <Ban className="w-4 h-4" />
                  <span>Cancel Order</span>
                </button>
              )}
            </div>
          </aside>
        </div>

        <Sheet open={detailSheetOpen} onOpenChange={setDetailSheetOpen}>
          <SheetContent side="right" data-lenis-prevent="true" className="w-[min(88vw,24rem)] max-w-sm sm:max-w-sm overflow-y-auto bg-[#0c0c0c] border-l border-white/10 p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] xl:hidden">
            <SheetHeader className="text-left pb-4 pr-10">
              <SheetTitle className="break-all">Order Details #{activeOrder.orderNumber || activeOrder.id}</SheetTitle>
              <SheetDescription>
                {activeOrder.status} • {activeOrder.createdAt ? formatDate(activeOrder.createdAt) : activeOrder.date || '—'}
              </SheetDescription>
            </SheetHeader>
            {activeOrder.id && (
              <div className="mb-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDetailSheetOpen(false);
                    openEditOrderModal(activeOrder);
                  }}
                  className="cta-base cta-touch flex-1 h-9 rounded-xl border border-[#84CC16]/35 bg-[#84CC16]/10 px-3 text-xs font-semibold text-[#84CC16] hover:bg-[#84CC16]/20"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Order</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetailSheetOpen(false);
                    setConfirmDeleteIdentifiers([activeOrder.orderNumber || activeOrder.id]);
                  }}
                  className="cta-base cta-touch h-9 rounded-xl border border-red-400/25 bg-red-500/15 px-3 text-xs font-semibold text-red-200 hover:bg-red-500/25"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            )}
            {selectedOrder && (
              <div className="space-y-5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-white/5 border border-white/5">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-white truncate">{activeOrder.customer}</p>
                    <p className="text-[11px] text-neutral-400">{activeOrder.phone}</p>
                  </div>
                  <a
                    href={`https://wa.me/${activeOrder.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                      `Hello ${activeOrder.customer}! This is BRIELLE JUICI PRESS regarding your order #${activeOrder.id}.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="cta-nav cta-touch shrink-0 px-3 py-1.5 rounded-lg bg-[#22C55E]/20 hover:bg-[#22C55E]/30 border border-[#22C55E]/35 text-[#22C55E] text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <MessageSquare className="w-3 h-3" />
                    Chat
                  </a>
                </div>
                <div className="space-y-2">
                  <p className="font-bold text-neutral-400 uppercase tracking-wider">Items</p>
                  {(activeOrder.itemDetails ?? []).map((item, idx) => (
                    <div key={idx} className="flex justify-between gap-2 py-1 border-b border-white/5">
                      <span className="min-w-0 text-white break-words">{item.qty}x {item.name}</span>
                      <span className="shrink-0 font-bold text-white">{formatCurrency((item.qty || 1) * (item.price || 0))}</span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 font-bold text-sm text-white">
                    <span>Total</span>
                    <span className="text-[#84CC16]">{formatCurrency(activeOrder.total ?? 0)}</span>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5 text-neutral-300 flex items-center justify-between gap-2">
                  <span className="min-w-0 flex-1 break-words">{activeOrder.address}{activeOrder.area ? `, ${activeOrder.area}` : ''}</span>
                  <button onClick={copyAddress} className="cta-base cta-touch h-9 w-9 shrink-0 rounded-lg text-neutral-400 hover:bg-white/5 hover:text-white" aria-label="Copy address">
                    {copied ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="space-y-2 pt-2">
                  {nextStatus && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(nextStatus)}
                      disabled={updatingStatus}
                      aria-busy={updatingStatus || undefined}
                      className="cta-base cta-touch w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#84CC16] to-[#22C55E] hover:brightness-110 text-black font-bold text-xs shadow-[0_0_16px_rgba(132,204,22,0.3)]"
                    >
                      <NextStatusIcon className="w-4 h-4" />
                      <span>{updatingStatus ? 'Updating...' : nextStatusLabel}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="cta-base cta-touch w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold text-xs"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Invoice</span>
                  </button>
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => void updateStatus('Cancelled')}
                      disabled={updatingStatus}
                      className="cta-base cta-touch w-full py-2.5 px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/25 text-red-100 font-semibold text-xs"
                    >
                      <Ban className="w-4 h-4" />
                      <span>Cancel Order</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </SheetContent>
        </Sheet>

        <AdminConfirmDialog
          open={confirmCancelOrder !== null}
          onOpenChange={(open) => {
            if (!open && !updatingStatus) setConfirmCancelOrder(null);
          }}
          title={
            confirmCancelOrder
              ? `Cancel order #${confirmCancelOrder.orderNumber || confirmCancelOrder.id}?`
              : 'Cancel order?'
          }
          description="This transitions the order to Cancelled and notifies downstream fulfilment workflows. Completed payments remain recorded for financial reconciliation."
          confirmLabel="Cancel Order"
          busy={updatingStatus}
          onConfirm={() =>
            confirmCancelOrder ? performStatusUpdate(confirmCancelOrder, 'Cancelled') : Promise.resolve()
          }
        />

        <AdminConfirmDialog
          open={confirmDeleteIdentifiers !== null && confirmDeleteIdentifiers.length > 0}
          onOpenChange={(open) => {
            if (!open && !deletingOrders) setConfirmDeleteIdentifiers(null);
          }}
          title={
            confirmDeleteIdentifiers && confirmDeleteIdentifiers.length > 1
              ? `Delete ${confirmDeleteIdentifiers.length} selected orders?`
              : `Delete order #${confirmDeleteIdentifiers?.[0] || ''}?`
          }
          description="This permanently removes the selected order(s), associated order items, and manual payment records, and restores deducted inventory stock for active items."
          confirmLabel={
            confirmDeleteIdentifiers && confirmDeleteIdentifiers.length > 1
              ? `Delete ${confirmDeleteIdentifiers.length} Orders`
              : 'Delete Order'
          }
          busy={deletingOrders}
          onConfirm={() =>
            confirmDeleteIdentifiers ? performDeleteOrders(confirmDeleteIdentifiers) : Promise.resolve()
          }
        />

        <OrderFormDialog
          open={orderModalMode !== null}
          mode={orderModalMode === 'edit' ? 'edit' : 'create'}
          initialOrder={editingOrder}
          onOpenChange={(open) => {
            if (!open) {
              setOrderModalMode(null);
              setEditingOrder(null);
            }
          }}
          onSuccess={() => {
            setReloadNonce((n) => n + 1);
            refreshAnalytics();
          }}
          onRequireReauth={(label, retry) => {
            reauth.promptReauth(label, retry);
          }}
        />

        <AdminReauthDialog {...reauth.dialogProps} />
    </AdminPageShell>
  );
}
