'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Trash2, Plus, Minus, ShoppingBag, X, ArrowRight } from 'lucide-react';
import { useCartStore } from '@/hooks/store';
import { useStoreConfig } from '@/lib/commerce/store-config-context';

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
        className="flex w-full max-w-md flex-col justify-between border-l border-white/10 bg-[#0c0c0c] p-0 text-white"
      >
        <div>
          <SheetHeader className="flex flex-row items-center justify-between border-b border-white/10 px-6 py-5">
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
            <button
              onClick={() => onOpenChange(false)}
              className="rounded-lg p-2 text-neutral-400 transition-colors hover:bg-white/5 hover:text-white active:scale-90"
              aria-label="Close cart"
            >
              <X className="h-4 w-4" />
            </button>
          </SheetHeader>

          <div className="scrollbar-hide max-h-[calc(100vh-300px)] space-y-4 overflow-y-auto p-6">
            {items.length === 0 ? (
              <div className="animate-scale-in flex flex-col items-center justify-center space-y-3 py-16 text-center text-neutral-400">
                <div className="animate-breathe flex h-16 w-16 items-center justify-center rounded-full bg-white/5 text-neutral-500 ring-1 ring-white/5">
                  <ShoppingBag className="h-7 w-7" />
                </div>
                <p className="font-semibold text-white">Your cart is empty</p>
                <p className="max-w-xs text-xs text-neutral-500">
                  Discover our 100% cold-pressed juices and add pure goodness to your day.
                </p>
                <Link
                  href="/menu"
                  onClick={() => onOpenChange(false)}
                  className="shine mt-2 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-bold text-black transition-all hover:bg-neutral-300 active:scale-95"
                >
                  <span>Explore Menu</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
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
                  <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg bg-black/40">
                    <Image
                      src={
                        item.product.images[0]?.url ||
                        'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=200'
                      }
                      alt={item.product.name}
                      fill
                      sizes="64px"
                      className="object-cover transition-transform duration-500 hover:scale-110"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4 className="truncate text-sm font-bold text-white">{item.product.name}</h4>
                    <p className="text-xs font-semibold text-white">
                      GH₵ {item.product.price.toFixed(2)}
                    </p>

                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex items-center rounded-md border border-white/10 bg-white/5">
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="px-2 py-0.5 text-neutral-400 transition-colors hover:text-white active:scale-90"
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
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          disabled={
                            item.product.trackInventory &&
                            item.product.stockQuantity > 0 &&
                            item.quantity >= item.product.stockQuantity
                          }
                          className="px-2 py-0.5 text-neutral-400 transition-colors hover:text-white active:scale-90 disabled:opacity-40 disabled:cursor-not-allowed"
                          aria-label={`Increase ${item.product.name} quantity`}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <span className="text-[10px] text-neutral-500">
                        GH₵ {(item.product.price * item.quantity).toFixed(2)}
                      </span>

                      <button
                        onClick={() => handleRemove(item.id)}
                        className="ml-auto p-1 text-neutral-500 transition-colors hover:text-white active:scale-90"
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
          <div className="space-y-4 border-t border-white/10 bg-[#0b0b0b] p-6">
            {/* Free delivery progress */}
            <div className="space-y-2">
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
                  GH₵ {subtotal.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-neutral-400">
                <span>Delivery (Accra)</span>
                <span className={deliveryFee === 0 ? 'font-bold text-white' : 'text-white'}>
                  {deliveryFee === 0 ? 'FREE' : `GH₵ ${deliveryFee.toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between border-t border-white/5 pt-2 text-sm font-bold text-white">
                <span>Total</span>
                <span
                  key={total}
                  className="animate-badge-pop text-base font-extrabold text-white"
                >
                  GH₵ {total.toFixed(2)}
                </span>
              </div>
            </div>

            <Link
              href="/checkout"
              onClick={() => onOpenChange(false)}
              className="shine flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-xs font-bold text-black shadow-[0_0_20px_rgba(255, 255, 255,0.35)] transition-all duration-300 hover:bg-neutral-300 hover:shadow-[0_0_28px_rgba(255, 255, 255,0.55)] active:scale-95"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
