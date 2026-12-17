'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AssistantRuntimeProvider,
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useLocalRuntime,
  type ChatModelAdapter,
} from '@assistant-ui/react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useStoreConfig } from '@/lib/commerce/store-config-context';
import type { CatalogProduct } from '@/lib/commerce/types';
import {
  ArrowRight,
  ExternalLink,
  Loader2,
  SendHorizontal,
  Sparkles,
  X,
} from 'lucide-react';

interface BrielleAssistantPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function buildConciergeReply(
  prompt: string,
  products: CatalogProduct[],
  deliveryFee: number,
  freeDeliveryThreshold: number
): string {
  const query = prompt.trim().toLowerCase();

  if (!query) {
    return 'Ask me about any BRIELLE cold-pressed blend, live Accra pricing, ingredients, free delivery threshold, or bulk event packs.';
  }

  if (query.includes('deliver') || query.includes('fee') || query.includes('accra') || query.includes('ship')) {
    return [
      `Accra & Greater Accra Delivery:`,
      `• Standard chilled dispatch fee: GH₵ ${deliveryFee.toFixed(2)}`,
      `• Free delivery threshold: Orders strictly above GH₵ ${freeDeliveryThreshold.toFixed(2)} unlock complimentary Accra delivery.`,
      `• Pressed fresh daily and dispatched in insulated chilled packaging.`,
      `\nVisit /menu to fill your bag or /orders to check an existing order.`,
    ].join('\n');
  }

  if (
    query.includes('bulk') ||
    query.includes('wholesale') ||
    query.includes('event') ||
    query.includes('wedding') ||
    query.includes('corporate')
  ) {
    return [
      `Bulk & Event Cold-Pressed Orders:`,
      `• Custom multi-case pricing is available for 250ml, 350ml, and 500ml bottles (tiers start at 50–199, 200–500, and 500+ bottles).`,
      `• Use the Quick Bulk Builder on /order to mix Golden Passion, Cool Tropics, Crimson Gold, Ginger Zing, Tropic Mist, and Sweet Melon.`,
      `• For urgent event prep, message our team directly on WhatsApp (+233 59 395 3835).`,
    ].join('\n');
  }

  if (
    query.includes('pay') ||
    query.includes('momo') ||
    query.includes('mobile money') ||
    query.includes('card') ||
    query.includes('paystack') ||
    query.includes('cash')
  ) {
    return [
      `Supported Payment Options:`,
      `• MTN Mobile Money, Telecel Cash, and AT Money (via secure Paystack authorization).`,
      `• Debit and Credit Cards through Paystack Checkout.`,
      `• Cash on Delivery where enabled for eligible Accra zones.`,
      `\nEvery payment is verified server-side in Ghana Cedis (GH₵) before fulfilment starts.`,
    ].join('\n');
  }

  if (
    query.includes('sugar') ||
    query.includes('water') ||
    query.includes('ingredient') ||
    query.includes('cold-pressed') ||
    query.includes('fresh')
  ) {
    return [
      `100% Pure Cold-Pressed Guarantee:`,
      `• Zero added refined sugar, zero added water, and zero preservatives.`,
      `• Hydraulic cold-press extraction protects heat-sensitive enzymes and natural vitamins.`,
      `• Pressed in small Accra batches daily and bottled fresh within 24 hours.`,
    ].join('\n');
  }

  if (products.length > 0) {
    const tokens = query.split(/[^a-z0-9]+/).filter((t) => t.length > 2);
    const scored = products
      .filter((p) => p.isActive)
      .map((product) => {
        const haystack = [
          product.name,
          product.category,
          product.subtitle,
          product.description,
          ...product.ingredients,
        ]
          .join(' ')
          .toLowerCase();

        const hits = tokens.reduce(
          (count, token) => count + (haystack.includes(token) ? 1 : 0),
          0
        );
        return { product, hits };
      })
      .filter((item) => item.hits > 0)
      .sort((a, b) => b.hits - a.hits || Number(b.product.isBestSeller) - Number(a.product.isBestSeller));

    if (scored.length > 0) {
      const top = scored.slice(0, 4).map(({ product }) => {
        const availability =
          product.stock > 0 ? `In stock (${product.stock})` : 'Out of stock';
        return `• ${product.name} — GH₵ ${product.price.toFixed(2)} (${product.category} · ${availability})\n  ${product.subtitle || product.ingredients.join(', ')}`;
      });

      return [
        `Here are live matches from our cold-pressed menu:`,
        ...top,
        `\nOpen /menu to add these directly to your bag, or ask for delivery or bulk pricing.`,
      ].join('\n');
    }

    if (
      query.includes('best') ||
      query.includes('menu') ||
      query.includes('price') ||
      query.includes('juice') ||
      query.includes('recommend')
    ) {
      const featured = products
        .filter((p) => p.isActive)
        .sort((a, b) => Number(b.isBestSeller) - Number(a.isBestSeller))
        .slice(0, 4)
        .map(
          (p) =>
            `• ${p.name} — GH₵ ${p.price.toFixed(2)} (${p.stock > 0 ? `${p.stock} left` : 'Out of stock'})`
        );

      return [
        `Current BRIELLE Favorites:`,
        ...featured,
        `\nOrders above GH₵ ${freeDeliveryThreshold.toFixed(2)} get free delivery across Accra.`,
      ].join('\n');
    }
  }

  return [
    `I can help with live BRIELLE juice blends, ingredients, GH₵ prices, free Accra delivery (> GH₵ ${freeDeliveryThreshold.toFixed(2)}), payment channels, and bulk event packs.`,
    `If you need help tracking a live order or scheduling custom delivery, tap WhatsApp Support below to reach our Accra dispatch desk (+233 59 395 3835).`,
  ].join('\n\n');
}

const PlainTextPart = ({ text }: { text: string }) => (
  <p className="whitespace-pre-wrap break-words text-xs leading-relaxed sm:text-[13px]">{text}</p>
);

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end">
      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-white px-3.5 py-2.5 text-black shadow-sm">
        <MessagePrimitive.Parts components={{ Text: PlainTextPart }} />
      </div>
    </MessagePrimitive.Root>
  );
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-start">
      <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-white/10 bg-[#141414] px-3.5 py-2.5 text-neutral-100">
        <MessagePrimitive.Parts components={{ Text: PlainTextPart }} />
      </div>
    </MessagePrimitive.Root>
  );
}

const QUICK_PROMPTS = [
  'Which juices boost immunity?',
  'What is the delivery fee in Accra?',
  'Show best sellers & prices',
  'How do bulk event orders work?',
];

export function BrielleAssistantPanel({ open, onOpenChange }: BrielleAssistantPanelProps) {
  const { deliveryFee, freeDeliveryThreshold } = useStoreConfig();
  const cachedProductsRef = React.useRef<CatalogProduct[]>([]);

  const configRef = React.useRef({ deliveryFee, freeDeliveryThreshold });
  React.useEffect(() => {
    configRef.current = { deliveryFee, freeDeliveryThreshold };
  }, [deliveryFee, freeDeliveryThreshold]);

  const adapter = React.useMemo<ChatModelAdapter>(
    () => ({
      async run({ messages, abortSignal }) {
        const lastUser = [...messages].reverse().find((m) => m.role === 'user');
        const userText =
          lastUser?.content
            .filter((part) => part.type === 'text')
            .map((part) => part.text)
            .join(' ') ?? '';

        let catalog = cachedProductsRef.current;
        if (catalog.length === 0) {
          try {
            const response = await fetch('/api/products', {
              signal: abortSignal,
              cache: 'no-store',
            });
            if (response.ok) {
              const payload = (await response.json()) as { products?: CatalogProduct[] };
              if (Array.isArray(payload.products)) {
                catalog = payload.products;
                cachedProductsRef.current = catalog;
              }
            }
          } catch {
            // Fall back cleanly to general delivery & wholesale info if catalog fetch is aborted or offline.
          }
        }

        const reply = buildConciergeReply(
          userText,
          catalog,
          configRef.current.deliveryFee,
          configRef.current.freeDeliveryThreshold
        );

        return {
          content: [{ type: 'text', text: reply }],
          status: { type: 'complete', reason: 'stop' },
        };
      },
    }),
    []
  );

  const runtime = useLocalRuntime(adapter);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        hideCloseButton
        data-lenis-prevent="true"
        className="flex h-dvh max-h-dvh w-full max-w-md flex-col justify-between overflow-hidden border-l border-white/10 bg-[#0b0b0b] p-0 text-white"
      >
        <SheetHeader className="flex flex-row items-center justify-between border-b border-white/10 px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0 text-left">
              <SheetTitle className="truncate text-sm font-bold text-white">
                Brielle Press Concierge
              </SheetTitle>
              <SheetDescription className="truncate text-[11px] text-neutral-400">
                Live menu pairings, stock &amp; Accra delivery info
              </SheetDescription>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close concierge"
            className="cta-base h-11 w-11 shrink-0 rounded-xl text-neutral-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </SheetHeader>

        <AssistantRuntimeProvider runtime={runtime}>
          <ThreadPrimitive.Root className="flex min-h-0 flex-1 flex-col">
            <ThreadPrimitive.Viewport
              data-lenis-prevent="true"
              className="flex-1 space-y-3 overflow-y-auto px-5 py-4"
            >
              <ThreadPrimitive.Empty>
                <div className="space-y-4 py-4">
                  <div className="rounded-2xl border border-white/10 bg-[#121212] p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                      Pure. Fresh. Powerful.
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-white">
                      Need help choosing your cold-pressed blend?
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-400">
                      Ask about ingredients, live GH₵ pricing, Accra delivery, MoMo checkout, or
                      bulk press orders.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Quick Questions
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_PROMPTS.map((prompt) => (
                        <ThreadPrimitive.Suggestion
                          key={prompt}
                          prompt={prompt}
                          send
                          className="rounded-full border border-white/12 bg-white/5 px-3 py-1.5 text-left text-xs text-neutral-200 transition-colors hover:border-white/30 hover:bg-white/10 hover:text-white"
                        >
                          {prompt}
                        </ThreadPrimitive.Suggestion>
                      ))}
                    </div>
                  </div>
                </div>
              </ThreadPrimitive.Empty>

              <ThreadPrimitive.Messages components={{ UserMessage, AssistantMessage }} />

              <AuiIf condition={(s) => s.thread.isRunning}>
                <div className="flex items-center gap-2 text-xs text-neutral-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                  <span>Checking fresh catalog...</span>
                </div>
              </AuiIf>
            </ThreadPrimitive.Viewport>

            <div className="border-t border-white/10 bg-[#08080a] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <ComposerPrimitive.Root className="flex items-end gap-2 rounded-2xl border border-white/12 bg-[#121212] p-2 focus-within:border-white/40">
                <ComposerPrimitive.Input
                  placeholder="Ask about juices, prices, delivery..."
                  aria-label="Ask Brielle concierge"
                  maxRows={4}
                  className="max-h-28 flex-1 resize-none bg-transparent px-2 py-2 text-base text-white placeholder-neutral-500 focus:outline-none sm:text-sm"
                />
                <ComposerPrimitive.Send
                  aria-label="Send message"
                  className="cta-base flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-white text-black transition-all hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <SendHorizontal className="h-4 w-4" />
                </ComposerPrimitive.Send>
              </ComposerPrimitive.Root>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
                <div className="flex items-center gap-3">
                  <Link
                    href="/menu"
                    onClick={() => onOpenChange(false)}
                    className="inline-flex items-center gap-1 font-medium text-neutral-300 transition-colors hover:text-white"
                  >
                    <span>Full Menu</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                  <Link
                    href="/order"
                    onClick={() => onOpenChange(false)}
                    className="inline-flex items-center gap-1 font-medium text-neutral-300 transition-colors hover:text-white"
                  >
                    <span>Bulk Pack</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                <a
                  href="https://wa.me/233593953835"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-white transition-opacity hover:opacity-80"
                >
                  <span>WhatsApp Team</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </ThreadPrimitive.Root>
        </AssistantRuntimeProvider>
      </SheetContent>
    </Sheet>
  );
}
