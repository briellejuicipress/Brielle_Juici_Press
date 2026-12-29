'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Trash2, Plus, Minus, ShoppingBag, X, Leaf } from 'lucide-react';
import { useCartStore } from '@/hooks/store';
import { useStoreConfig } from '@/lib/commerce/store-config-context';
import { NavigationCtaLink } from '@/components/motion/CtaButtons';
import { TourTrigger } from '@/components/onboarding/GuidedTour';

interface CartSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CartSheet({ open, onOpenChange }: CartSheetProps) {
  const { items, updateQuantity, removeItem } = useCartStore();
  const { deliveryFee: configuredFee, freeDeliveryThreshold } = useStoreConfig();
  const [removingId, setRemovingId] = React.useState<string | null>(null);

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const deliveryFee = subtotal > freeDeliveryThreshold || subtotal === 0 ? 0 : configuredFee;
  const total = subtotal + deliveryFee;
  const progress = freeDeliveryThreshold > 0 ? Math.min((subtotal / freeDeliveryThreshold) * 100, 100) : 100;

  const handleRemove = (id: string) => {
    setRemovingId(id);
    setTimeout(() => {
      removeItem(id);
      setRemovingId(null);
    }, 220);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        hideCloseButton
        data-lenis-prevent="true"
        className="flex h-dvh max-h-dvh w-[min(90vw,24rem)] max-w-sm sm:max-w-sm flex-col justify-between overflow-hidden border-l border-white/10 bg-[#0c0c0c] p-0 text-white"
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <SheetHeader className="flex shrink-0 flex-row items-center justify-between border-b border-white/10 px-4 py-4 sm:px-6 sm:py-5">
            <div>
              <SheetTitle className="flex items-center gap-2 text-lg font-bold text-white">
                <ShoppingBag className="h-5 w-5 text-white" />
                <span>Your Cart</span>
                {items.length > 0 && (
                  <span
                    key={items.length}
                    className="animate-badge-pop rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white"
                  >
                    {items.length}
                  </span>
                )}
              </SheetTitle>
              <SheetDescription className="text-xs text-neutral-400">
                {items.length} item{items.length !== 1 ? 's' : ''} in your order
              </SheetDescription>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <TourTrigger
                scope="customer"
                tourId="customer-cart"
                className="h-11 w-11 rounded-xl"
              />
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="cta-base h-11 w-11 shrink-0 rounded-xl text-neutral-400 hover:bg-white/5 hover:text-white"
                aria-label="Close cart"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </SheetHeader>

          <div
            data-tour="cart-sheet-items"
            data-lenis-prevent="true"
            className="scrollbar-hide min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6"
          >
            {items.length === 0 ? (
              <div className="animate-scale-in flex flex-col items-center justify-center space-y-3 py-16 text-center text-neutral-400">
                <div className="animate-breathe flex h-16 w-16 items-center justify-center rounded-full bg-white/5 text-neutral-500 ring-1 ring-white/5">
                  <ShoppingBag className="h-7 w-7" />
                </div>
                <p className="font-semibold text-white">Your cart is empty</p>
                <p className="max-w-xs text-xs text-neutral-500">
                  Discover our 100% cold-pressed juices and add pure goodness to your day.
                </p>
                <NavigationCtaLink
                  href="/menu"
                  variant="primary"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                  className="mt-2"
                >
                  Explore Menu
                </NavigationCtaLink>
              </div>
            ) : (
              items.map((item, index) => (
                <div
                  key={item.id}
                  className={`flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.03] p-3 transition-all duration-200 hover:border-white/10 hover:bg-white/[0.05] ${
                    removingId === item.id
                      ? 'translate-x-4 scale-95 opacity-0'
                      : 'animate-rise opacity-100'
                  }`}
                  style={{ animationDelay: `${index * 45}ms` }}
                >
                  <Link
                    href={`/catalog/${item.product.slug}`}
                    onClick={() => onOpenChange(false)}
                    className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg bg-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    {item.product.images[0]?.url ? (
                      <Image
                        src={item.product.images[0].url}
                        alt={item.product.name}
                        fill
                        sizes="64px"
                        className="object-cover transition-transform duration-500 hover:scale-110"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-white/[0.03] text-neutral-600">
                        <Leaf className="h-5 w-5" />
                      </div>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/catalog/${item.product.slug}`}
                      onClick={() => onOpenChange(false)}
                      className="block truncate text-sm font-bold text-white transition-colors hover:text-neutral-200"
                    >
                      {item.product.name}
                    </Link>
                    <p className="text-xs font-semibold text-white">
                      GH₵ {item.product.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <div className="flex items-center rounded-md border border-white/10 bg-white/5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="cta-base cta-touch flex h-9 w-8 sm:h-8 sm:w-8 items-center justify-center rounded-l-md text-neutral-400 hover:text-white"
                          aria-label={`Decrease ${item.product.name} quantity`}
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span
                          key={item.quantity}
                          className="animate-badge-pop px-2 text-xs font-bold text-white"
                        >
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          disabled={
                            item.product.trackInventory &&
                            item.product.stockQuantity > 0 &&
                            item.quantity >= item.product.stockQuantity
                          }
                          className="cta-base cta-touch flex h-9 w-8 sm:h-8 sm:w-8 items-center justify-center rounded-r-md text-neutral-400 hover:text-white disabled:opacity-40"
                          aria-label={`Increase ${item.product.name} quantity`}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <span className="text-[10px] text-neutral-500">
                        GH₵ {(item.product.price * item.quantity).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        className="cta-base cta-touch ml-auto flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-white/5 hover:text-white"
                        title="Remove item"
                        aria-label={`Remove ${item.product.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {items.length > 0 && (
          <div className="space-y-4 border-t border-white/10 bg-[#0b0b0b] p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] sm:p-6">
            {/* Free delivery progress */}
            <div data-tour="cart-free-delivery" className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider">
                <span className={progress >= 100 ? 'text-white' : 'text-neutral-400'}>
                  {progress >= 100 ? 'Free delivery unlocked' : 'Free delivery progress'}
                </span>
                <span className="text-neutral-500">
                  {progress >= 100
                    ? `GH₵ ${freeDeliveryThreshold.toFixed(2)} reached`
                    : `GH₵ ${(freeDeliveryThreshold - subtotal).toFixed(2)} to go`}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="relative h-full rounded-full bg-gradient-to-r from-neutral-900 via-white to-neutral-300 transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${progress}%` }}
                >
                  <span className="absolute inset-0 animate-pulse bg-white/20" />
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-neutral-400">
                <span>Subtotal</span>
                <span key={subtotal} className="animate-fade-in font-medium text-white">
                  GH₵ {subtotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between text-neutral-400">
                <span>Delivery (Accra)</span>
                <span className={deliveryFee === 0 ? 'font-bold text-white' : 'text-white'}>
                  {deliveryFee === 0 ? 'FREE' : `GH₵ ${deliveryFee.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                </span>
              </div>
              <div className="flex justify-between border-t border-white/5 pt-2 text-sm font-bold text-white">
                <span>Total</span>
                <span
                  key={total}
                  className="animate-badge-pop text-base font-extrabold text-white"
                >
                  GH₵ {total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <NavigationCtaLink
              href="/order"
              variant="checkout"
              data-tour="cart-checkout-cta"
              onClick={() => onOpenChange(false)}
              className="w-full rounded-xl py-3 text-xs font-bold"
            >
              Order via Contact / Wholesale
            </NavigationCtaLink>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
