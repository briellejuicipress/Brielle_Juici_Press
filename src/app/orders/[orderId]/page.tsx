'use client';

export const dynamic = 'force-dynamic';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import { Navbar } from '@/components/marketing/Navbar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CancelOrderButton } from '@/components/customer/CancelOrderButton';
import { useCustomerOrderSummary } from '@/hooks/use-customer-order-summary';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { ChevronLeft, CheckCircle, Truck, MapPin, CreditCard, Smartphone, Package, Clock, MapPin as MapPinIcon, AlertCircle, Loader2 } from 'lucide-react';
import { Order, OrderStatus, PaymentMethod, PaymentStatus } from '@/types';

type ApiOrderStatus = 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';

type ApiOrder = {
  id: string;
  orderNumber: string;
  status: ApiOrderStatus;
  paymentStatus: string;
  payment: string;
  items: number;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  customer: string;
  phone: string;
  address: string;
  area: string;
  notes: string;
  customerId: string | null;
  createdAt: string;
  itemDetails: Array<{ name: string; qty: number; price: number; img?: string }>;
};

const apiStatusToOrderStatus: Record<ApiOrderStatus, OrderStatus> = {
  Pending: 'pending',
  Processing: 'preparing',
  Shipped: 'out_for_delivery',
  Delivered: 'delivered',
  Cancelled: 'cancelled',
};

function mapPaymentStatus(value: string): PaymentStatus {
  const normalized = value.toLowerCase();
  if (normalized === 'successful' || normalized === 'paid') return 'paid';
  if (normalized === 'failed' || normalized === 'abandoned') return 'failed';
  if (normalized === 'reversed' || normalized === 'refunded') return 'refunded';
  if (normalized === 'partially_refunded') return 'partially_refunded';
  return 'pending';
}

function mapPaymentMethod(value: string): PaymentMethod {
  const normalized = value.toLowerCase();
  if (normalized.includes('card')) return 'card';
  if (normalized.includes('cash') || normalized.includes('cod')) return 'cash_on_delivery';
  if (normalized.includes('bank')) return 'bank_transfer';
  return 'mobile_money';
}

function mapOrder(apiOrder: ApiOrder): Order {
  return {
    id: apiOrder.id,
    orderNumber: apiOrder.orderNumber,
    userId: apiOrder.customerId ?? '',
    status: apiStatusToOrderStatus[apiOrder.status],
    paymentStatus: mapPaymentStatus(apiOrder.paymentStatus),
    paymentMethod: mapPaymentMethod(apiOrder.payment),
    items: apiOrder.itemDetails.map((item, index) => ({
      id: `${apiOrder.id}-${index}`,
      orderId: apiOrder.id,
      productId: `${apiOrder.id}-${index}`,
      productName: item.name,
      productImage: item.img,
      price: item.price,
      quantity: item.qty,
      total: item.price * item.qty,
    })),
    subtotal: apiOrder.subtotal,
    deliveryFee: apiOrder.deliveryFee,
    discount: apiOrder.discount,
    tax: 0,
    total: apiOrder.total,
    shippingAddress: {
      id: apiOrder.id,
      userId: apiOrder.customerId ?? '',
      label: 'Delivery',
      name: apiOrder.customer,
      phone: apiOrder.phone,
      line1: apiOrder.address,
      line2: '',
      area: apiOrder.area,
      city: 'Accra',
      isDefault: false,
      createdAt: apiOrder.createdAt,
    },
    deliveryInstructions: apiOrder.notes,
    createdAt: apiOrder.createdAt,
    updatedAt: apiOrder.createdAt,
  };
}

const orderStatusFlow: OrderStatus[] = ['pending', 'preparing', 'out_for_delivery', 'delivered'];

const statusLabels: Record<OrderStatus, string> = {
  pending: 'Order Placed',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

const statusDescriptions: Record<OrderStatus, string> = {
  pending: 'Waiting for payment confirmation',
  confirmed: 'Order confirmed, preparing to process',
  preparing: 'Fresh juices being cold-pressed',
  out_for_delivery: 'Driver is on the way to you',
  delivered: 'Order delivered successfully',
  cancelled: 'Order was cancelled',
  refunded: 'Payment has been refunded',
};

const statusIcons: Record<OrderStatus, React.ReactNode> = {
  pending: <Clock className="h-5 w-5" />,
  confirmed: <CheckCircle className="h-5 w-5" />,
  preparing: <Package className="h-5 w-5" />,
  out_for_delivery: <Truck className="h-5 w-5" />,
  delivered: <CheckCircle className="h-5 w-5" />,
  cancelled: <AlertCircle className="h-5 w-5" />,
  refunded: <AlertCircle className="h-5 w-5" />,
};

export default function OrderDetailPage() {
  const params = useParams();
  const { revision, refresh } = useCustomerOrderSummary();
  const orderId = params.orderId as string;
  const [order, setOrder] = React.useState<Order | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [cancelMessage, setCancelMessage] = React.useState('');

  React.useEffect(() => {
    const controller = new AbortController();

    const loadOrder = async () => {
      try {
        const res = await fetch(`/api/orders?id=${encodeURIComponent(orderId)}`, { signal: controller.signal });
        const data = (await res.json()) as { order?: ApiOrder; error?: string };
        if (controller.signal.aborted) return;
        if (!res.ok || !data.order) throw new Error(data.error || 'Order not found');
        setOrder(mapOrder(data.order));
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to load this order');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void loadOrder();
    return () => controller.abort();
  }, [orderId, revision]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
        <Navbar />
        <main aria-busy="true" className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-[calc(6.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
          <div className="flex items-center gap-2 text-sm text-neutral-400">
            <Loader2 className="h-4 w-4 animate-spin text-white" />
            <span>Loading order&hellip;</span>
          </div>
          <div className="skeleton-shimmer h-64 rounded-xl border border-white/8" />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="skeleton-shimmer h-48 rounded-xl border border-white/8" />
            <div className="skeleton-shimmer h-48 rounded-xl border border-white/8" />
          </div>
        </main>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
        <Navbar />
        <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-[calc(6.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href="/orders">
              <ChevronLeft className="h-4 w-4 mr-1" /> Back to Orders
            </Link>
          </Button>
          <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 rounded-3xl border border-white/8 bg-[#0b0b0b] p-10 text-center">
            <AlertCircle className="h-8 w-8 text-neutral-500" />
            <h1 className="text-2xl font-bold text-white">Order Not Found</h1>
            <p className="text-sm text-neutral-400">{error || 'We could not find this order.'}</p>
            <Button variant="outline" asChild>
              <Link href="/orders">Back to Orders</Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  const currentStatusIndex = orderStatusFlow.indexOf(order.status as OrderStatus);
  const isCancelled = order.status === 'cancelled';

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-[calc(6.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/orders">
            <ChevronLeft className="h-4 w-4 mr-1" /> Back to Orders
          </Link>
        </Button>

        {cancelMessage && (
          <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs text-white">
            {cancelMessage}
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="break-all text-2xl md:text-3xl font-bold text-white">{order.orderNumber}</h1>
            <p className="text-neutral-400 mt-1">Placed {formatDateTime(order.createdAt)}</p>
          </div>
          <Badge variant="outline" className={`self-start sm:self-auto text-sm px-3 py-1 ${['confirmed', 'preparing', 'out_for_delivery'].includes(order.status) ? 'border-[#84CC16]/35 bg-[#84CC16]/15 text-[#84CC16]' : order.status === 'delivered' ? 'border-[#22C55E] bg-[#22C55E] text-black font-bold' : order.status === 'cancelled' ? 'border-red-400/25 bg-red-500/10 text-red-300' : 'border-[#84CC16]/25 bg-[#84CC16]/10 text-[#84CC16]'}`}>
            {order.status === 'pending' ? 'Pending' : order.status.replace('_', ' ')}
          </Badge>
        </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Package className="h-5 w-5 text-neutral-400" />
            Order Progress
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {orderStatusFlow.map((status, index) => {
              const isCompleted =
                index < currentStatusIndex ||
                (order.status === 'delivered' && index === currentStatusIndex);
              const isCurrent = index === currentStatusIndex && !isCancelled && order.status !== 'delivered';

              return (
                <div key={status} className="flex items-start gap-4">
                  <div className="flex flex-col items-center">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center border-2 ${isCompleted ? 'bg-[#22C55E] border-[#22C55E] text-black' : isCurrent ? 'bg-[#84CC16]/15 border-[#84CC16] text-[#84CC16]' : 'bg-[#0b0b0b] border-white/15 text-neutral-500'}`}>
                      {isCompleted ? <CheckCircle className="h-6 w-6" /> : statusIcons[status as OrderStatus]}
                    </div>
                    {!isCompleted && index < orderStatusFlow.length - 1 && <div className="w-0.5 h-20 bg-white/15 mt-1" />}
                  </div>
                  <div className="flex-1 pt-1">
                    <p className={`font-medium ${isCompleted ? 'text-[#22C55E]' : isCurrent ? 'text-[#84CC16]' : 'text-neutral-400'}`}>
                      {statusLabels[status as OrderStatus]}
                    </p>
                    <p className="text-sm text-neutral-400">{statusDescriptions[status as OrderStatus]}</p>
                    {isCompleted && (
                      <p className="text-xs text-[#22C55E] font-medium mt-1">Completed</p>
                    )}
                    {isCurrent && (
                      <p className="text-xs text-[#84CC16] font-medium mt-1">Current status</p>
                    )}
                  </div>
                </div>
              );
            })}

            {isCancelled && (
              <div className="flex items-start gap-4">
                <div className="flex flex-col items-center">
                  <div className="h-10 w-10 rounded-full flex items-center justify-center bg-white/10 text-white border-2 border-white/8">
                    <AlertCircle className="h-6 w-6" />
                  </div>
                </div>
                <div className="flex-1 pt-1">
                  <p className="font-medium text-white">Cancelled</p>
                  <p className="text-sm text-neutral-400">{order.cancellationReason || 'Order was cancelled'}</p>
                  {order.cancelledAt && <p className="text-xs text-neutral-400 mt-1">Cancelled on {formatDateTime(order.cancelledAt)}</p>}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Truck className="h-5 w-5 text-neutral-400" />
              Delivery Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {order.estimatedDeliveryAt && (
              <div className="p-4 bg-white/10 rounded-xl border border-white/8">
                <div className="flex items-center gap-3">
                  <Truck className="h-5 w-5 text-white" />
                  <div>
                    <p className="font-medium text-white">Estimated Delivery</p>
                    <p className="text-white">{formatDateTime(order.estimatedDeliveryAt)}</p>
                  </div>
                </div>
              </div>
            )}
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg">
                <MapPinIcon className="h-5 w-5 shrink-0 text-neutral-400" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words">{order.shippingAddress.name}</p>
                  <p className="text-sm text-neutral-400">{order.shippingAddress.phone}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-white/5 rounded-lg">
                <MapPin className="h-5 w-5 shrink-0 text-neutral-400 mt-0.5" />
                <p className="min-w-0 flex-1 break-words text-sm text-neutral-400">{order.shippingAddress.line1}{order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}, {order.shippingAddress.area}, {order.shippingAddress.city}</p>
              </div>
              {order.deliveryInstructions && (
                <div className="flex items-start gap-3 p-3 bg-white/5 rounded-lg">
                  <AlertCircle className="h-5 w-5 shrink-0 text-neutral-400 mt-0.5" />
                  <p className="min-w-0 flex-1 break-words text-sm text-neutral-400">{order.deliveryInstructions}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-neutral-400" />
              Payment Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 p-3 bg-white/5 rounded-lg">
              <span className="shrink-0">
                {order.paymentMethod === 'mobile_money' ? <Smartphone className="h-5 w-5 text-white" /> : order.paymentMethod === 'card' ? <CreditCard className="h-5 w-5 text-white" /> : <Truck className="h-5 w-5 text-white" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{(order.paymentMethod ?? 'cash_on_delivery').replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}</p>
                <p className="text-sm text-neutral-400 break-words">
                  {order.paymentMethod === 'mobile_money' && 'MTN MoMo / Vodafone Cash / AirtelTigo'}
                  {order.paymentMethod === 'card' && 'Visa, Mastercard, Verve (Paystack)'}
                  {order.paymentMethod === 'bank_transfer' && 'Direct bank transfer'}
                  {order.paymentMethod === 'cash_on_delivery' && 'Pay on delivery'}
                </p>
              </div>
              <Badge variant={order.paymentStatus === 'paid' ? 'success' : order.paymentStatus === 'pending' ? 'warning' : 'destructive'} className="shrink-0 sm:ml-auto">
                {order.paymentStatus.replace('_', ' ')}
              </Badge>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-neutral-400">Subtotal</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Delivery Fee</span>
                <span>{order.deliveryFee === 0 ? <Badge variant="success" className="text-xs">Free</Badge> : formatCurrency(order.deliveryFee)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-white">
                  <span>Discount</span>
                  <span>-{formatCurrency(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold border-t border-white/8 pt-2">
                <span>Total</span>
                <span>{formatCurrency(order.total)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Package className="h-5 w-5 text-neutral-400" />
            Order Items
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {order.items.map((item, i) => (
              <div key={i} className="flex items-center gap-4 p-3 bg-white/5 rounded-lg">
                <div className="h-12 w-12 rounded-lg bg-white/10 flex-shrink-0 overflow-hidden flex items-center justify-center text-neutral-500">
                  {item.productImage ? (
                    <Image src={item.productImage} alt={item.productName} width={48} height={48} className="h-full w-full object-cover" />
                  ) : (
                    <Package className="h-5 w-5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{item.productName}</p>
                  <p className="text-sm text-neutral-400">Qty: {item.quantity} × {formatCurrency(item.price)}</p>
                </div>
                <p className="font-medium">{formatCurrency(item.total)}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row gap-4 justify-end">
        {['pending', 'confirmed', 'preparing'].includes(order.status) && (
          <CancelOrderButton
            orderId={order.orderNumber}
            onCancelled={() => {
              setOrder((current) => (current ? { ...current, status: 'cancelled' } : current));
              setCancelMessage(`Order #${order.orderNumber} has been cancelled.`);
              void refresh().catch(() => undefined);
            }}
          />
        )}
        <Button variant="outline" asChild>
          <Link href="/orders">Back to Orders</Link>
        </Button>
        <Button variant="lime" asChild className="bg-gradient-to-r from-[#84CC16] to-[#22C55E] text-black hover:brightness-110 shadow-[0_0_18px_rgba(132,204,22,0.3)]">
          <Link href="/catalog">Continue Shopping</Link>
        </Button>
      </div>
      </main>
    </div>
  );
}
