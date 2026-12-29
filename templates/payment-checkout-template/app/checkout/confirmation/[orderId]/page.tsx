'use client';

export const dynamic = 'force-dynamic';

import * as React from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import {
  CheckCircle2, Clock, MessageSquare, ArrowRight, Copy, Check, Sparkles, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { Reveal } from '@/components/motion/Reveal';
import {
  isFailedDisplayStatus,
  isPendingDisplayStatus,
  isSettledDisplayStatus,
  normalizeDisplayPaymentStatus,
  paymentMethodFromDisplay,
} from '@/lib/payments/payment-view';
import { trackPurchaseOnce } from '@/lib/analytics/ga4';

type OrderItemDetail = { name: string; qty: number; price: number; img?: string };

type ApiOrder = {
  id: string;
  uuid?: string;
  orderNumber: string;
  customer: string;
  phone: string;
  address: string;
  area: string;
  total: number;
  subtotal: number;
  discount?: number;
  deliveryFee: number;
  payment: string;
  paymentMethod: string;
  paymentStatus: string;
  status: 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
  date: string;
  time: string;
  itemDetails: OrderItemDetail[];
};

type PaymentView = {
  reference: string;
  externalTransactionId?: string | null;
  financialTransactionId?: string | null;
  orderNumber: string;
  status: string;
  lifecycleState?: string;
  providerStatus: string | null;
  displayText: string | null;
  failureReason?: string | null;
  mode: 'sandbox' | 'production' | 'test' | 'live' | null;
  amountPesewas: number;
  currency: string;
  maskedPhoneNumber?: string | null;
  paidAt: string | null;
  completedAt?: string | null;
  lastVerifiedAt?: string | null;
  updatedAt: string | null;
};

const POLL_DELAYS = [3_000, 5_000, 8_000, 12_000, 18_000, 25_000, 30_000, 30_000];
const STORE_WHATSAPP_NUMBER = '233593953835';

export default function OrderConfirmationPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = params.orderId as string;
  const reference = searchParams.get('reference');
  const paymentNotice = searchParams.get('payment');

  const [copied, setCopied] = React.useState(false);
  const [order, setOrder] = React.useState<ApiOrder | null>(null);
  const [payment, setPayment] = React.useState<PaymentView | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [retrying, setRetrying] = React.useState(false);
  const [error, setError] = React.useState('');
  const [paymentError, setPaymentError] = React.useState('');
  const pollAttempt = React.useRef(0);

  const checkPayment = React.useCallback(
    async (mode: 'local' | 'verify' = 'local', signal?: AbortSignal, referenceOverride?: string) => {
      const targetRef = referenceOverride ?? reference;
      if (!targetRef) return;
      try {
        const endpoint =
          mode === 'verify'
            ? `/api/payments/verify?reference=${encodeURIComponent(targetRef)}`
            : `/api/payments/status/${encodeURIComponent(targetRef)}`;
        const response = await fetch(endpoint, { signal });
        const data = (await response.json()) as { payment?: PaymentView; error?: string };
        if (signal?.aborted || !data.payment) return;
        const nextStatus = normalizeDisplayPaymentStatus(data.payment.status);
        setPayment({
          ...data.payment,
          status: nextStatus,
        });
        setPaymentError('');
        if (nextStatus === 'successful') {
          const orderRes = await fetch(`/api/orders?id=${encodeURIComponent(orderId)}`, { signal });
          if (orderRes.ok && !signal?.aborted) {
            const orderData = (await orderRes.json()) as { order?: ApiOrder };
            if (orderData.order) setOrder(orderData.order);
          }
        }
      } catch (err) {
        if (!signal?.aborted) setPaymentError(err instanceof Error ? err.message : 'Unable to check payment status');
      }
    },
    [reference, orderId]
  );

  React.useEffect(() => {
    const controller = new AbortController();

    const loadOrder = async () => {
      try {
        const res = await fetch(`/api/orders?id=${encodeURIComponent(orderId)}`, { signal: controller.signal });
        const data = (await res.json()) as { order?: ApiOrder; error?: string };
        if (controller.signal.aborted) return;
        if (!res.ok || !data.order) throw new Error(data.error || 'Order not found');
        setOrder(data.order);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to load this order');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void loadOrder();
    if (reference) {
      const timer = window.setTimeout(() => void checkPayment('verify', controller.signal), 0);
      return () => {
        window.clearTimeout(timer);
        controller.abort();
      };
    }
    return () => controller.abort();
  }, [orderId, reference, checkPayment]);

  React.useEffect(() => {
    if (!reference || !payment) return;
    if (isSettledDisplayStatus(payment.status) || isFailedDisplayStatus(payment.status)) return;
    if (pollAttempt.current >= POLL_DELAYS.length) return;

    const delay = POLL_DELAYS[pollAttempt.current];
    const timer = window.setTimeout(() => {
      pollAttempt.current += 1;
      void checkPayment('verify');
    }, delay);
    return () => window.clearTimeout(timer);
  }, [reference, payment, checkPayment]);

  React.useEffect(() => {
    if (!order || order.status === 'Cancelled') return;
    const method = paymentMethodFromDisplay(order.paymentMethod || order.payment);
    const isCodOrder = method === 'cod' || method === 'cash' || method === 'Cash on Delivery';
    const currentStatus = normalizeDisplayPaymentStatus(payment?.status ?? order.paymentStatus);
    const isPaidOrder = currentStatus === 'successful';
    if (!isPaidOrder && !isCodOrder) return;

    trackPurchaseOnce({
      transactionId: order.orderNumber,
      value: order.total,
      shipping: order.deliveryFee,
      paymentType: isPaidOrder ? 'mtn_momo' : 'cash_on_delivery',
      items: order.itemDetails.map((detail, idx) => ({
        id: `${order.orderNumber}-${idx + 1}`,
        name: detail.name,
        price: detail.price,
        quantity: detail.qty,
      })),
    });
  }, [order, payment]);

  const retryPayment = async () => {
    if (!order) return;
    setRetrying(true);
    setPaymentError('');
    try {
      const method = paymentMethodFromDisplay(order.paymentMethod || order.payment);
      if (method === 'cod' || method === 'cash') {
        setPaymentError('Cash orders do not require an online payment retry.');
        return;
      }

      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `pay-${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const res = await fetch('/api/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.uuid ?? order.id,
          channel: 'mobile_money',
          method: 'mtn_momo',
          phone: order.phone,
          idempotencyKey,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        payment?: { reference: string; displayText?: string; status?: string };
        error?: string;
      };
      if (!res.ok || !data.success || !data.payment) throw new Error(data.error || 'Payment could not be restarted');

      pollAttempt.current = 0;
      router.replace(`/checkout/confirmation/${order.id}?reference=${encodeURIComponent(data.payment.reference)}`);
      await checkPayment('verify', undefined, data.payment.reference);
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Unable to restart payment');
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050508] text-white">
        <Navbar />
        <main aria-busy="true" className="mx-auto max-w-4xl space-y-6 px-4 py-12 pb-[calc(6.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
          <div className="flex flex-col items-center justify-center gap-3 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white animate-breathe">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <p className="text-sm text-neutral-400">Loading your order receipt&hellip;</p>
          </div>
          <div className="skeleton-shimmer h-36 rounded-3xl border border-white/8" />
          <div className="skeleton-shimmer h-52 rounded-3xl border border-white/8" />
        </main>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#050508] text-white">
        <Navbar />
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
          <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-neutral-400 animate-breathe">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-white">Order Not Found</h1>
          <p className="text-sm text-neutral-400 max-w-sm">{error || 'We could not find this order.'}</p>
          <Link
            href="/orders"
            className="shine press px-6 py-3 rounded-full bg-white text-black font-bold text-sm hover:bg-neutral-300 transition-all"
          >
            Back to My Orders
          </Link>
        </div>
      </div>
    );
  }

  const orderMethod = paymentMethodFromDisplay(order.paymentMethod || order.payment);
  const isCod = orderMethod === 'cod' || orderMethod === 'cash' || orderMethod === 'Cash on Delivery';
  const effectiveStatus = normalizeDisplayPaymentStatus(payment?.status ?? order.paymentStatus);
  const isPaid = effectiveStatus === 'successful';
  const isReversed = effectiveStatus === 'reversed' || effectiveStatus === 'refunded';
  const isCancelled = effectiveStatus === 'cancelled';
  const isExpired = effectiveStatus === 'expired';
  const isFailed = isFailedDisplayStatus(effectiveStatus);
  const isPending = (isPendingDisplayStatus(effectiveStatus) || !payment) && !isFailed && !isReversed && !isPaid;
  const paymentConfirmed = isPaid || isCod;

  const headerLabel = isPaid
    ? 'PAYMENT SUCCESSFUL'
    : isCod
    ? 'PAY ON DELIVERY'
    : isReversed
    ? 'PAYMENT REVERSED'
    : isCancelled
    ? 'PAYMENT CANCELLED'
    : isExpired
    ? 'PAYMENT EXPIRED'
    : isFailed
    ? 'PAYMENT FAILED'
    : effectiveStatus === 'unknown' || effectiveStatus === 'requires_reconciliation'
    ? 'PAYMENT VERIFICATION PENDING'
    : 'AWAITING MOBILE MONEY APPROVAL';

  const headerTitle = isPaid
    ? 'Order Confirmed!'
    : isCod
    ? 'Order Placed!'
    : isReversed
    ? 'Payment Reversed'
    : isCancelled
    ? 'Payment Cancelled'
    : isExpired
    ? 'Approval Timed Out'
    : isFailed
    ? 'Payment Not Completed'
    : 'Approve Your MTN MoMo Request';

  const headerDescription = isPaid
    ? `Thank you, ${order.customer}! Your MTN Mobile Money payment was verified and your bottles are being freshly cold-pressed in our Accra kitchen.`
    : isCod
    ? `Thank you, ${order.customer}! Pay the rider when your chilled bottles arrive.`
    : isReversed
    ? 'This payment was reversed or refunded. Contact support if you need help.'
    : isFailed
    ? payment?.failureReason || 'This MTN Mobile Money payment was not completed. No charge was settled and you can safely retry below.'
    : payment?.displayText ||
      'Check your phone and approve the MTN Mobile Money payment request. This page verifies directly with MTN until confirmed.';

  const completedSteps = paymentConfirmed
    ? order.status === 'Delivered'
      ? 4
      : order.status === 'Shipped'
      ? 3
      : order.status === 'Processing'
      ? 2
      : 1
    : 0;

  const copyOrderId = () => {
    navigator.clipboard.writeText(order.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const whatsappMessage = encodeURIComponent(
    `Hello BRIELLE JUICI PRESS! I placed order #${order.orderNumber} for delivery to ${order.address}. Payment status: ${effectiveStatus}. Please confirm when the rider is dispatched! Thanks!`
  );

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 pb-[calc(6.75rem+env(safe-area-inset-bottom))] space-y-8 md:pb-12">
        <Reveal className="text-center space-y-3">
          <div
            className={`w-16 h-16 rounded-full border flex items-center justify-center mx-auto animate-breathe ${
              isPaid || isCod
                ? 'bg-white/10 border-white/30 text-white shadow-[0_0_30px_rgba(255,255,255,0.3)]'
                : isFailed || isReversed
                ? 'bg-red-500/10 border-red-500/30 text-red-200'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
            }`}
          >
            {isPaid || isCod ? (
              <CheckCircle2 className="w-8 h-8 animate-hit-pop" />
            ) : isPending && !isFailed ? (
              <Loader2 className="w-8 h-8 animate-spin" />
            ) : (
              <AlertCircle className="w-8 h-8" />
            )}
          </div>

          <span className="text-white text-xs font-bold tracking-[0.2em] uppercase">{headerLabel}</span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">{headerTitle}</h1>
          <p className="text-sm text-neutral-400 max-w-md mx-auto">{headerDescription}</p>

          {payment && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2 max-w-full">
              <span className="max-w-full break-all px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-mono font-bold text-white">
                {payment.reference}
              </span>
              {payment.financialTransactionId && (
                <span className="max-w-full break-all px-3 py-1.5 rounded-full bg-lime-500/15 border border-lime-500/30 text-[11px] font-mono text-lime-200">
                  MTN TX #{payment.financialTransactionId}
                </span>
              )}
              <span className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] text-neutral-300">
                {payment.mode === 'production' || payment.mode === 'live' ? 'Production' : 'Sandbox'} mode
              </span>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-center gap-2 max-w-full">
            <span className="max-w-full break-all px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-mono font-bold text-white">
              #{order.orderNumber}
            </span>
            <button
              onClick={copyOrderId}
              aria-label="Copy Order ID"
              className="cta-base cta-touch inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
              title="Copy Order ID"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white" />
                  <span className="text-[11px] font-semibold text-white">Copied</span>
                </>
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {(paymentError || paymentNotice === 'init_failed') && !isPaid && !isCod && (
            <div className="max-w-md mx-auto p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-200 text-xs flex flex-col gap-3">
              <span className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                {paymentError || 'Payment could not be started. No money has been charged.'}
              </span>
              <button
                onClick={() => void retryPayment()}
                disabled={retrying}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-white text-black text-xs font-bold disabled:opacity-50"
              >
                {retrying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Retry payment
              </button>
              <button
                onClick={() => void checkPayment('verify')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full border border-white/20 bg-white/5 text-xs font-bold text-white"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Check again
              </button>
            </div>
          )}

          {isPending && !isFailed && !isPaid && !isCod && !paymentError && paymentNotice !== 'init_failed' && (
            <div className="max-w-md mx-auto flex flex-col items-center justify-center gap-3 pt-1">
              <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-2 text-xs text-amber-100">
                Check your phone and approve the MTN Mobile Money payment request.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {reference ? (
                  <button
                    onClick={() => void checkPayment('verify')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 text-xs font-bold text-white transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Check payment status
                  </button>
                ) : (
                  <button
                    onClick={() => void retryPayment()}
                    disabled={retrying}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-white text-black text-xs font-bold disabled:opacity-50"
                  >
                    {retrying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    Complete payment now
                  </button>
                )}
              </div>
            </div>
          )}

          {isFailed && !isCod && (
            <div className="max-w-md mx-auto">
              <button
                onClick={() => void retryPayment()}
                disabled={retrying}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-black text-xs font-bold disabled:opacity-50"
              >
                {retrying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Try payment again
              </button>
            </div>
          )}
        </Reveal>

        <Reveal delay={80} className="p-6 rounded-3xl bg-[#0b0b0b] border border-white/8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-white" />
              <h3 className="font-bold text-sm text-white">Live Cold-Chain Tracking</h3>
            </div>
            <span className="text-[11px] text-white bg-white/10 px-2.5 py-0.5 rounded-full font-bold">
              {paymentConfirmed ? 'Estimated Delivery: 45 Mins' : 'Starts after payment'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            {[
              { title: 'Payment Confirmed', time: paymentConfirmed ? 'Verified' : 'Awaiting payment', done: completedSteps >= 1, active: completedSteps === 0 },
              { title: 'Cold-Pressing', time: 'In progress', done: completedSteps >= 2, active: completedSteps === 1 },
              { title: 'Chilled Pack & Seal', time: 'Next step', done: completedSteps >= 3, active: completedSteps === 2 },
              { title: 'Rider Dispatched', time: 'Pending', done: completedSteps >= 4, active: completedSteps === 3 },
            ].map((st, i) => (
              <div
                key={i}
                style={{ animationDelay: `${i * 90}ms` }}
                className={`animate-rise p-3.5 rounded-2xl border transition-all ${
                  st.done
                    ? 'bg-white/10 border-white/30 text-white'
                    : st.active
                    ? 'bg-white/10 border-white/20 text-white shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                    : 'bg-white/[0.02] border-white/5 text-neutral-500'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold">{i + 1}</span>
                  {st.done ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : st.active ? (
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  ) : null}
                </div>
                <p className="font-bold text-xs text-white">{st.title}</p>
                <p className="text-[10px] mt-0.5 opacity-80">{st.time}</p>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delay={160} className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="lift-sm p-6 rounded-3xl bg-[#0b0b0b] border border-white/8 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-white">WhatsApp Dispatch Thread</h3>
                <p className="text-[11px] text-neutral-400">Direct link with our pressery kitchen dispatcher</p>
              </div>
            </div>

            <p className="text-xs text-neutral-300">
              Need to add extra ice packs or change delivery timing? You can chat with our Accra dispatch team directly on WhatsApp.
            </p>

            <a
              href={`https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${whatsappMessage}`}
              target="_blank"
              rel="noreferrer"
              className="cta-base cta-touch-always w-full py-3 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-white font-bold text-xs shadow-[0_0_15px_rgba(255,255,255,0.3)] hover:shadow-[0_0_24px_rgba(255,255,255,0.45)]"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Open WhatsApp Order Thread</span>
            </a>
          </div>

          <div className="lift-sm p-6 rounded-3xl bg-[#0b0b0b] border border-white/8 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-white">Order Notification</h3>
                <p className="text-[11px] text-neutral-400">Payment and delivery updates</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5 font-mono text-[11px] text-neutral-300 space-y-1">
              <p className="text-white font-bold">FROM: BRIELLE</p>
              <p className="leading-relaxed">
                Hello {order.customer.split(' ')[0]}! Order #{order.orderNumber} (GH₵ {order.total.toFixed(2)}) is {isPaid ? 'paid and confirmed' : isCod ? 'placed for cash on delivery' : 'awaiting payment confirmation'}.
              </p>
            </div>

            <p className="text-[10px] text-neutral-500">Payment: {effectiveStatus} • Method: {isCod ? 'Cash on Delivery' : order.payment}</p>
          </div>
        </Reveal>

        <Reveal delay={240} className="p-5 sm:p-8 rounded-3xl bg-[#0b0b0b] border border-white/8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/8">
            <h3 className="font-bold text-base text-white">Order Items</h3>
            <span className="text-xs text-neutral-400">{order.date} • {order.time}</span>
          </div>

          <div className="divide-y divide-white/5">
            {order.itemDetails.map((item, idx) => (
              <div key={idx} className="py-3 first:pt-0 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-white text-sm break-words">{item.name}</p>
                  <p className="text-neutral-400 text-[11px] mt-0.5">
                    {item.qty} × GH₵ {item.price.toFixed(2)}
                  </p>
                </div>
                <span className="shrink-0 font-bold text-white text-sm">
                  GH₵ {(item.qty * item.price).toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-white/8 space-y-2 text-xs">
            <div className="flex justify-between text-neutral-400">
              <span>Subtotal</span>
              <span className="text-white font-medium">GH₵ {order.subtotal.toFixed(2)}</span>
            </div>
            {(order.discount ?? 0) > 0 && (
              <div className="flex justify-between text-neutral-400">
                <span>Discount</span>
                <span className="text-white font-medium">-GH₵ {(order.discount ?? 0).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-neutral-400">
              <span>Delivery Fee (Accra)</span>
              <span className="text-white font-medium">GH₵ {order.deliveryFee.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t border-white/5 text-base font-bold text-white">
              <span>{isPaid ? 'Total Paid' : isCod ? 'Amount on Delivery' : 'Order Total'}</span>
              <span className="text-white text-xl font-black">
                GH₵ {order.total.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-white/8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              href="/menu"
              className="cta-nav min-h-[44px] sm:min-h-0 text-xs text-neutral-400 hover:text-white flex items-center gap-1.5"
            >
              <span>Order More Juices</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <Link
              href="/orders"
              className="cta-base cta-touch-always shine px-5 py-2.5 rounded-full bg-white text-black text-xs font-bold hover:bg-neutral-200 shadow-[0_0_15px_rgba(255,255,255,0.3)]"
            >
              View My Orders
            </Link>
          </div>
        </Reveal>
      </main>
    </div>
  );
}
