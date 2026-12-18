'use client';

import * as React from 'react';
import { Plus, Trash2, ShoppingBag, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { isReauthRequiredResponse } from '@/hooks/use-admin-reauth';
import type { CatalogProduct, CommerceOrder } from '@/lib/commerce/types';
import { formatCurrency } from '@/lib/utils';

type OrderStatus = CommerceOrder['status'];
type PaymentMethod = 'cod' | 'mtn_momo' | 'telecel_cash' | 'at_money' | 'card' | 'bank_transfer';
type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface OrderFormSeed {
  id: string;
  orderNumber: string;
  customer: string;
  email: string;
  phone: string;
  address: string;
  area: string;
  notes: string;
  status: OrderStatus;
  paymentMethod?: string;
  paymentStatus: string;
  deliveryFee: number;
  discount: number;
  itemDetails: Array<{
    productId?: string | null;
    productSlug?: string | null;
    name: string;
    qty: number;
    price: number;
    img?: string;
  }>;
}

interface OrderLineDraft {
  key: string;
  productId: string | null;
  productName: string;
  productSlug: string | null;
  imageUrl: string | null;
  quantity: string;
  unitPrice: string;
}

interface OrderFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialOrder?: OrderFormSeed | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  onRequireReauth: (label: string, retry: () => Promise<void>) => void;
}

const VALID_PAYMENT_METHODS: readonly PaymentMethod[] = [
  'cod',
  'mtn_momo',
  'telecel_cash',
  'at_money',
  'card',
  'bank_transfer',
];

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: 'Cash on Delivery',
  mtn_momo: 'MTN MoMo',
  telecel_cash: 'Telecel Cash',
  at_money: 'AT Money',
  card: 'Card',
  bank_transfer: 'Bank Transfer',
};

const VALID_PAYMENT_STATUSES: readonly PaymentStatus[] = [
  'pending',
  'paid',
  'failed',
  'refunded',
];

const DELIVERY_AREAS = [
  'East Legon',
  'Osu',
  'Cantonments',
  'Airport Residential',
  'Labone',
  'Dzorwulu',
  'Spintex',
  'Tema',
  'Accra Central',
] as const;

function normalizePaymentMethod(raw?: string | null): PaymentMethod {
  const value = (raw ?? '').trim().toLowerCase() as PaymentMethod;
  return VALID_PAYMENT_METHODS.includes(value) ? value : 'cod';
}

function normalizePaymentStatus(raw?: string | null): PaymentStatus {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === 'successful') return 'paid';
  if (VALID_PAYMENT_STATUSES.includes(value as PaymentStatus)) return value as PaymentStatus;
  return 'pending';
}

function makeDraftKey() {
  return `line-${Math.random().toString(36).slice(2, 10)}`;
}

function buildInitialLines(mode: 'create' | 'edit', initialOrder?: OrderFormSeed | null): OrderLineDraft[] {
  if (mode === 'edit' && initialOrder) {
    const mapped = (initialOrder.itemDetails ?? []).map((item) => ({
      key: makeDraftKey(),
      productId: item.productId ?? null,
      productName: item.name,
      productSlug: item.productSlug ?? null,
      imageUrl: item.img ?? null,
      quantity: String(Math.max(1, Number(item.qty || 1))),
      unitPrice: String(Math.max(0, Number(item.price || 0))),
    }));
    if (mapped.length > 0) return mapped;
  }

  return [
    {
      key: makeDraftKey(),
      productId: null,
      productName: '',
      productSlug: null,
      imageUrl: null,
      quantity: '1',
      unitPrice: '0',
    },
  ];
}

interface OrderFormBodyProps {
  mode: 'create' | 'edit';
  initialOrder?: OrderFormSeed | null;
  products: CatalogProduct[];
  productsLoading: boolean;
  onCancel: () => void;
  onSaved: () => void;
  onRequireReauth: (label: string, retry: () => Promise<void>) => void;
  submitting: boolean;
  setSubmitting: React.Dispatch<React.SetStateAction<boolean>>;
}

function OrderFormBody({
  mode,
  initialOrder,
  products,
  productsLoading,
  onCancel,
  onSaved,
  onRequireReauth,
  submitting,
  setSubmitting,
}: OrderFormBodyProps) {
  const isEdit = mode === 'edit' && Boolean(initialOrder);
  const [customer, setCustomer] = React.useState(isEdit ? initialOrder?.customer ?? '' : '');
  const [phone, setPhone] = React.useState(isEdit ? initialOrder?.phone ?? '' : '');
  const [email, setEmail] = React.useState(isEdit ? initialOrder?.email ?? '' : '');
  const [area, setArea] = React.useState(isEdit ? initialOrder?.area || 'East Legon' : 'East Legon');
  const [address, setAddress] = React.useState(isEdit ? initialOrder?.address ?? '' : '');
  const [deliveryInstructions, setDeliveryInstructions] = React.useState(
    isEdit ? initialOrder?.notes ?? '' : ''
  );
  const [status, setStatus] = React.useState<OrderStatus>(
    isEdit ? initialOrder?.status ?? 'Pending' : 'Pending'
  );
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>(
    isEdit ? normalizePaymentMethod(initialOrder?.paymentMethod) : 'cod'
  );
  const [paymentStatus, setPaymentStatus] = React.useState<PaymentStatus>(
    isEdit ? normalizePaymentStatus(initialOrder?.paymentStatus) : 'pending'
  );
  const [deliveryFee, setDeliveryFee] = React.useState(
    isEdit ? String(Number(initialOrder?.deliveryFee ?? 0)) : '0'
  );
  const [discount, setDiscount] = React.useState(
    isEdit ? String(Number(initialOrder?.discount ?? 0)) : '0'
  );
  const [deductStock, setDeductStock] = React.useState(true);
  const [lines, setLines] = React.useState<OrderLineDraft[]>(() => buildInitialLines(mode, initialOrder));
  const [itemsTouched, setItemsTouched] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const displayLines = React.useMemo(() => {
    if (
      mode === 'create' &&
      !itemsTouched &&
      products.length > 0 &&
      lines.length === 1 &&
      lines[0].productId === null &&
      lines[0].productName === ''
    ) {
      const first = products[0];
      return [
        {
          ...lines[0],
          productId: first.id,
          productName: first.name,
          productSlug: first.slug,
          imageUrl: first.image || null,
          unitPrice: String(first.price),
        },
      ];
    }
    return lines;
  }, [mode, itemsTouched, products, lines]);

  const updateLines = React.useCallback(
    (updater: (current: OrderLineDraft[]) => OrderLineDraft[]) => {
      setItemsTouched(true);
      setLines((prev) => {
        const seed =
          mode === 'create' &&
          !itemsTouched &&
          products.length > 0 &&
          prev.length === 1 &&
          prev[0].productId === null &&
          prev[0].productName === ''
            ? [
                {
                  ...prev[0],
                  productId: products[0].id,
                  productName: products[0].name,
                  productSlug: products[0].slug,
                  imageUrl: products[0].image || null,
                  unitPrice: String(products[0].price),
                },
              ]
            : prev;
        return updater(seed);
      });
    },
    [mode, itemsTouched, products]
  );

  const computedSubtotal = React.useMemo(() => {
    return displayLines.reduce((sum, line) => {
      const qty = Number(line.quantity);
      const price = Number(line.unitPrice);
      if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) return sum;
      return sum + Math.round(qty * price * 100) / 100;
    }, 0);
  }, [displayLines]);

  const parsedDeliveryFee = Math.max(0, Number(deliveryFee) || 0);
  const parsedDiscount = Math.min(computedSubtotal, Math.max(0, Number(discount) || 0));
  const computedTotal = Math.max(
    0,
    Math.round((computedSubtotal + parsedDeliveryFee - parsedDiscount) * 100) / 100
  );

  const handleSelectProduct = (lineKey: string, productIdValue: string) => {
    if (productIdValue === '__custom__') {
      updateLines((prev) =>
        prev.map((line) =>
          line.key === lineKey
            ? { ...line, productId: null, productSlug: null, imageUrl: null, productName: '' }
            : line
        )
      );
      return;
    }

    const matched = products.find((p) => p.id === productIdValue);
    if (!matched) return;
    updateLines((prev) =>
      prev.map((line) =>
        line.key === lineKey
          ? {
              ...line,
              productId: matched.id,
              productName: matched.name,
              productSlug: matched.slug,
              imageUrl: matched.image || null,
              unitPrice: String(matched.price),
            }
          : line
      )
    );
  };

  const handleAddLine = () => {
    const first = products[0];
    updateLines((prev) => [
      ...prev,
      {
        key: makeDraftKey(),
        productId: first?.id ?? null,
        productName: first?.name ?? '',
        productSlug: first?.slug ?? null,
        imageUrl: first?.image ?? null,
        quantity: '1',
        unitPrice: first ? String(first.price) : '0',
      },
    ]);
  };

  const handleRemoveLine = (lineKey: string) => {
    updateLines((prev) => (prev.length > 1 ? prev.filter((item) => item.key !== lineKey) : prev));
  };

  const submitPayload = async (payload: Record<string, unknown>) => {
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch('/api/orders', {
        method: mode === 'create' ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (isReauthRequiredResponse(res.status, data)) {
        onRequireReauth(
          mode === 'create' ? 'create a manual order' : 'save order changes',
          () => submitPayload(payload)
        );
        return;
      }
      if (!res.ok) {
        setFormError(data.error || 'Unable to save order');
        return;
      }
      onSaved();
    } catch {
      setFormError('Network error while saving order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (customer.trim().length < 2) {
      setFormError('Customer full name is required.');
      return;
    }
    if (phone.trim().length < 7) {
      setFormError('Customer phone number is required.');
      return;
    }
    if (address.trim().length < 3) {
      setFormError('Delivery address is required.');
      return;
    }

    const normalizedItems = displayLines.map((line) => ({
      productId: line.productId,
      productName: line.productName.trim(),
      productSlug: line.productSlug,
      imageUrl: line.imageUrl,
      quantity: Math.round(Number(line.quantity)),
      unitPrice: Math.round((Number(line.unitPrice) || 0) * 100) / 100,
    }));

    if (
      normalizedItems.length === 0 ||
      normalizedItems.some(
        (item) =>
          !item.productName ||
          !Number.isFinite(item.quantity) ||
          item.quantity < 1 ||
          !Number.isFinite(item.unitPrice) ||
          item.unitPrice < 0
      )
    ) {
      setFormError('Each order item needs a valid product name, quantity (>= 1), and unit price.');
      return;
    }

    if (mode === 'create') {
      await submitPayload({
        manual: true,
        customer: customer.trim(),
        email: email.trim() || null,
        phone: phone.trim(),
        address: address.trim(),
        area: area.trim(),
        deliveryInstructions: deliveryInstructions.trim(),
        status,
        paymentProvider: paymentMethod,
        paymentStatus,
        deliveryFee: parsedDeliveryFee,
        discount: parsedDiscount,
        deductStock,
        items: normalizedItems,
      });
      return;
    }

    if (!initialOrder) return;
    await submitPayload({
      mode: 'edit',
      orderId: initialOrder.orderNumber || initialOrder.id,
      customer: customer.trim(),
      email: email.trim() || null,
      phone: phone.trim(),
      address: address.trim(),
      area: area.trim(),
      deliveryInstructions: deliveryInstructions.trim(),
      status,
      paymentProvider: paymentMethod,
      paymentStatus,
      deliveryFee: parsedDeliveryFee,
      discount: parsedDiscount,
      items: normalizedItems,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <div className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="order-customer-name" className="text-xs text-neutral-300">
            Customer Name *
          </Label>
          <Input
            id="order-customer-name"
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
            placeholder="Customer full name"
            className="h-10 border-white/10 bg-black/50 text-xs text-white"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="order-customer-phone" className="text-xs text-neutral-300">
            Phone Number *
          </Label>
          <Input
            id="order-customer-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+233 24 000 0000"
            className="h-10 border-white/10 bg-black/50 text-xs text-white"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="order-customer-email" className="text-xs text-neutral-300">
            Email (optional)
          </Label>
          <Input
            id="order-customer-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="customer@example.com"
            className="h-10 border-white/10 bg-black/50 text-xs text-white"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="order-delivery-area" className="text-xs text-neutral-300">
            Delivery Area
          </Label>
          <Select
            value={DELIVERY_AREAS.includes(area as (typeof DELIVERY_AREAS)[number]) ? area : '__custom__'}
            onValueChange={(v) => {
              if (v !== '__custom__') setArea(v);
            }}
          >
            <SelectTrigger id="order-delivery-area" className="h-10 border-white/10 bg-black/50 text-xs text-white">
              <SelectValue placeholder="Select area" />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-[#121216] text-white">
              {DELIVERY_AREAS.map((entry) => (
                <SelectItem key={entry} value={entry}>
                  {entry}
                </SelectItem>
              ))}
              {!DELIVERY_AREAS.includes(area as (typeof DELIVERY_AREAS)[number]) && area && (
                <SelectItem value="__custom__">{area}</SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="order-delivery-address" className="text-xs text-neutral-300">
            Delivery Address *
          </Label>
          <Input
            id="order-delivery-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, house number or landmark"
            className="h-10 border-white/10 bg-black/50 text-xs text-white"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="order-notes" className="text-xs text-neutral-300">
            Delivery Notes (optional)
          </Label>
          <Input
            id="order-notes"
            value={deliveryInstructions}
            onChange={(e) => setDeliveryInstructions(e.target.value)}
            placeholder="Gate instructions or pickup notes"
            className="h-10 border-white/10 bg-black/50 text-xs text-white"
          />
        </div>
      </div>

      <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.02] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-white">Order Items</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddLine}
            className="h-8 gap-1.5 rounded-lg border-[#84CC16]/35 bg-[#84CC16]/10 px-2.5 text-[11px] font-semibold text-[#84CC16] hover:bg-[#84CC16]/20 hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Item</span>
          </Button>
        </div>

        {productsLoading && products.length === 0 ? (
          <p className="text-[11px] text-neutral-400">Loading product catalog...</p>
        ) : null}

        <div className="space-y-2">
          {displayLines.map((line) => (
            <div
              key={line.key}
              className="grid grid-cols-12 items-center gap-2 rounded-lg border border-white/8 bg-black/40 p-2"
            >
              <div className="col-span-12 sm:col-span-5 space-y-1">
                <Select
                  value={line.productId ?? '__custom__'}
                  onValueChange={(value) => handleSelectProduct(line.key, value)}
                >
                  <SelectTrigger className="h-9 border-white/10 bg-[#0d0d10] text-xs text-white">
                    <SelectValue placeholder="Choose blend" />
                  </SelectTrigger>
                  <SelectContent className="border-white/10 bg-[#121216] text-white">
                    {products.map((prod) => (
                      <SelectItem key={prod.id} value={prod.id}>
                        {prod.name} ({formatCurrency(prod.price)})
                      </SelectItem>
                    ))}
                    <SelectItem value="__custom__">Custom item</SelectItem>
                  </SelectContent>
                </Select>
                {!line.productId && (
                  <Input
                    value={line.productName}
                    onChange={(e) =>
                      updateLines((prev) =>
                        prev.map((item) =>
                          item.key === line.key ? { ...item, productName: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Custom item name"
                    className="h-8 border-white/10 bg-[#0d0d10] text-xs text-white"
                  />
                )}
              </div>

              <div className="col-span-5 sm:col-span-3">
                <Label className="sr-only">Quantity</Label>
                <Input
                  type="number"
                  min={1}
                  max={500}
                  value={line.quantity}
                  onChange={(e) =>
                    updateLines((prev) =>
                      prev.map((item) =>
                        item.key === line.key ? { ...item, quantity: e.target.value } : item
                      )
                    )
                  }
                  aria-label="Item quantity"
                  placeholder="Qty"
                  className="h-9 border-white/10 bg-[#0d0d10] text-xs text-white"
                />
              </div>

              <div className="col-span-5 sm:col-span-3">
                <Label className="sr-only">Unit Price</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={line.unitPrice}
                  onChange={(e) =>
                    updateLines((prev) =>
                      prev.map((item) =>
                        item.key === line.key ? { ...item, unitPrice: e.target.value } : item
                      )
                    )
                  }
                  aria-label="Unit price"
                  placeholder="GH₵"
                  className="h-9 border-white/10 bg-[#0d0d10] text-xs text-white"
                />
              </div>

              <div className="col-span-2 sm:col-span-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleRemoveLine(line.key)}
                  disabled={displayLines.length === 1}
                  aria-label="Remove item"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-500/15 hover:text-red-300 disabled:opacity-35"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="order-status-select" className="text-xs text-neutral-300">
            Order Status
          </Label>
          <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
            <SelectTrigger id="order-status-select" className="h-10 border-white/10 bg-black/50 text-xs text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-[#121216] text-white">
              <SelectItem value="Pending">Pending</SelectItem>
              <SelectItem value="Processing">Processing</SelectItem>
              <SelectItem value="Shipped">Shipped</SelectItem>
              <SelectItem value="Delivered">Delivered</SelectItem>
              <SelectItem value="Cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="order-payment-method" className="text-xs text-neutral-300">
            Payment Method
          </Label>
          <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
            <SelectTrigger id="order-payment-method" className="h-10 border-white/10 bg-black/50 text-xs text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-[#121216] text-white">
              {VALID_PAYMENT_METHODS.map((methodKey) => (
                <SelectItem key={methodKey} value={methodKey}>
                  {PAYMENT_METHOD_LABELS[methodKey]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="order-payment-status" className="text-xs text-neutral-300">
            Payment Status
          </Label>
          <Select value={paymentStatus} onValueChange={(v) => setPaymentStatus(v as PaymentStatus)}>
            <SelectTrigger id="order-payment-status" className="h-10 border-white/10 bg-black/50 text-xs text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-[#121216] text-white">
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
              <SelectItem value="refunded">Refunded</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="order-delivery-fee" className="text-xs text-neutral-300">
            Delivery Fee (GH₵)
          </Label>
          <Input
            id="order-delivery-fee"
            type="number"
            min={0}
            step="0.01"
            value={deliveryFee}
            onChange={(e) => setDeliveryFee(e.target.value)}
            className="h-10 border-white/10 bg-black/50 text-xs text-white"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="order-discount" className="text-xs text-neutral-300">
            Discount (GH₵)
          </Label>
          <Input
            id="order-discount"
            type="number"
            min={0}
            step="0.01"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            className="h-10 border-white/10 bg-black/50 text-xs text-white"
          />
        </div>
      </div>

      {mode === 'create' && (
        <label className="flex items-center gap-2.5 text-xs text-neutral-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={deductStock}
            onChange={(e) => setDeductStock(e.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-black/50 accent-[#84CC16]"
          />
          <span>Deduct matching catalog product inventory stock</span>
        </label>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#84CC16]/25 bg-[#84CC16]/10 px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-neutral-300">
          <span>Subtotal: <strong className="text-white">{formatCurrency(computedSubtotal)}</strong></span>
          <span>Delivery: <strong className="text-white">{formatCurrency(parsedDeliveryFee)}</strong></span>
          {parsedDiscount > 0 && (
            <span>Discount: <strong className="text-[#22C55E]">-{formatCurrency(parsedDiscount)}</strong></span>
          )}
        </div>
        <div className="text-sm font-bold text-[#84CC16]">
          Total: {formatCurrency(computedTotal)}
        </div>
      </div>

      <DialogFooter className="gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={submitting}
          className="h-10 rounded-xl border-white/15 bg-white/5 text-xs text-white hover:bg-white/10"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={submitting}
          className="h-10 gap-1.5 rounded-xl bg-gradient-to-r from-[#84CC16] to-[#22C55E] px-4 text-xs font-bold text-black hover:brightness-110"
        >
          {submitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{mode === 'create' ? 'Creating...' : 'Saving...'}</span>
            </>
          ) : (
            <span>{mode === 'create' ? 'Create Order' : 'Save Changes'}</span>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function OrderFormDialog({
  open,
  mode,
  initialOrder,
  onOpenChange,
  onSuccess,
  onRequireReauth,
}: OrderFormDialogProps) {
  const [products, setProducts] = React.useState<CatalogProduct[]>([]);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open || products.length > 0) return;
    let cancelled = false;
    fetch('/api/products?operational=true')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { products?: CatalogProduct[] } | null) => {
        if (cancelled) return;
        const catalog = Array.isArray(data?.products)
          ? data.products.filter((item) => item.isActive)
          : [];
        setProducts(catalog);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, products.length]);

  const productsLoading = open && products.length === 0;

  const formKey = `${mode}:${initialOrder?.id ?? 'new'}:${open ? 'open' : 'closed'}`;

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!submitting) onOpenChange(next); }}>
      <DialogContent className="max-w-2xl border-white/10 bg-[#0d0d10] text-white">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#84CC16]/35 bg-[#84CC16]/15 text-[#84CC16]">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg text-white">
                {mode === 'create'
                  ? 'Add Manual Order'
                  : `Edit Order #${initialOrder?.orderNumber || initialOrder?.id || ''}`}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-400">
                {mode === 'create'
                  ? 'Log a walk-in, phone, wholesale, or WhatsApp order directly into Order Management.'
                  : 'Update customer details, line items, fulfillment status, and payment records.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {open && (
          <OrderFormBody
            key={formKey}
            mode={mode}
            initialOrder={initialOrder}
            products={products}
            productsLoading={productsLoading}
            onCancel={() => onOpenChange(false)}
            onSaved={() => {
              onOpenChange(false);
              onSuccess();
            }}
            onRequireReauth={onRequireReauth}
            submitting={submitting}
            setSubmitting={setSubmitting}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
