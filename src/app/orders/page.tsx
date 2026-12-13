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

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <Reveal>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-white">
            Account History
          </span>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">My Juice Orders</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Track past cold-pressed juice deliveries and reorder your favorites.
          </p>
        </Reveal>

        <OrderStatusSummary summary={summary} />

        {statusMessage && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-xs text-white">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {statusMessage}
            </span>
            <button
              type="button"
              onClick={() => setStatusMessage('')}
              className="text-neutral-400 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-white/8 bg-[#0b0b0b] p-12 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-white" />
            <p className="text-sm text-neutral-400">Loading your orders&hellip;</p>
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
              className="shine press px-6 py-3 rounded-full bg-white text-black font-bold text-sm hover:bg-neutral-300 transition-all"
            >
              Explore Juices Menu
            </Link>
          </div>
        )}

        <div className="space-y-4">
          {orders.map((order, index) => (
            <Reveal
              key={order.id}
              delay={index * 80}
              className="group flex flex-col justify-between gap-6 rounded-3xl border border-white/8 bg-[#0b0b0b] p-6 transition-all duration-500 hover:-translate-y-1 hover:border-white/30 hover:shadow-[0_24px_48px_-30px_rgba(0,0,0,0.95)] md:flex-row md:items-center"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm font-bold text-white">#{order.id}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      order.status === 'Delivered'
                        ? 'border border-white bg-white text-black'
                        : 'border border-white/20 bg-white/15 text-white'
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
                <p className="text-xs text-neutral-400">Delivered to: {order.address}{order.area ? `, ${order.area}` : ''}</p>
              </div>

              <div className="flex items-center justify-between gap-6 border-t border-white/5 pt-3 md:justify-end md:border-t-0 md:pt-0">
                <div className="text-right">
                  <p className="text-xs text-neutral-400">Total Paid</p>
                  <p className="text-lg font-black text-white transition-colors duration-300 group-hover:text-white">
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
                    href={`/checkout/confirmation/${order.id}`}
                    className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-neutral-200 transition-all duration-300 hover:border-white/30 hover:bg-white/10 hover:text-white active:scale-95"
                  >
                    <span>Receipt</span>
                    <ChevronRight className="h-4 w-4 text-neutral-500 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-white" />
                  </Link>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </main>
    </div>
  );
}
