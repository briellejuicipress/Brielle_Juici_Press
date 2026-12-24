'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Navbar } from '@/components/marketing/Navbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { storageGet, storageSet, storageAvailableFlag } from '@/lib/storage';
import { useAuth } from '@/lib/auth/auth-context';
import { ChevronLeft, CheckCircle2, Minus, Plus, Trash2 } from 'lucide-react';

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

interface OrderItem {
  flavor: string;
  size: number;
  qty: number;
}

interface SubmittedOrder extends OrderItem {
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

type OrderType = 'retail' | 'wholesale' | 'custom';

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

function getTierKey(totalQty: number): string | null {
  if (totalQty > 500) return 'above500';
  if (totalQty >= 200) return '200-500';
  if (totalQty >= 50) return '50-199';
  return null;
}

function getUnitPrice(prices: PriceConfig, flavorName: string, size: number, orderType: OrderType, totalQty: number): number {
  const table = prices[flavorName];
  if (!table) return 0;
  if (orderType !== 'wholesale') {
    return (table.single && table.single[String(size)]) || 0;
  }
  const tierKey = getTierKey(totalQty);
  if (tierKey && table[tierKey] && table[tierKey][String(size)] != null) {
    return table[tierKey][String(size)];
  }
  if (table.flat && table.flat[String(size)] != null) {
    return table.flat[String(size)];
  }
  return (table.single && table.single[String(size)]) || 0;
}

function getInitials(name: string) {
  return String(name)
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
    .slice(0, 2);
}

function generateOrderId() {
  const now = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return 'BJP-' + now.slice(-5) + rand;
}

export default function OrderView() {
  const { user } = useAuth();
  const [today, setToday] = React.useState('');
  const [config, setConfig] = React.useState<Config>(defaultConfig());
  const [storageWarning, setStorageWarning] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setToday(new Date().toISOString().slice(0, 10));
      if (!storageAvailableFlag) {
        setStorageWarning(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const [orderType, setOrderType] = React.useState<OrderType>('retail');
  const [custName, setCustName] = React.useState('');
  const [bizName, setBizName] = React.useState('');
  const [bizContact, setBizContact] = React.useState('');
  const [bizType, setBizType] = React.useState('');
  const [bizTypeOther, setBizTypeOther] = React.useState('');
  const [frequency, setFrequency] = React.useState('one-time');
  const [phone, setPhone] = React.useState('');
  const [neededBy, setNeededBy] = React.useState('');
  const [fulfillment, setFulfillment] = React.useState<'delivery' | 'pickup'>('delivery');
  const [address, setAddress] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState('');
  const [customWhat, setCustomWhat] = React.useState('');
  const [customPurpose, setCustomPurpose] = React.useState('');
  const [customQty, setCustomQty] = React.useState('');
  const [notes, setNotes] = React.useState('');

  const [orderItems, setOrderItems] = React.useState<OrderItem[]>([]);
  const [pickSizes, setPickSizes] = React.useState<Record<string, number>>({});
  const [pickQtys, setPickQtys] = React.useState<Record<string, number>>({});

  const [formError, setFormError] = React.useState('');
  const [needsSignIn, setNeedsSignIn] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [placedOrder, setPlacedOrder] = React.useState<OrderRecord | null>(null);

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
      }
    })();
  }, []);

  const totalQty = orderItems.reduce((sum, it) => sum + it.qty, 0);

  function addOrderItem(flavor: string, size: number, qty: number) {
    setOrderItems((items) => {
      const existing = items.find((i) => i.flavor === flavor && i.size === size);
      if (existing) {
        return items.map((i) => (i === existing ? { ...i, qty: i.qty + qty } : i));
      }
      return [...items, { flavor, size, qty }];
    });
  }

  function removeOrderItem(index: number) {
    setOrderItems((items) => items.filter((_, i) => i !== index));
  }

  const prices = config.prices;

  const renderSubtotal = orderItems.reduce((sum, item) => {
    const unitPrice = getUnitPrice(prices, item.flavor, item.size, orderType, totalQty);
    return sum + unitPrice * item.qty;
  }, 0);

  const anyPriced = orderItems.length > 0 && orderItems.some((item) => getUnitPrice(prices, item.flavor, item.size, orderType, totalQty) > 0);

  function tierMessage(): string | null {
    if (orderType !== 'wholesale') return null;
    if (totalQty < 50) {
      return `Add ${50 - totalQty} more bottle(s) to unlock wholesale pricing (50+ bottles). Showing single-item pricing for now.`;
    }
    if (totalQty < 200) {
      return `Wholesale tier: 50\u2013199 bottles. Add ${200 - totalQty} more to reach the next price break.`;
    }
    if (totalQty <= 500) {
      return `Wholesale tier: 200\u2013500 bottles. Add ${501 - totalQty} more to reach our best rate.`;
    }
    return "Wholesale tier: 500+ bottles \u2014 you're getting our best rate.";
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setNeedsSignIn(false);

    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      setFormError('Enter a valid Ghanaian phone number (at least 10 digits).');
      return;
    }

    if (!neededBy || neededBy < today) {
      setFormError('Please select today or a future date for delivery or pickup.');
      return;
    }

    if (orderType === 'custom') {
      if (!custName.trim() || !customWhat.trim()) {
        setFormError('Enter your name and tell us what you are looking for.');
        return;
      }
    } else {
      if (orderItems.length === 0) {
        setFormError('Add at least one item to your order before placing it.');
        return;
      }
      if (orderType === 'wholesale') {
        if (!bizName.trim() || !bizContact.trim()) {
          setFormError('Enter your business name and contact person.');
          return;
        }
      } else if (!custName.trim()) {
        setFormError('Enter your name.');
        return;
      }
      if (fulfillment === 'delivery' && !address.trim()) {
        setFormError('Enter a delivery address or switch to Pickup.');
        return;
      }
      if (!paymentMethod) {
        setFormError('Select a payment method.');
        return;
      }
      if (orderType === 'retail' && paymentMethod === 'invoice') {
        setFormError('Invoice payment is only available for wholesale orders.');
        return;
      }
    }

    const base: OrderRecord = {
      id: generateOrderId(),
      createdAt: new Date().toISOString(),
      status: 'new',
      orderType,
      phone: phone.trim(),
      neededBy,
      notes: notes.trim(),
      items: [],
      orderTotal: 0,
    };

    if (orderType === 'custom') {
      base.customName = custName.trim();
      base.customWhat = customWhat.trim();
      base.customPurpose = customPurpose;
      base.customQty = customQty;
      base.items = [];
      base.orderTotal = 0;
    } else {
      const isWholesale = orderType === 'wholesale';
      const isDelivery = fulfillment === 'delivery';
      const bizTypeVal = bizType;
      let total = 0;
      const items: SubmittedOrder[] = orderItems.map((item) => {
        const unitPrice = getUnitPrice(prices, item.flavor, item.size, orderType, totalQty);
        const lineTotal = unitPrice * item.qty;
        total += lineTotal;
        return { flavor: item.flavor, size: item.size, qty: item.qty, unitPrice, lineTotal };
      });
      base.customerName = isWholesale ? '' : custName.trim();
      base.businessName = isWholesale ? bizName.trim() : '';
      base.contactPerson = isWholesale ? bizContact.trim() : '';
      base.businessType = isWholesale ? (bizTypeVal === 'Other' ? bizTypeOther.trim() || 'Other' : bizTypeVal) : '';
      base.fulfillment = isDelivery ? 'delivery' : 'pickup';
      base.address = isDelivery ? address.trim() : '';
      base.frequency = isWholesale ? frequency : 'one-time';
      base.items = items;
      base.orderTotal = total;
      base.paymentMethod = paymentMethod;
    }

    setSubmitting(true);
    storageSet(ORDER_PREFIX + base.id, JSON.stringify(base))
      .then((ok) => {
        if (!ok) {
          if (!user) {
            setNeedsSignIn(true);
            setFormError('Please sign in to submit this order form to our dispatch queue.');
          } else {
            setFormError("Couldn't save your order. Check your connection and try again.");
          }
          setSubmitting(false);
          return;
        }
        setPlacedOrder(base);
        setSubmitting(false);
      })
      .catch(() => {
        if (!user) {
          setNeedsSignIn(true);
          setFormError('Please sign in to submit this order form to our dispatch queue.');
        } else {
          setFormError("Couldn't save your order. Check your connection and try again.");
        }
        setSubmitting(false);
      });
  }

  function resetOrderForm() {
    setOrderType('retail');
    setCustName('');
    setBizName('');
    setBizContact('');
    setBizType('');
    setBizTypeOther('');
    setFrequency('one-time');
    setPhone('');
    setNeededBy('');
    setFulfillment('delivery');
    setAddress('');
    setPaymentMethod('');
    setCustomWhat('');
    setCustomPurpose('');
    setCustomQty('');
    setNotes('');
    setOrderItems([]);
    setPickSizes({});
    setPickQtys({});
    setFormError('');
    setPlacedOrder(null);
    const input = document.getElementById('neededBy') as HTMLInputElement | null;
    if (input) input.min = new Date().toISOString().slice(0, 10);
  }

  const showFlavorSections = orderType !== 'custom';

  const whatsappMsg = placedOrder
    ? placedOrder.orderType === 'custom'
      ? `Hi Brielle Juici Press! I just submitted a custom order request (${placedOrder.id}): ${placedOrder.customWhat}. Please reach out with a quote.`
      : `Hi Brielle Juici Press! I just placed order ${placedOrder.id} (${placedOrder.items.map((i) => `${i.qty}x ${i.flavor} ${i.size}ml`).join(', ')}) — Total ${formatCedi(placedOrder.orderTotal)}. Needed by ${formatDateGhana(placedOrder.neededBy)}.`
    : '';

  const waHref = `https://wa.me/${(config.whatsapp || '233593953835').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(whatsappMsg)}`;

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />
      <main className="mx-auto max-w-2xl px-4 sm:px-6 py-8 pb-[calc(6.75rem+env(safe-area-inset-bottom))] md:pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="min-w-0">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Order form</h1>
          <p className="text-sm text-neutral-400 mt-1">
            Order 100% cold-pressed fruit beverages in 250ml, 350ml, or 500ml bottles for chilled delivery across Accra. No added sugar or water.
          </p>
        </div>
        <Link href="/catalog" className="cta-nav min-h-[44px] shrink-0 text-sm text-white hover:text-white font-medium inline-flex items-center gap-1">
          <ChevronLeft className="h-4 w-4" /> Catalog
        </Link>
      </div>

      {storageWarning && (
        <div className="mb-4 rounded-lg bg-white/10 border border-white/15 text-white text-sm px-4 py-3">
          Storage isn&apos;t available right now — orders can&apos;t be saved in this preview.
        </div>
      )}

      {placedOrder ? (
        <Card>
          <CardContent className="p-6 md:p-8 text-center">
            <CheckCircle2 className="h-14 w-14 mx-auto text-white mb-4 animate-hit-pop" />
            <h2 className="text-xl font-semibold mb-1">Order received</h2>
            <p className="text-sm text-neutral-400 mb-4">Save this reference and share it with Brielle Juici Press to confirm.</p>
            <div className="font-mono text-lg font-bold bg-white/10 text-white border border-white/15 rounded-xl px-4 py-3 mb-6 tracking-wide break-all">
              {placedOrder.id}
            </div>

            {placedOrder.orderType === 'custom' ? (
              <div className="text-left text-sm text-neutral-400 space-y-1 mb-4">
                <p>{placedOrder.customWhat}</p>
                <p className="text-neutral-400">We&apos;ll follow up with a custom quote.</p>
              </div>
            ) : (
              <div className="text-left mb-4">
                <div className="space-y-2">
                  {placedOrder.items.map((i, idx) => (
                    <div key={idx} className="flex items-center justify-between text-sm">
                      <span className="text-neutral-400">{i.qty} &times; {i.flavor} {i.size}ml</span>
                      <span className="font-mono">{formatCedi(i.lineTotal)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between font-bold border-t border-white/8 mt-3 pt-3">
                  <span>Total</span>
                  <span className="font-mono">{formatCedi(placedOrder.orderTotal)}</span>
                </div>
              </div>
            )}

            {config.whatsapp && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full bg-white text-black font-semibold rounded-xl py-3.5 mb-2 text-center transition-all hover:bg-neutral-200 hover:shadow-[0_10px_25px_-10px_rgba(255,255,255,0.35)] active:scale-[0.99]"
              >
                Confirm via WhatsApp
              </a>
            )}
            <Button variant="outline" className="w-full" onClick={resetOrderForm}>
              Place another order
            </Button>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6 animate-rise">
          <Card>
            <CardContent className="p-5 md:p-6 space-y-5">
              <div>
                <h2 className="text-base font-semibold mb-2">Who&apos;s ordering?</h2>
                <div className="flex rounded-full border border-white/8 bg-white/10 p-1">
                  {([
                    { key: 'retail', label: 'Individual' },
                    { key: 'wholesale', label: 'Wholesale' },
                    { key: 'custom', label: 'Custom' },
                  ] as { key: OrderType; label: string }[]).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setOrderType(opt.key)}
                      className={cn(
                        'cta-base min-h-[44px] sm:min-h-[38px] flex-1 rounded-full py-2 text-xs font-bold transition-colors',
                        orderType === opt.key ? 'bg-white text-black' : 'text-neutral-400 hover:text-neutral-200'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {orderType !== 'wholesale' && (
                <div>
                  <Label htmlFor="custName">{orderType === 'custom' ? 'Name / business name' : 'Full name'}</Label>
                  <Input
                    id="custName"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    required
                    className="mt-1"
                  />
                </div>
              )}

              {orderType === 'wholesale' && (
                <div className="space-y-4 rounded-lg bg-white/5 border border-white/8 p-4">
                  <p className="text-xs text-neutral-400">Wholesale for cafés, offices, hotels, supermarkets &amp; more.</p>
                  <div>
                    <Label htmlFor="bizName">Business name</Label>
                    <Input id="bizName" value={bizName} onChange={(e) => setBizName(e.target.value)} required className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="bizContact">Contact person</Label>
                    <Input id="bizContact" value={bizContact} onChange={(e) => setBizContact(e.target.value)} required className="mt-1" />
                  </div>
                  <div>
                    <Label htmlFor="bizType">Business type</Label>
                    <select
                      id="bizType"
                      value={bizType}
                      onChange={(e) => setBizType(e.target.value)}
                      required
                      className="mt-1 min-h-[44px] h-11 sm:h-10 w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-3 py-2 text-base sm:text-sm focus:border-neutral-400 focus:ring-2 focus:ring-neutral-400/30 focus:outline-none"
                    >
                      <option value="" disabled>Select business type</option>
                      <option>Supermarket</option>
                      <option>Hotel</option>
                      <option>Gym</option>
                      <option>Hospital</option>
                      <option>Café</option>
                      <option>Office</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  {bizType === 'Other' && (
                    <div>
                      <Label htmlFor="bizTypeOther">Tell us what kind of business</Label>
                      <Input id="bizTypeOther" value={bizTypeOther} onChange={(e) => setBizTypeOther(e.target.value)} className="mt-1" />
                    </div>
                  )}
                  <div>
                    <Label htmlFor="frequency">Order frequency</Label>
                    <select
                      id="frequency"
                      value={frequency}
                      onChange={(e) => setFrequency(e.target.value)}
                      className="mt-1 min-h-[44px] h-11 sm:h-10 w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-3 py-2 text-base sm:text-sm focus:border-neutral-400 focus:ring-2 focus:ring-neutral-400/30 focus:outline-none"
                    >
                      <option value="one-time">One-time</option>
                      <option value="weekly">Weekly</option>
                      <option value="biweekly">Bi-weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                  <p className="text-xs text-neutral-400">For recurring orders, we&apos;ll confirm a standing schedule with you.</p>
                </div>
              )}

              <div>
                <Label htmlFor="phone">Phone (WhatsApp preferred)</Label>
                <Input id="phone" type="tel" placeholder="e.g. 024 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} required className="mt-1" />
              </div>
              <div>
                <Label htmlFor="neededBy">Needed by</Label>
                <Input id="neededBy" type="date" min={today} value={neededBy} onChange={(e) => setNeededBy(e.target.value)} required className="mt-1 min-w-0" />
              </div>
            </CardContent>
          </Card>

          {orderType !== 'custom' && (
            <Card>
              <CardContent className="p-5 md:p-6 space-y-4">
                <h2 className="text-base font-semibold">Delivery</h2>
                <div className="flex rounded-full border border-white/8 bg-white/10 p-1">
                  {([
                    { key: 'delivery', label: 'Delivery' },
                    { key: 'pickup', label: 'Pickup' },
                  ] as { key: 'delivery' | 'pickup'; label: string }[]).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setFulfillment(opt.key)}
                      className={cn(
                        'cta-base min-h-[44px] sm:min-h-[38px] flex-1 rounded-full py-2 text-xs font-bold transition-colors',
                        fulfillment === opt.key ? 'bg-white text-black' : 'text-neutral-400 hover:text-neutral-200'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {fulfillment === 'delivery' && (
                  <div>
                    <Label htmlFor="address" className="required:after:content-['*']">Delivery address</Label>
                    <textarea
                      id="address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      required
                      placeholder="Street, area, landmark"
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-3 py-2 text-base sm:text-sm min-h-[72px] focus:border-neutral-400 focus:ring-2 focus:ring-neutral-400/30 focus:outline-none"
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {showFlavorSections && (
            <Card>
              <CardContent className="p-5 md:p-6 space-y-4">
                <h2 className="text-base font-semibold">Choose your juice</h2>
                <div className="space-y-4">
                  {FLAVORS.map((flavor) => {
                    const size = pickSizes[flavor.name] ?? 250;
                    const qty = pickQtys[flavor.name] ?? 1;
                    const unitPrice = getUnitPrice(prices, flavor.name, size, orderType, totalQty);
                    return (
                      <div key={flavor.name} className="rounded-xl border border-white/8 p-4 transition-all duration-300 hover:border-white/15 hover:shadow-sm">
                        <div className="flex items-center gap-3 mb-3">
                          <Badge variant="lime" className="h-9 w-9 rounded-full text-xs shrink-0">
                            {getInitials(flavor.name)}
                          </Badge>
                          <div>
                            <p className="font-semibold leading-tight">{flavor.name}</p>
                            <p className="text-xs text-neutral-400">{flavor.blend}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="flex rounded-full border border-white/8 overflow-hidden">
                            {SIZES.map((s) => (
                              <button
                                key={s}
                                type="button"
                                onClick={() => setPickSizes((prev) => ({ ...prev, [flavor.name]: s }))}
                                className={cn(
                                  'cta-touch px-3 py-1.5 text-xs font-semibold transition-colors',
                                  size === s ? 'bg-white text-black' : 'text-neutral-400 hover:text-neutral-200'
                                )}
                              >
                                {s}ml
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center rounded-full border border-white/8">
                            <button
                              type="button"
                              aria-label={`Decrease ${flavor.name} quantity`}
                              onClick={() => setPickQtys((prev) => ({ ...prev, [flavor.name]: Math.max(1, qty - 1) }))}
                              className="cta-touch w-9 h-9 sm:w-8 sm:h-8 text-neutral-500 hover:bg-white/10 rounded-full flex items-center justify-center"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[20px] text-center font-mono text-sm">{qty}</span>
                            <button
                              type="button"
                              aria-label={`Increase ${flavor.name} quantity`}
                              onClick={() => setPickQtys((prev) => ({ ...prev, [flavor.name]: Math.min(999, qty + 1) }))}
                              className="cta-touch w-9 h-9 sm:w-8 sm:h-8 text-neutral-500 hover:bg-white/10 rounded-full flex items-center justify-center"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <Button
                            type="button"
                            variant="default"
                            size="sm"
                            className="ml-auto rounded-full"
                            onClick={() => {
                              addOrderItem(flavor.name, size, qty);
                              setPickQtys((prev) => ({ ...prev, [flavor.name]: 1 }));
                            }}
                          >
                            Add
                          </Button>
                        </div>
                        <p className="mt-2 font-mono text-xs text-neutral-400">
                          {unitPrice > 0 ? `${formatCedi(unitPrice)} / bottle` : 'Price to be confirmed'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {showFlavorSections && (
            <Card className="border-white border-2">
              <CardContent className="p-5 md:p-6">
                <h3 className="font-semibold mb-2">Your order</h3>
                {orderItems.length === 0 ? (
                  <p className="text-sm text-neutral-400 text-center pb-2">No items yet — add juice above.</p>
                ) : (
                  <div>
                    {orderItems.map((item, idx) => {
                      const unitPrice = getUnitPrice(prices, item.flavor, item.size, orderType, totalQty);
                      return (
                        <div key={`${item.flavor}-${item.size}-${idx}`} className="flex items-center gap-2 py-1.5 text-sm">
                          <span className="min-w-0 flex-1 truncate text-neutral-400">{item.qty} &times; {item.flavor} {item.size}ml</span>
                          <span className="shrink-0 font-mono">{formatCedi(unitPrice * item.qty)}</span>
                          <button
                            type="button"
                            onClick={() => removeOrderItem(idx)}
                            aria-label={`Remove ${item.flavor} ${item.size}ml`}
                            className="cta-base cta-touch h-9 w-9 shrink-0 rounded-md text-neutral-400 hover:bg-white/5 hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                    {!anyPriced && (
                      <p className="text-xs text-neutral-400 mt-2">Prices not yet set — your total will be confirmed by Brielle Juici Press.</p>
                    )}
                    {tierMessage() && (
                      <p className="text-xs text-neutral-400 mt-2 bg-white/5 rounded-lg px-3 py-2">{tierMessage()}</p>
                    )}
                    <div className="flex justify-between font-bold font-mono border-t border-white/8 mt-3 pt-3">
                      <span>Total</span>
                      <span>{formatCedi(renderSubtotal)}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {orderType !== 'custom' && (
            <Card>
              <CardContent className="p-5 md:p-6 space-y-4">
                <h2 className="text-base font-semibold">Payment</h2>
                <div>
                  <Label htmlFor="paymentMethod">Payment method</Label>
                  <select
                    id="paymentMethod"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    required
                    className="mt-1 min-h-[44px] h-11 sm:h-10 w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-3 py-2 text-base sm:text-sm focus:border-neutral-400 focus:ring-2 focus:ring-neutral-400/30 focus:outline-none"
                  >
                    <option value="" disabled>Select payment method</option>
                    <option value="cash">Cash</option>
                    <option value="momo">Mobile Money</option>
                    <option value="bank">Bank transfer</option>
                    <option value="invoice" disabled={orderType === 'retail'}>
                      Invoice (wholesale)
                    </option>
                  </select>
                </div>
              </CardContent>
            </Card>
          )}

          {orderType === 'custom' && (
            <Card>
              <CardContent className="p-5 md:p-6 space-y-4">
                <h2 className="text-base font-semibold">Tell us more</h2>
                <p className="text-sm text-neutral-400 -mt-2">
                  Looking for your own flavor blend or private-label bottles with your branding? Tell us what you have in mind and we&apos;ll follow up with a custom quote.
                </p>
                <div>
                  <Label htmlFor="customWhat">What are you looking for?</Label>
                  <textarea
                    id="customWhat"
                    value={customWhat}
                    onChange={(e) => setCustomWhat(e.target.value)}
                    required
                    placeholder="e.g. private-label bottles with our own logo, a custom flavor blend, personalised labels for an event..."
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-3 py-2 text-base sm:text-sm min-h-[72px] focus:border-neutral-400 focus:ring-2 focus:ring-neutral-400/30 focus:outline-none"
                  />
                </div>
                <div>
                  <Label htmlFor="customPurpose">Purpose</Label>
                  <select
                    id="customPurpose"
                    value={customPurpose}
                    onChange={(e) => setCustomPurpose(e.target.value)}
                    className="mt-1 min-h-[44px] h-11 sm:h-10 w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-3 py-2 text-base sm:text-sm focus:border-neutral-400 focus:ring-2 focus:ring-neutral-400/30 focus:outline-none"
                  >
                    <option value="" disabled>Select purpose</option>
                    <option value="private-label">Private label / resale</option>
                    <option value="event">Event or personal celebration</option>
                    <option value="corporate">Corporate gifting</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <Label htmlFor="customQty">Estimated quantity</Label>
                  <Input id="customQty" type="number" min={0} placeholder="Approximate is fine" value={customQty} onChange={(e) => setCustomQty(e.target.value)} className="mt-1" />
                </div>
                <p className="text-xs text-neutral-400">Have a logo or design ready? You can share it with us on WhatsApp once we connect.</p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-5 md:p-6">
              <Label htmlFor="notes">Anything else we should know?</Label>
              <textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional"
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-3 py-2 text-base sm:text-sm min-h-[64px] focus:border-neutral-400 focus:ring-2 focus:ring-neutral-400/30 focus:outline-none"
              />
              {formError && <p className="text-white text-sm font-semibold mt-3">{formError}</p>}
              {needsSignIn && (
                <p className="mt-2 text-xs text-neutral-300">
                  <Link href="/account?next=/order" className="font-bold text-white underline">
                    Sign in to place your order
                  </Link>
                </p>
              )}
              <Button
                type="submit"
                variant="lime"
                size="lg"
                className="w-full mt-4"
                state={submitting ? 'loading' : formError ? 'error' : 'idle'}
                loadingLabel="Placing order…"
                disabled={submitting}
              >
                Place order
              </Button>
            </CardContent>
          </Card>
        </form>
      )}
      </main>
    </div>
  );
}
