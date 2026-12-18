'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import { useCartStore } from '@/hooks/store';
import { useAuth } from '@/lib/auth/auth-context';
import {
  Truck, CreditCard, Banknote, CheckCircle2, ArrowRight, ArrowLeft, Tag, ShoppingBag, Lock, Leaf, Sparkles, Smartphone, AlertCircle } from 'lucide-react';
import { Reveal } from '@/components/motion/Reveal';
import { COUPONS } from '@/lib/data';
import { Button } from '@/components/ui/button';
import { NavigationCtaLink } from '@/components/motion/CtaButtons';
import { openBrielleAssistant } from '@/lib/support/assistant-events';

type PricingQuote = {
  items: Array<{ productId: string; name: string; slug: string; price: number; quantity: number; image: string }>;
  rawSubtotal: number;
  discount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  couponCode: string | null;
  currency: string;
};

type QuoteError = { error?: string; code?: string };

type CreatedOrder = { id: string; uuid?: string; orderNumber: string };

type SavedAddress = {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  address_line1: string;
  area: string | null;
  delivery_instructions: string | null;
  is_default: boolean;
};

function createIdempotencyKey(prefix: string): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type PaymentChannels = {
  success: boolean;
  mode: 'test' | 'live';
  card: boolean;
  mobileMoney: boolean;
  note: string;
};

type InitializedPayment = {
  kind: 'redirect' | 'mobile_money';
  reference: string;
  orderNumber: string;
  mode: 'test' | 'live';
  status: string;
  authorizationUrl?: string;
  displayText?: string;
};

const ACCRA_AREAS = [
  'East Legon',
  'Airport Residential',
  'Cantonments',
  'Osu / Oxford Street',
  'Labone',
  'Ridge / North Ridge',
  'Dzorwulu',
  'Spintex Road',
  'Ashaley Botwe',
  'Madina / Adenta',
  'Achimota',
  'Legon Campus',
  'Tema (Comm 1-12)',
  'Dansoman',
  'Other Greater Accra Area',
];

export default function CheckoutPage() {
  const router = useRouter();
  const { items, clearCart } = useCartStore();
  const { user, isLoading: authLoading } = useAuth();

  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [isProcessing, setIsProcessing] = React.useState(false);

  // Form Fields
  const [name, setName] = React.useState('Nana Mensah');
  const [phone, setPhone] = React.useState('+233 24 567 8901');
  const [email, setEmail] = React.useState('nana.mensah@gmail.com');
  const [area, setArea] = React.useState('East Legon');
  const [address, setAddress] = React.useState('14 Boundary Road, near American House');
  const [notes, setNotes] = React.useState('Please call when at the gate. Keep chilled.');
  const [savedAddresses, setSavedAddresses] = React.useState<SavedAddress[]>([]);
  const [step1Error, setStep1Error] = React.useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = React.useState(false);
  const dirtyDeliveryRef = React.useRef(false);
  const dirtyMomoRef = React.useRef(false);

  // Payment
  const [paymentMethod, setPaymentMethod] = React.useState<'mtn_momo' | 'telecel_cash' | 'at_money' | 'card' | 'cod'>('mtn_momo');
  const [momoNumber, setMomoNumber] = React.useState('0245678901');
  const [channels, setChannels] = React.useState<PaymentChannels | null>(null);
  const [paymentError, setPaymentError] = React.useState<string | null>(null);

  // Coupon
  const [couponCode, setCouponCode] = React.useState('');
  const [appliedDiscount, setAppliedDiscount] = React.useState<{ code: string } | null>(null);
  const [couponError, setCouponError] = React.useState('');
  const [requestedCouponCode, setRequestedCouponCode] = React.useState<string | null>(null);
  const [quote, setQuote] = React.useState<PricingQuote | null>(null);
  const [idempotencyKey, setIdempotencyKey] = React.useState(() => createIdempotencyKey('order'));
  const [paymentIdempotencyKey, setPaymentIdempotencyKey] = React.useState(() => createIdempotencyKey('pay'));

  const cartKey = JSON.stringify(items.map((item) => ({ productId: item.productId, quantity: item.quantity })));

  const applySavedAddress = React.useCallback((saved: SavedAddress) => {
    dirtyDeliveryRef.current = true;
    setName(saved.recipient_name);
    setPhone(saved.phone);
    setAddress(saved.address_line1);
    if (saved.area && ACCRA_AREAS.includes(saved.area)) setArea(saved.area);
    setNotes(saved.delivery_instructions ?? '');
    if (!dirtyMomoRef.current) setMomoNumber(saved.phone);
    setStep1Error(null);
  }, []);

  React.useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => {
      if (!dirtyDeliveryRef.current) {
        if (user.name) setName(user.name);
        if (user.email) setEmail(user.email);
        if (user.phone) setPhone(user.phone);
      }
      if (!dirtyMomoRef.current && user.phone) {
        setMomoNumber(user.phone);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user]);

  React.useEffect(() => {
    if (!user) {
      const clearTimer = window.setTimeout(() => {
        setSavedAddresses([]);
      }, 0);
      return () => window.clearTimeout(clearTimer);
    }
    const controller = new AbortController();
    fetch('/api/account/addresses', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load addresses'))))
      .then((data: { addresses?: SavedAddress[] }) => {
        if (controller.signal.aborted) return;
        const list = Array.isArray(data.addresses) ? data.addresses : [];
        setSavedAddresses(list);
        const preferred = list.find((entry) => entry.is_default) ?? list[0];
        if (preferred && !dirtyDeliveryRef.current) {
          setName(preferred.recipient_name || user.name || '');
          setPhone(preferred.phone || user.phone || '');
          setAddress(preferred.address_line1 || '');
          if (preferred.area && ACCRA_AREAS.includes(preferred.area)) setArea(preferred.area);
          setNotes(preferred.delivery_instructions ?? '');
          if (!dirtyMomoRef.current && preferred.phone) setMomoNumber(preferred.phone);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [user]);

  React.useEffect(() => {
    const controller = new AbortController();
    const quoteItems = JSON.parse(cartKey) as Array<{ productId: string; quantity: number }>;
    const timeout = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/pricing/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: quoteItems, couponCode: requestedCouponCode }),
          signal: controller.signal,
        });
        const data = (await res.json()) as PricingQuote & QuoteError;
        if (controller.signal.aborted) return;

        if (!res.ok) {
          setAppliedDiscount(null);
          const hints = requestedCouponCode ? `Try ${COUPONS.map((entry) => entry.code).join(', ')}` : '';
          setCouponError(data.error ? `${data.error}${hints ? `. ${hints}` : ''}` : 'Unable to calculate pricing.');
          if (requestedCouponCode) {
            const fallbackRes = await fetch('/api/pricing/quote', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ items: quoteItems, couponCode: null }),
              signal: controller.signal,
            });
            if (fallbackRes.ok && !controller.signal.aborted) {
              const fallbackData = (await fallbackRes.json()) as PricingQuote;
              setQuote(fallbackData);
            }
          }
          return;
        }

        setQuote(data);
        setCouponError('');
        setAppliedDiscount(data.couponCode ? { code: data.couponCode } : null);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error(err);
        if (requestedCouponCode) setCouponError('Unable to validate coupon. Please try again.');
      }
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [cartKey, requestedCouponCode]);

  React.useEffect(() => {
    const controller = new AbortController();
    fetch('/api/payments/channels', { signal: controller.signal })
      .then((res) => res.json())
      .then((data: PaymentChannels) => {
        if (controller.signal.aborted) return;
        setChannels(data);
        setPaymentMethod((current) => {
          if (current === 'card' && !data.card) {
            return data.mobileMoney ? 'mtn_momo' : 'cod';
          }
          if (current !== 'card' && current !== 'cod' && !data.mobileMoney) {
            return data.card ? 'card' : 'cod';
          }
          return current;
        });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const rawSubtotal = quote?.rawSubtotal ?? 0;
  const discountAmount = quote?.discount ?? 0;
  const deliveryFee = quote?.deliveryFee ?? 0;
  const total = quote?.total ?? 0;

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    const clean = couponCode.trim().toUpperCase();
    setRequestedCouponCode(clean || null);
    if (!clean) setAppliedDiscount(null);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setPaymentError(null);
    setNeedsSignIn(false);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          customer: name.trim(),
          email: email.trim() || undefined,
          phone: phone.trim(),
          address: address.trim(),
          area,
          deliveryInstructions: notes.trim(),
          couponCode: appliedDiscount?.code ?? null,
          paymentProvider: paymentMethod,
          items: JSON.parse(cartKey) as Array<{ productId: string; quantity: number }>,
          idempotencyKey,
        }),
      });

      const data = (await res.json()) as { success?: boolean; order?: CreatedOrder; error?: string };
      if (!res.ok || !data.success || !data.order) {
        if (res.status === 401) {
          setNeedsSignIn(true);
          setPaymentError('Please sign in to your account to complete checkout.');
        } else {
          setPaymentError(data.error || 'Failed to place order');
          setIdempotencyKey(createIdempotencyKey('order'));
        }
        setIsProcessing(false);
        return;
      }

      const order = data.order;
      const orderTarget = order.uuid ?? order.id;

      if (paymentMethod === 'cod') {
        clearCart();
        router.push(`/checkout/confirmation/${order.id}`);
        return;
      }

      const initRes = await fetch('/api/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: orderTarget,
          channel: paymentMethod === 'card' ? 'card' : 'mobile_money',
          mobileProvider: paymentMethod === 'card' ? undefined : paymentMethod,
          phone: paymentMethod === 'card' ? undefined : momoNumber.trim(),
          idempotencyKey: paymentIdempotencyKey,
        }),
      });
      const initData = (await initRes.json()) as {
        success?: boolean;
        payment?: InitializedPayment;
        error?: string;
        code?: string;
      };

      if (!initRes.ok || !initData.success || !initData.payment) {
        setPaymentError(initData.error || 'Payment could not be started');
        setPaymentIdempotencyKey(createIdempotencyKey('pay'));
        clearCart();
        router.push(`/checkout/confirmation/${order.id}?payment=init_failed`);
        return;
      }

      const payment = initData.payment;
      clearCart();

      if (payment.kind === 'redirect' && payment.authorizationUrl) {
        window.location.assign(payment.authorizationUrl);
        return;
      }

      setIsProcessing(false);
      router.replace(
        `/checkout/confirmation/${order.id}?reference=${encodeURIComponent(payment.reference)}&payment=awaiting_approval`
      );
    } catch (err) {
      console.error(err);
      setIdempotencyKey(createIdempotencyKey('order'));
      setPaymentError('Unable to complete checkout. Please check your orders and try again.');
      setIsProcessing(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-[#050508] text-white flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center text-neutral-400 mb-4 animate-breathe">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Your Cart is Empty</h2>
          <p className="text-neutral-400 text-sm max-w-sm mb-6">
            Add cold-pressed juices to your cart before proceeding to checkout.
          </p>
          <NavigationCtaLink href="/menu" variant="primary" size="md">
            Explore Juices Menu
          </NavigationCtaLink>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 sm:py-8 space-y-6 sm:space-y-8">
        {/* Header & Step Tracker */}
        <Reveal className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-white text-xs font-bold tracking-[0.2em] uppercase">
                SECURE CHECKOUT
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
                Complete Your Order
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <div className="flex items-center gap-2 text-xs text-neutral-400 bg-white/5 px-3 py-1.5 rounded-full border border-white/8">
                <Lock className="w-3.5 h-3.5 text-white" />
                <span>256-bit SSL Encrypted Payment</span>
              </div>
              <button
                type="button"
                data-tour="checkout-help"
                onClick={() => openBrielleAssistant({ mode: 'customer' })}
                className="cta-base min-h-[36px] flex items-center gap-1.5 text-xs font-semibold text-neutral-200 bg-white/5 hover:bg-white/10 hover:text-white px-3 py-1.5 rounded-full border border-white/15"
              >
                <Sparkles className="w-3.5 h-3.5 text-white" />
                <span>Checkout Help</span>
              </button>
              <div className="flex lg:hidden items-center gap-2 text-xs font-bold text-white bg-white/10 px-3 py-1.5 rounded-full border border-white/15">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{items.length} item{items.length !== 1 ? 's' : ''} · GH₵ {total.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Stepper */}
          <div
            data-tour="checkout-steps"
            className="flex items-center gap-2 sm:gap-3 pt-2"
            role="navigation"
            aria-label="Checkout progress"
          >
            {[
              { num: 1, label: 'Delivery Details' },
              { num: 2, label: 'Payment Gateway' },
              { num: 3, label: 'Review & Confirm' },
            ].map((s, idx) => (
              <React.Fragment key={s.num}>
                <button
                  type="button"
                  disabled={s.num >= step}
                  aria-current={step === s.num ? 'step' : undefined}
                  onClick={() => s.num < step && setStep(s.num as 1 | 2 | 3)}
                  className={`flex items-center gap-2 text-left rounded-full pr-1 transition-opacity ${
                    s.num < step ? 'cursor-pointer hover:opacity-85' : 'cursor-default'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      step === s.num
                        ? 'bg-white text-black shadow-[0_0_12px_rgba(255,255,255,0.4)]'
                        : step > s.num
                        ? 'bg-neutral-700 text-white'
                        : 'bg-white/10 text-neutral-400'
                    }`}
                  >
                    {step > s.num ? <CheckCircle2 className="w-4 h-4" /> : s.num}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      step === s.num ? 'text-white' : step > s.num ? 'text-neutral-300 hidden sm:inline' : 'text-neutral-500 hidden md:inline'
                    }`}
                  >
                    {s.label}
                  </span>
                </button>
                {idx < 2 && (
                  <div
                    className={`h-[1px] flex-1 max-w-[80px] transition-colors ${
                      step > idx + 1 ? 'bg-white' : 'bg-white/10'
                    }`}
                  />
                )}
              </React.Fragment>
            ))}
          </div>
        </Reveal>

        {/* 2-Column Grid: Form + Order Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Form Area (7 cols) */}
          <div data-tour="checkout-form" className="lg:col-span-7 space-y-6">
            {/* Step 1: Delivery Information */}
            {step === 1 && (
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  const cleanName = name.trim();
                  const cleanPhone = phone.trim();
                  const cleanAddress = address.trim();
                  if (!cleanName || !cleanPhone || !cleanAddress) {
                    setStep1Error('Please fill in your name, phone, and delivery address.');
                    alert('Please fill in your name, phone, and delivery address.');
                    return;
                  }
                  if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
                    setStep1Error('Please enter a valid email address for your receipt.');
                    return;
                  }
                  setStep1Error(null);
                  setStep(2);
                }}
                className="p-5 sm:p-8 rounded-3xl bg-[#0b0b0b] border border-white/8 space-y-6 animate-rise"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-white/10 text-white flex items-center justify-center">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-white">Accra Delivery Address</h2>
                    <p className="text-xs text-neutral-400">Where should our cold-chain courier deliver your juices?</p>
                  </div>
                </div>

                {!authLoading && !user && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs text-neutral-300">
                    <span>Sign in to use saved addresses and track your delivery live.</span>
                    <Link
                      href="/account?next=/checkout"
                      className="font-bold text-white underline underline-offset-2 hover:text-neutral-200"
                    >
                      Sign in
                    </Link>
                  </div>
                )}

                {user && savedAddresses.length > 0 && (
                  <div className="space-y-1.5 text-xs">
                    <span className="text-neutral-400 font-medium">Saved Addresses</span>
                    <div className="flex flex-wrap gap-2">
                      {savedAddresses.map((saved) => (
                        <button
                          key={saved.id}
                          type="button"
                          onClick={() => applySavedAddress(saved)}
                          className="cta-base cta-touch rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-left text-xs text-neutral-200 hover:border-white/25 hover:bg-white/10 hover:text-white transition-colors"
                        >
                          <span className="font-semibold text-white">{saved.label}</span>
                          {saved.area ? <span className="text-neutral-400"> · {saved.area}</span> : null}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs text-neutral-300 font-medium">Recipient Name *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        dirtyDeliveryRef.current = true;
                        setName(e.target.value);
                        setStep1Error(null);
                      }}
                      placeholder="e.g. Nana Mensah"
                      className="w-full h-11 px-3.5 rounded-xl bg-white/5 border border-white/10 text-base sm:text-sm text-white transition-all duration-300 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/40 focus:bg-white/[0.07]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-neutral-300 font-medium">WhatsApp / Phone Number *</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => {
                        dirtyDeliveryRef.current = true;
                        setPhone(e.target.value);
                        setStep1Error(null);
                      }}
                      placeholder="+233 24 XXX XXXX"
                      className="w-full h-11 px-3.5 rounded-xl bg-white/5 border border-white/10 text-base sm:text-sm text-white transition-all duration-300 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/40 focus:bg-white/[0.07]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs text-neutral-300 font-medium">Delivery Neighborhood *</label>
                    <select
                      value={area}
                      onChange={(e) => {
                        dirtyDeliveryRef.current = true;
                        setArea(e.target.value);
                      }}
                      className="w-full h-11 px-3.5 rounded-xl bg-[#0b0b0b] border border-white/10 text-base sm:text-sm text-white transition-all duration-300 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/40"
                    >
                      {ACCRA_AREAS.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-neutral-300 font-medium">Email Address (for receipt)</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        dirtyDeliveryRef.current = true;
                        setEmail(e.target.value);
                        setStep1Error(null);
                      }}
                      placeholder="nana@example.com"
                      className="w-full h-11 px-3.5 rounded-xl bg-white/5 border border-white/10 text-base sm:text-sm text-white transition-all duration-300 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/40 focus:bg-white/[0.07]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-neutral-300 font-medium">Street Address / Landmark *</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => {
                      dirtyDeliveryRef.current = true;
                      setAddress(e.target.value);
                      setStep1Error(null);
                    }}
                    placeholder="House/Plot number, street name, close to landmark"
                    className="w-full h-11 px-3.5 rounded-xl bg-white/5 border border-white/10 text-base sm:text-sm text-white transition-all duration-300 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/40 focus:bg-white/[0.07]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-neutral-300 font-medium">Delivery Notes / Cold-Chain Instructions</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => {
                      dirtyDeliveryRef.current = true;
                      setNotes(e.target.value);
                    }}
                    placeholder="e.g. Ring the bell at gate. Leave with security in fridge if not home."
                    className="w-full p-3 rounded-xl bg-white/5 border border-white/10 text-base sm:text-sm text-white transition-all duration-300 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/40 focus:bg-white/[0.07]"
                  />
                </div>

                {step1Error && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-200 text-xs">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{step1Error}</span>
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <Button
                    type="submit"
                    variant="checkout"
                    size="lg"
                    state={step1Error ? 'error' : 'idle'}
                    showStateIcon={false}
                    className="w-full sm:w-auto px-6 text-xs"
                  >
                    <span>Proceed to Payment</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Button>
                </div>
              </form>
            )}

            {/* Step 2: Payment Gateway Selection */}
            {step === 2 && (
              <div className="p-5 sm:p-8 rounded-3xl bg-[#0b0b0b] border border-white/8 space-y-6 animate-rise">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="w-10 h-10 shrink-0 rounded-xl bg-white/10 text-white flex items-center justify-center">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold text-white">Select Payment Method</h2>
                      <p className="text-xs text-neutral-400">Instant Mobile Money, Card via Paystack, or Cash</p>
                    </div>
                  </div>

                  <span className="shrink-0 text-[10px] text-white bg-white/10 border border-white/20 px-2.5 py-0.5 rounded-full font-bold">
                    {channels?.mode === 'live' ? 'Paystack Live' : 'Paystack Test Mode'}
                  </span>
                </div>

                {/* Payment Option Cards */}
                <div className="space-y-3">
                  {/* MTN Mobile Money */}
                  <label
                    onClick={() => {
                      if (channels && !channels.mobileMoney) return;
                      setPaymentError(null);
                      setPaymentMethod('mtn_momo');
                    }}
                    className={`flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border transition-all ${
                      channels && !channels.mobileMoney
                        ? 'opacity-50 cursor-not-allowed bg-white/[0.02] border-white/5'
                        : paymentMethod === 'mtn_momo'
                        ? 'cursor-pointer bg-white/10 border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                        : 'cursor-pointer bg-white/5 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5">
                      <div className="w-10 h-10 shrink-0 rounded-xl bg-white/20 text-white flex items-center justify-center font-bold text-xs">
                        MTN
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-white">MTN Mobile Money (MoMo)</p>
                        <p className="text-[11px] text-neutral-400">
                          {channels && !channels.mobileMoney
                            ? 'Currently unavailable on merchant gateway'
                            : 'Instant prompt to your phone for PIN approval'}
                        </p>
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="paymentMethod"
                      disabled={Boolean(channels && !channels.mobileMoney)}
                      checked={paymentMethod === 'mtn_momo'}
                      onChange={() => {
                        setPaymentError(null);
                        setPaymentMethod('mtn_momo');
                      }}
                      className="shrink-0 text-white focus:ring-0"
                    />
                  </label>

                  {/* Telecel Cash */}
                  <label
                    onClick={() => {
                      if (channels && !channels.mobileMoney) return;
                      setPaymentError(null);
                      setPaymentMethod('telecel_cash');
                    }}
                    className={`flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border transition-all ${
                      channels && !channels.mobileMoney
                        ? 'opacity-50 cursor-not-allowed bg-white/[0.02] border-white/5'
                        : paymentMethod === 'telecel_cash'
                        ? 'cursor-pointer bg-white/10 border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                        : 'cursor-pointer bg-white/5 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5">
                      <div className="w-10 h-10 shrink-0 rounded-xl bg-white/20 text-white flex items-center justify-center font-bold text-xs">
                        TC
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-white">Telecel Cash (Vodafone)</p>
                        <p className="text-[11px] text-neutral-400">
                          {channels && !channels.mobileMoney
                            ? 'Currently unavailable on merchant gateway'
                            : 'Enter your Telecel voucher or receive prompt'}
                        </p>
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="paymentMethod"
                      disabled={Boolean(channels && !channels.mobileMoney)}
                      checked={paymentMethod === 'telecel_cash'}
                      onChange={() => {
                        setPaymentError(null);
                        setPaymentMethod('telecel_cash');
                      }}
                      className="shrink-0 text-white focus:ring-0"
                    />
                  </label>

                  {/* AT Money */}
                  <label
                    onClick={() => {
                      if (channels && !channels.mobileMoney) return;
                      setPaymentError(null);
                      setPaymentMethod('at_money');
                    }}
                    className={`flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border transition-all ${
                      channels && !channels.mobileMoney
                        ? 'opacity-50 cursor-not-allowed bg-white/[0.02] border-white/5'
                        : paymentMethod === 'at_money'
                        ? 'cursor-pointer bg-white/10 border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                        : 'cursor-pointer bg-white/5 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5">
                      <div className="w-10 h-10 shrink-0 rounded-xl bg-white/20 text-white flex items-center justify-center font-bold text-xs">
                        ATL
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-white">AT Money (AirtelTigo)</p>
                        <p className="text-[11px] text-neutral-400">
                          {channels && !channels.mobileMoney
                            ? 'Currently unavailable on merchant gateway'
                            : 'Receive an on-screen and USSD approval prompt'}
                        </p>
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="paymentMethod"
                      disabled={Boolean(channels && !channels.mobileMoney)}
                      checked={paymentMethod === 'at_money'}
                      onChange={() => {
                        setPaymentError(null);
                        setPaymentMethod('at_money');
                      }}
                      className="shrink-0 text-white focus:ring-0"
                    />
                  </label>

                  {/* Debit / Credit Card via Paystack */}
                  <label
                    onClick={() => {
                      if (channels && !channels.card) return;
                      setPaymentError(null);
                      setPaymentMethod('card');
                    }}
                    className={`flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border transition-all ${
                      channels && !channels.card
                        ? 'opacity-50 cursor-not-allowed bg-white/[0.02] border-white/5'
                        : paymentMethod === 'card'
                        ? 'cursor-pointer bg-white/10 border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                        : 'cursor-pointer bg-white/5 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5">
                      <div className="w-10 h-10 shrink-0 rounded-xl bg-white/20 text-white flex items-center justify-center font-bold text-xs">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-white">Debit / Credit Card (Visa & Mastercard)</p>
                        <p className="text-[11px] text-neutral-400">
                          {channels && !channels.card
                            ? channels.note || 'Online card checkout requires Paystack configuration'
                            : 'Secure checkout powered by Paystack Ghana'}
                        </p>
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="paymentMethod"
                      disabled={Boolean(channels && !channels.card)}
                      checked={paymentMethod === 'card'}
                      onChange={() => {
                        setPaymentError(null);
                        setPaymentMethod('card');
                      }}
                      className="shrink-0 text-white focus:ring-0"
                    />
                  </label>

                  {/* Cash on Delivery */}
                  <label
                    onClick={() => {
                      setPaymentError(null);
                      setPaymentMethod('cod');
                    }}
                    className={`flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border cursor-pointer transition-all ${
                      paymentMethod === 'cod'
                        ? 'bg-white/10 border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                        : 'bg-white/5 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5">
                      <div className="w-10 h-10 shrink-0 rounded-xl bg-neutral-700 text-white flex items-center justify-center font-bold text-xs">
                        <Banknote className="w-5 h-5 text-white" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-white">Cash / POS on Delivery</p>
                        <p className="text-[11px] text-neutral-400">Pay the rider when your chilled bottles arrive</p>
                      </div>
                    </div>
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'cod'}
                      onChange={() => {
                        setPaymentError(null);
                        setPaymentMethod('cod');
                      }}
                      className="shrink-0 text-white focus:ring-0"
                    />
                  </label>
                </div>

                {/* Conditional Fields based on method */}
                {paymentMethod !== 'card' && paymentMethod !== 'cod' && (
                  <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-2 text-xs">
                    <label className="flex items-center gap-2 text-neutral-300 font-medium">
                      <Smartphone className="w-3.5 h-3.5" />
                      Mobile Money Number for Prompt
                    </label>
                    <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                      <input
                        type="tel"
                        value={momoNumber}
                        onChange={(e) => {
                          dirtyMomoRef.current = true;
                          setMomoNumber(e.target.value);
                          setPaymentError(null);
                        }}
                        placeholder="024 XXX XXXX"
                        className="min-w-0 flex-1 h-11 px-3 rounded-xl bg-white/5 border border-white/10 text-base sm:text-sm text-white focus:outline-none focus:border-white/20"
                      />
                      <span className="shrink-0 text-[11px] text-neutral-400">GH₵ {total.toFixed(2)} prompt</span>
                    </div>
                  </div>
                )}

                {paymentMethod === 'card' && (
                  <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-white font-semibold">
                      <Lock className="w-3.5 h-3.5" />
                      Card details are entered on Paystack
                    </div>
                    <p className="text-neutral-400 leading-relaxed">
                      After you confirm, you will be redirected to Paystack&apos;s secure checkout. Never enter card
                      numbers, CVV or bank PINs here. BRIELLE does not store card details.
                    </p>
                  </div>
                )}

                {paymentError && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-200 text-xs">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{paymentError}</span>
                  </div>
                )}

                <div className="pt-2 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 text-xs text-neutral-400 hover:text-white"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Delivery</span>
                  </button>

                  <Button
                    type="button"
                    variant="checkout"
                    size="lg"
                    state={paymentError ? 'error' : 'idle'}
                    showStateIcon={false}
                    onClick={() => {
                      if (paymentMethod !== 'card' && paymentMethod !== 'cod') {
                        if (channels && !channels.mobileMoney) {
                          setPaymentError('Mobile Money is currently unavailable. Please choose another method.');
                          return;
                        }
                        const digits = momoNumber.replace(/\D/g, '');
                        const validGh =
                          (digits.startsWith('0') && digits.length === 10) ||
                          (digits.startsWith('233') && digits.length === 12);
                        if (!validGh) {
                          setPaymentError('Enter a valid 10-digit Ghanaian Mobile Money number (e.g. 0245678901).');
                          return;
                        }
                      }
                      if (paymentMethod === 'card' && channels && !channels.card) {
                        setPaymentError('Card payments are currently unavailable. Please choose Cash on Delivery.');
                        return;
                      }
                      setPaymentError(null);
                      setStep(3);
                    }}
                    className="w-full sm:w-auto px-6 text-xs"
                  >
                    <span>Review Order</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Review & Place Order */}
            {step === 3 && (
              <div className="p-6 sm:p-8 rounded-3xl bg-[#0b0b0b] border border-white/8 space-y-6 animate-rise">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Review & Confirm Order</h2>
                    <p className="text-xs text-neutral-400">Double-check your juice selection and delivery address.</p>
                  </div>
                </div>

                {/* Summary Snapshot */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-1">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-bold text-white">Delivery Details</span>
                      <button onClick={() => setStep(1)} className="text-[11px] text-white hover:underline">
                        Edit
                      </button>
                    </div>
                    <p className="font-semibold text-white">{name}</p>
                    <p className="text-neutral-400">{phone}</p>
                    <p className="text-neutral-300 mt-1">{address}, {area}</p>
                    {notes && <p className="text-[10px] text-neutral-500 italic mt-1">&ldquo;{notes}&rdquo;</p>}
                  </div>

                  <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-1">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-bold text-white">Payment Selected</span>
                      <button onClick={() => setStep(2)} className="text-[11px] text-white hover:underline">
                        Edit
                      </button>
                    </div>
                    <p className="font-semibold text-white">
                      {paymentMethod === 'mtn_momo'
                        ? 'MTN Mobile Money'
                        : paymentMethod === 'telecel_cash'
                        ? 'Telecel Cash'
                        : paymentMethod === 'at_money'
                        ? 'AT Money (AirtelTigo)'
                        : paymentMethod === 'card'
                        ? 'Paystack Card'
                        : 'Cash on Delivery'}
                    </p>
                    <p className="text-neutral-400">Total to charge: GH₵ {total.toFixed(2)}</p>
                    <p className="text-[11px] text-white font-semibold mt-1">
                      Instant WhatsApp & SMS receipt
                    </p>
                  </div>
                </div>

                {paymentError && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-200 text-xs">
                    <span className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{paymentError}</span>
                    </span>
                    {needsSignIn && (
                      <Link
                        href="/account?next=/checkout"
                        className="rounded-full bg-white px-3 py-1 font-bold text-black hover:bg-neutral-200 transition-colors"
                      >
                        Sign In
                      </Link>
                    )}
                  </div>
                )}

                {/* Place Order CTA */}
                <div className="pt-2 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => setStep(2)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 text-xs text-neutral-400 hover:text-white disabled:opacity-50"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Payment</span>
                  </button>

                  <Button
                    type="button"
                    variant="checkout"
                    size="xl"
                    state={isProcessing ? 'loading' : paymentError ? 'error' : 'idle'}
                    loadingLabel="Confirming with Paystack..."
                    showStateIcon={isProcessing || Boolean(paymentError)}
                    disabled={isProcessing}
                    onClick={handlePlaceOrder}
                    className="w-full sm:w-auto px-8 text-sm"
                  >
                    <span>Place Order · GH₵ {total.toFixed(2)}</span>
                    {!isProcessing && <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />}
                  </Button>
                </div>
                {isProcessing && (
                  <p role="status" aria-live="polite" className="text-right text-[11px] text-neutral-400">
                    Securing order &amp; payment session — please keep this tab open.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right Order Summary Column (5 cols) */}
          <Reveal variant="right" delay={120} className="lg:col-span-5 space-y-6">
            <div
              data-tour="checkout-summary"
              data-lenis-prevent="true"
              className="lift-sm p-5 sm:p-6 rounded-3xl bg-[#0b0b0b] border border-white/8 space-y-5 lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-white text-base">Order Summary</h3>
                <span className="text-xs text-neutral-400">{items.length} items</span>
              </div>

              {/* Items List */}
              <div data-lenis-prevent="true" className="space-y-3 max-h-64 overflow-y-auto pr-1 scrollbar-hide divide-y divide-white/5">
                {items.map((item) => (
                  <div key={item.id} className="pt-2 first:pt-0 flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="w-10 h-10 rounded-xl overflow-hidden bg-black/40 relative flex-shrink-0">
                        {item.product.images[0]?.url ? (
                          <Image
                            src={item.product.images[0].url}
                            alt={item.product.name}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-white/[0.04] text-neutral-600">
                            <Leaf className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-white truncate">{item.product.name}</p>
                        <p className="text-[11px] text-neutral-400">
                          {item.quantity} × GH₵ {item.product.price.toFixed(2)}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-bold text-white">
                      GH₵ {(item.product.price * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Coupon Input */}
              <form
                data-tour="checkout-promo"
                onSubmit={handleApplyCoupon}
                className="space-y-1.5 pt-2 border-t border-white/5"
              >
                <div className="flex gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Tag className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                    <input
                      type="text"
                      placeholder="Promo Code (e.g. RESET20)"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className="w-full min-h-[44px] h-11 sm:h-9 pl-9 pr-2 rounded-xl bg-white/5 border border-white/10 text-white text-base sm:text-xs uppercase placeholder-neutral-500 focus:outline-none focus:border-white/20 font-mono"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    state={couponError ? 'error' : appliedDiscount ? 'success' : 'idle'}
                    className="h-11 sm:h-9 rounded-xl px-3.5 text-xs shrink-0"
                  >
                    Apply
                  </Button>
                </div>
                {appliedDiscount && (
                  <p className="text-[11px] text-white flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Coupon {appliedDiscount.code} applied!</span>
                  </p>
                )}
                {couponError && <p className="text-[11px] text-white">{couponError}</p>}
              </form>

              {/* Price Breakdown */}
              <div className="space-y-2 text-xs pt-3 border-t border-white/8">
                <div className="flex justify-between text-neutral-400">
                  <span>Subtotal</span>
                  <span key={rawSubtotal} className="animate-fade-in text-white">GH₵ {rawSubtotal.toFixed(2)}</span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between text-white">
                    <span>Discount</span>
                    <span>-GH₵ {discountAmount.toFixed(2)}</span>
                  </div>
                )}

                <div className="flex justify-between text-neutral-400">
                  <span>Delivery (Accra)</span>
                  <span className={deliveryFee === 0 ? 'text-white font-bold' : 'text-white'}>
                    {deliveryFee === 0 ? 'FREE' : `GH₵ ${deliveryFee.toFixed(2)}`}
                  </span>
                </div>

                <div className="flex justify-between items-baseline pt-2 border-t border-white/8 font-bold text-base text-white">
                  <span>Total</span>
                  <span key={total} className="animate-badge-pop text-white text-xl font-black">
                    GH₵ {total.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Trust Box */}
              <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2 text-[11px] text-neutral-400">
                <div className="flex items-center gap-2 text-white font-semibold">
                  <Leaf className="w-4 h-4 text-white" />
                  <span>The BRIELLE Freshness Promise</span>
                </div>
                <p>100% cold-pressed raw juice. Never heat pasteurized. Bottled daily and delivered chilled.</p>
              </div>
            </div>
          </Reveal>
        </div>
      </main>
    </div>
  );
}
