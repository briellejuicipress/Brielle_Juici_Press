'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
  buildCustomerPublicReply,
  isOrderStatusQuery,
  type AssistantLink,
  type AssistantMode,
  type AssistantResponsePayload,
} from '@/lib/support/assistant-replies';
import {
  ArrowRight,
  ExternalLink,
  Loader2,
  SendHorizontal,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

interface BrielleAssistantPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: AssistantMode;
}

const PlainTextPart = ({ text }: { text: string }) => (
  <p className="whitespace-pre-wrap break-words text-xs leading-relaxed sm:text-[13px]">{text}</p>
);

const AssistantLinksContext = React.createContext<{
  linksByText: Record<string, AssistantLink[]>;
  onNavigate: () => void;
}>({
  linksByText: {},
  onNavigate: () => undefined,
});

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end">
      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-white px-3.5 py-2.5 text-black shadow-sm">
        <MessagePrimitive.Parts components={{ Text: PlainTextPart }} />
      </div>
    </MessagePrimitive.Root>
  );
}

function AssistantTextPart({ text }: { text: string }) {
  const { linksByText, onNavigate } = React.useContext(AssistantLinksContext);
  const links = linksByText[text] ?? [];

  return (
    <div className="space-y-2.5">
      <p className="whitespace-pre-wrap break-words text-xs leading-relaxed sm:text-[13px]">{text}</p>
      {links.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
          {links.map((link) => (
            <Link
              key={`${link.href}:${link.label}`}
              href={link.href}
              onClick={onNavigate}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:border-white/35 hover:bg-white/15"
            >
              <span>{link.label}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-start">
      <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-white/10 bg-[#141414] px-3.5 py-2.5 text-neutral-100">
        <MessagePrimitive.Parts components={{ Text: AssistantTextPart }} />
      </div>
    </MessagePrimitive.Root>
  );
}

const CUSTOMER_PROMPTS = [
  'Which juices boost immunity?',
  'What is the delivery fee in Accra?',
  'Show best sellers & prices',
  'How do bulk event orders work?',
];

const CHECKOUT_PROMPTS = [
  'How does checkout & payment work?',
  'Which Mobile Money networks work?',
  'What is the delivery fee in Accra?',
  'How do promo codes apply?',
];

const ORDER_ACCOUNT_PROMPTS = [
  'Check my latest order status',
  'What is the delivery fee in Accra?',
  'How do I manage saved addresses?',
  'Show best sellers & prices',
];

const ADMIN_PROMPTS = [
  'Summarize last 7 days revenue & orders',
  'Explain Net Sales & AOV metrics',
  'Check low-stock blends & deliveries',
  'Help navigate admin modules',
];

export function BrielleAssistantPanel({
  open,
  onOpenChange,
  mode = 'customer',
}: BrielleAssistantPanelProps) {
  const pathname = usePathname() || '/';
  const { deliveryFee, freeDeliveryThreshold } = useStoreConfig();
  const cachedProductsRef = React.useRef<CatalogProduct[]>([]);
  const [linksByText, setLinksByText] = React.useState<Record<string, AssistantLink[]>>({});

  const contextRef = React.useRef({
    deliveryFee,
    freeDeliveryThreshold,
    mode,
    pathname,
  });
  React.useEffect(() => {
    contextRef.current = {
      deliveryFee,
      freeDeliveryThreshold,
      mode,
      pathname,
    };
  }, [deliveryFee, freeDeliveryThreshold, mode, pathname]);

  const registerLinks = React.useCallback((replyText: string, links: AssistantLink[]) => {
    if (links.length === 0) return;
    setLinksByText((prev) => ({ ...prev, [replyText]: links }));
  }, []);

  const adapter = React.useMemo<ChatModelAdapter>(
    () => ({
      async run({ messages, abortSignal }) {
        const lastUser = [...messages].reverse().find((m) => m.role === 'user');
        const userText =
          lastUser?.content
            .filter((part) => part.type === 'text')
            .map((part) => part.text)
            .join(' ') ?? '';

        const activeMode = contextRef.current.mode;
        const activePath = contextRef.current.pathname;

        try {
          const timeoutController = new AbortController();
          const timeoutId = window.setTimeout(() => timeoutController.abort(), 6000);
          const onExternalAbort = () => timeoutController.abort();
          abortSignal.addEventListener('abort', onExternalAbort, { once: true });

          const response = await fetch('/api/assistant', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: userText || 'overview',
              mode: activeMode,
              pathname: activePath,
            }),
            signal: timeoutController.signal,
            cache: 'no-store',
          }).finally(() => {
            window.clearTimeout(timeoutId);
            abortSignal.removeEventListener('abort', onExternalAbort);
          });

          if (response.ok) {
            const payload = (await response.json()) as Partial<AssistantResponsePayload>;
            if (typeof payload.reply === 'string' && payload.reply.length > 0) {
              if (Array.isArray(payload.links) && payload.links.length > 0) {
                registerLinks(payload.reply, payload.links);
              }
              return {
                content: [{ type: 'text', text: payload.reply }],
                status: { type: 'complete', reason: 'stop' },
              };
            }
          }

          if (activeMode === 'admin') {
            const msg =
              response.status === 401 || response.status === 403
                ? 'Administrator verification (owner session + AAL2 authenticator) is required to view permitted metrics.'
                : 'Unable to reach operational telemetry right now. Please open the module directly from the sidebar.';
            return {
              content: [{ type: 'text', text: msg }],
              status: { type: 'complete', reason: 'stop' },
            };
          }
        } catch {
          if (activeMode === 'admin') {
            return {
              content: [
                {
                  type: 'text',
                  text: 'Unable to reach operational telemetry right now. Verify your connection or open the module from the sidebar.',
                },
              ],
              status: { type: 'complete', reason: 'stop' },
            };
          }
        }

        // Strict boundary: never mock private order responses offline.
        if (isOrderStatusQuery(userText)) {
          const authReply = [
            'Sign in required to check live orders:',
            '• Open Account Sign-In to authenticate and view your verified order status on /orders.',
          ].join('\n');
          registerLinks(authReply, [
            { label: 'Sign In', href: '/account?next=/orders' },
            { label: 'My Orders', href: '/orders' },
          ]);
          return {
            content: [{ type: 'text', text: authReply }],
            status: { type: 'complete', reason: 'stop' },
          };
        }

        let catalog = cachedProductsRef.current;
        if (catalog.length === 0) {
          try {
            const productsRes = await fetch('/api/products', {
              signal: abortSignal,
              cache: 'no-store',
            });
            if (productsRes.ok) {
              const payload = (await productsRes.json()) as { products?: CatalogProduct[] };
              if (Array.isArray(payload.products)) {
                catalog = payload.products;
                cachedProductsRef.current = catalog;
              }
            }
          } catch {
            // Keep catalog empty on network failure so store pricing FAQ remains available without inventing facts.
          }
        }

        const fallback = buildCustomerPublicReply({
          prompt: userText,
          products: catalog,
          deliveryFee: contextRef.current.deliveryFee,
          freeDeliveryThreshold: contextRef.current.freeDeliveryThreshold,
        });
        registerLinks(fallback.reply, fallback.links);

        return {
          content: [{ type: 'text', text: fallback.reply }],
          status: { type: 'complete', reason: 'stop' },
        };
      },
    }),
    [registerLinks]
  );

  const runtime = useLocalRuntime(adapter);

  const suggestions =
    mode === 'admin'
      ? ADMIN_PROMPTS
      : pathname.startsWith('/checkout')
        ? CHECKOUT_PROMPTS
        : pathname.startsWith('/orders') || pathname.startsWith('/account')
          ? ORDER_ACCOUNT_PROMPTS
          : CUSTOMER_PROMPTS;

  const isAdminMode = mode === 'admin';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        hideCloseButton
        data-lenis-prevent="true"
        className="flex h-dvh max-h-dvh w-[min(90vw,24rem)] max-w-sm sm:max-w-sm flex-col justify-between overflow-hidden border-l border-white/10 bg-[#0b0b0b] p-0 text-white"
      >
        <SheetHeader className="flex flex-row items-center justify-between border-b border-white/10 px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white">
              {isAdminMode ? <ShieldCheck className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            </span>
            <div className="min-w-0 text-left">
              <SheetTitle className="truncate text-sm font-bold text-white">
                {isAdminMode ? 'Brielle Ops Assistant' : 'Brielle Press Concierge'}
              </SheetTitle>
              <SheetDescription className="truncate text-[11px] text-neutral-400">
                {isAdminMode
                  ? 'Authorized metrics, KPI definitions & module guide'
                  : 'Verified menu pairings, orders & Accra delivery info'}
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

        <AssistantLinksContext.Provider
          value={{ linksByText, onNavigate: () => onOpenChange(false) }}
        >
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
                        {isAdminMode ? 'Verified Operations Scope' : 'Pure. Fresh. Powerful.'}
                      </p>
                      <p className="mt-1.5 text-sm font-semibold text-white">
                        {isAdminMode
                          ? 'Need quick KPI explanations or module summaries?'
                          : 'Need help choosing a blend or tracking an order?'}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-neutral-400">
                        {isAdminMode
                          ? 'Ask about Net Sales, AOV, 7-day order queues, stock levels, or console navigation. All responses are read-only and scoped to your permissions.'
                          : 'Ask about verified ingredients, nutrition info, Accra delivery fees, MoMo checkout, or sign in to check live order statuses.'}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                        Quick Questions
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {suggestions.map((prompt) => (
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
                    <span>
                      {isAdminMode ? 'Checking authorized metrics...' : 'Checking verified store data...'}
                    </span>
                  </div>
                </AuiIf>
              </ThreadPrimitive.Viewport>

              <div className="border-t border-white/10 bg-[#08080a] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <ComposerPrimitive.Root className="flex items-end gap-2 rounded-2xl border border-white/12 bg-[#121212] p-2 focus-within:border-white/40">
                  <ComposerPrimitive.Input
                    placeholder={
                      isAdminMode
                        ? 'Ask about metrics, stock, orders, modules...'
                        : 'Ask about juices, orders, checkout, delivery...'
                    }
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
                  {isAdminMode ? (
                    <>
                      <div className="flex items-center gap-3">
                        <Link
                          href="/admin/dashboard"
                          onClick={() => onOpenChange(false)}
                          className="inline-flex items-center gap-1 font-medium text-neutral-300 transition-colors hover:text-white"
                        >
                          <span>Dashboard</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                        <Link
                          href="/admin/analytics"
                          onClick={() => onOpenChange(false)}
                          className="inline-flex items-center gap-1 font-medium text-neutral-300 transition-colors hover:text-white"
                        >
                          <span>Analytics</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                      <span className="text-[10px] font-medium text-neutral-500">Read-only · AAL2 verified</span>
                    </>
                  ) : (
                    <>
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
                          href="/orders"
                          onClick={() => onOpenChange(false)}
                          className="inline-flex items-center gap-1 font-medium text-neutral-300 transition-colors hover:text-white"
                        >
                          <span>My Orders</span>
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
                    </>
                  )}
                </div>
              </div>
            </ThreadPrimitive.Root>
          </AssistantRuntimeProvider>
        </AssistantLinksContext.Provider>
      </SheetContent>
    </Sheet>
  );
}
