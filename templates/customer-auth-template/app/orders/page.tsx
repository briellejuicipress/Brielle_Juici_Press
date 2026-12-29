'use client';

export const dynamic = 'force-dynamic';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Navbar } from '@/components/marketing/Navbar';
import { CancelOrderButton } from '@/components/customer/CancelOrderButton';
import { OrderStatusSummary } from '@/components/customer/OrderStatusSummary';
import { ChevronRight, Loader2, ShoppingBag, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Reveal } from '@/components/motion/Reveal';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { useCustomerOrderSummary } from '@/hooks/use-customer-order-summary';

type CustomerOrder = {
  id: string;
  orderNumber: string;
  customer: string;
  customerId: string | null;
  status: 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
  items: number;
  total: number;
  address: string;
  area: string;
  date: string;
  time: string;
};

export default function CustomerOrdersPage() {
  const searchParams = useSearchParams();
  const paymentCallback = searchParams.get('payment');
  const { summary, revision, refresh } = useCustomerOrderSummary();
  const [orders, setOrders] = React.useState<CustomerOrder[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [statusMessage, setStatusMessage] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'All' | 'Active' | 'Delivered' | 'Cancelled'>('All');

  React.useEffect(() => {
    if (
      paymentCallback !== 'cancelled' &&
      paymentCallback !== 'failed' &&
      paymentCallback !== 'success'
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (paymentCallback === 'cancelled') {
        setStatusMessage('Payment was cancelled before completion. Open your order receipt to retry.');
      } else if (paymentCallback === 'failed') {
        setStatusMessage('Payment did not succeed. Open your order receipt to try again.');
      } else if (paymentCallback === 'success') {
        setStatusMessage('Payment verified successfully.');
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [paymentCallback]);

  const loadOrders = React.useCallback(async (signal?: AbortSignal) => {
    setError('');
    try {
      const res = await fetch('/api/orders?mine=true', { signal });
      const data = (await res.json()) as { orders?: CustomerOrder[]; error?: string };
      if (signal?.aborted) return;
      if (!res.ok) throw new Error(data.error || 'Unable to load your orders');
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch (err) {
      if (signal?.aborted) return;
      setError(err instanceof Error ? err.message : 'Unable to load your orders');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadOrders(controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [revision, loadOrders]);

  const filteredOrders = React.useMemo(() => {
    if (statusFilter === 'Active') {
      return orders.filter((o) => o.status === 'Pending' || o.status === 'Processing' || o.status === 'Shipped');
    }
    if (statusFilter === 'Delivered') return orders.filter((o) => o.status === 'Delivered');
    if (statusFilter === 'Cancelled') return orders.filter((o) => o.status === 'Cancelled');
    return orders;
  }, [orders, statusFilter]);

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 pb-[calc(6.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
        <Reveal>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#84CC16]">
            Account History
          </span>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">My Juice Orders</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Track past cold-pressed juice deliveries and reorder your favorites.
          </p>
        </Reveal>

        <div data-tour="orders-summary">
          <OrderStatusSummary summary={summary} />
        </div>

        {statusMessage && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#22C55E]/30 bg-[#22C55E]/10 px-4 py-3 text-xs text-white">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />
              {statusMessage}
            </span>
            <button
              type="button"
              onClick={() => setStatusMessage('')}
              className="cta-base cta-touch shrink-0 px-2 text-neutral-400 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading && (
          <div aria-busy="true" className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-neutral-400">
              <Loader2 className="h-4 w-4 animate-spin text-[#84CC16]" />
              <span>Loading your orders&hellip;</span>
            </div>
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="skeleton-shimmer h-28 rounded-3xl border border-white/8" />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-white/8 bg-[#0b0b0b] p-12 text-center">
            <AlertCircle className="h-8 w-8 text-neutral-500" />
            <p className="text-sm text-neutral-400">{error}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadOrders();
              }}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-white hover:bg-white/10"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-white/8 bg-[#0b0b0b] p-12 text-center">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center text-neutral-400 mb-1 animate-breathe">
              <ShoppingBag className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold text-white">No Orders Yet</h2>
            <p className="text-sm text-neutral-400 max-w-sm">
              Your cold-pressed juice orders will appear here once you check out.
            </p>
            <Link
              href="/menu"
              className="shine press px-6 py-3 rounded-full bg-gradient-to-r from-[#84CC16] to-[#22C55E] text-black font-bold text-sm hover:brightness-110 transition-all shadow-[0_0_20px_rgba(132,204,22,0.3)]"
            >
              Explore Juices Menu
            </Link>
          </div>
        )}

        {!loading && !error && orders.length > 0 && (
          <div
            data-tour="orders-filter"
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filter orders by status"
          >
            {(['All', 'Active', 'Delivered', 'Cancelled'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`cta-touch rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                  statusFilter === tab
                    ? 'bg-[#84CC16] text-black font-bold shadow-[0_0_14px_rgba(132,204,22,0.3)]'
                    : 'border border-white/10 bg-white/5 text-neutral-300 hover:border-[#84CC16]/35 hover:bg-[#84CC16]/10 hover:text-[#84CC16]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        )}

        <div data-tour="orders-list" className="space-y-4">
          {!loading && !error && orders.length > 0 && filteredOrders.length === 0 && (
            <div className="rounded-3xl border border-white/8 bg-[#0b0b0b] p-8 text-center text-sm text-neutral-400">
              No orders match the {statusFilter.toLowerCase()} filter.
            </div>
          )}

          {filteredOrders.map((order, index) => (
            <Reveal key={order.id} delay={index * 60}>
              <SpotlightCard className="group rounded-3xl border border-white/8 bg-[#0b0b0b] p-5 sm:p-6 transition-all duration-500 hover:-translate-y-1 hover:border-[#84CC16]/35 hover:shadow-[0_24px_48px_-30px_rgba(0,0,0,0.95)]">
                <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                  <span className="break-all font-mono text-sm font-bold text-[#84CC16]">#{order.id}</span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      order.status === 'Delivered'
                        ? 'border border-[#22C55E]/40 bg-[#22C55E]/15 text-[#22C55E]'
                        : order.status === 'Cancelled'
                          ? 'border border-red-400/25 bg-red-500/10 text-red-300'
                          : 'border border-[#84CC16]/35 bg-[#84CC16]/15 text-[#84CC16]'
                    }`}
                  >
                    {order.status}
                  </span>
                  <span className="text-xs text-neutral-500">
                    {order.date} • {order.time}
                  </span>
                </div>

                <p className="text-sm font-semibold text-white">
                  {order.items} Cold-Pressed Juice Bottles
                </p>
                <p className="break-words text-xs text-neutral-400">Delivered to: {order.address}{order.area ? `, ${order.area}` : ''}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/5 pt-3 md:justify-end md:gap-6 md:border-t-0 md:pt-0">
                <div className="text-left md:text-right">
                  <p className="text-xs text-neutral-400">Total</p>
                  <p className="text-lg font-black text-[#84CC16] transition-colors duration-300 group-hover:text-[#22C55E]">
                    GH₵ {order.total.toFixed(2)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {(order.status === 'Pending' || order.status === 'Processing') && (
                    <CancelOrderButton
                      orderId={order.id}
                      onCancelled={() => {
                        setOrders((current) =>
                          current.map((item) =>
                            item.id === order.id ? { ...item, status: 'Cancelled' } : item
                          )
                        );
                        setStatusMessage(`Order #${order.orderNumber || order.id} cancelled.`);
                        void refresh().catch(() => undefined);
                      }}
                    />
                  )}
                  <Link
                    href={`/orders/${order.orderNumber || order.id}`}
                    className="cta-nav cta-touch flex items-center gap-1.5 rounded-xl border border-[#84CC16]/30 bg-[#84CC16]/10 px-3.5 py-2 text-xs font-bold text-[#84CC16] transition-all duration-300 hover:border-[#84CC16]/60 hover:bg-[#84CC16]/20"
                  >
                    <span>Track</span>
                  </Link>
                  <Link
                    href={`/checkout/confirmation/${order.id}`}
                    className="cta-nav cta-touch flex items-center gap-1.5 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/15 px-3.5 py-2 text-xs font-bold text-[#22C55E] transition-all duration-300 hover:border-[#22C55E]/60 hover:bg-[#22C55E]/25"
                  >
                    <span>Receipt</span>
                    <ChevronRight className="h-4 w-4 text-[#22C55E] transition-transform duration-300 group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
                </div>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </main>
    </div>
  );
}
