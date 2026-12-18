'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { Compass } from 'lucide-react';
import type { DriveStep, Driver } from 'driver.js';
import { cn } from '@/lib/utils';

export type TourScope = 'customer' | 'admin';

export type TourId =
  | 'customer-navigation'
  | 'customer-discovery'
  | 'customer-cart'
  | 'customer-checkout'
  | 'customer-account'
  | 'admin-dashboard'
  | 'admin-orders'
  | 'admin-inventory'
  | 'admin-fulfil'
  | 'admin-delivery'
  | 'admin-ledger'
  | 'admin-analytics'
  | 'admin-general';

export interface TourStepSpec {
  /** Ordered selector candidates (e.g. desktop vs mobile equivalent); first visible match is highlighted. */
  selectors: string[];
  title: string;
  description: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
}

export const TOUR_CATALOG: Record<TourId, TourStepSpec[]> = {
  'customer-navigation': [
    {
      selectors: ['[data-tour="brand-search"]'],
      title: 'Instant Flavour Search (⌘K)',
      description:
        'Search all cold-pressed juices by fruit, wellness goal, or ingredient without leaving your current page.',
      side: 'bottom',
      align: 'end',
    },
    {
      selectors: ['[data-tour="featured-juices"]', '[data-tour="hero-cta"]'],
      title: 'Signature Cold-Pressed Blends',
      description:
        'Explore blends pressed daily in Accra with 100% pure fruit, zero added sugar, and zero added water.',
      side: 'top',
      align: 'center',
    },
    {
      selectors: ['[data-tour="main-nav"]', '[data-tour="customer-mobile-nav"]', '[data-tour="mobile-menu-trigger"]'],
      title: 'Quick Store Navigation',
      description:
        'Move quickly between Home, Menu, Bulk Packs, My Orders, and Account from any screen size.',
      side: 'bottom',
      align: 'center',
    },
    {
      selectors: ['[data-tour="cart-drawer"]'],
      title: 'Smart Bag & Free Accra Delivery',
      description:
        'Review live quantities against stock limits and unlock free Accra delivery above GH₵ 150.',
      side: 'bottom',
      align: 'end',
    },
    {
      selectors: ['[data-tour="concierge-trigger"]'],
      title: 'Ask Brielle Concierge',
      description:
        'Open the Brielle Concierge anytime for verified menu info, order tracking after sign-in, or WhatsApp support.',
      side: 'left',
      align: 'end',
    },
  ],

  'customer-discovery': [
    {
      selectors: [
        '[data-tour="menu-categories"]',
        '[data-tour="product-gallery-tabs"]',
        '[data-tour="hero-cta"]',
      ],
      title: 'Flavour Filters & Product Views',
      description:
        'Filter juices by category or switch between Studio photography and Craft & Blend inspection on any bottle page.',
      side: 'bottom',
      align: 'start',
    },
    {
      selectors: ['[data-tour="product-purchase-card"]', '[data-tour="menu-grid"]'],
      title: 'Live Stock & Quick Add',
      description:
        'Compare live GH₵ prices, verify availability against real inventory, and add cold-pressed bottles directly to your bag.',
      side: 'top',
      align: 'center',
    },
    {
      selectors: ['[data-tour="product-details-tabs"]', '[data-tour="cart-drawer"]'],
      title: 'Ingredients, Nutrition & Bag',
      description:
        'Inspect verified fruits and nutritional facts per bottle or open your shopping bag to adjust quantities.',
      side: 'bottom',
      align: 'end',
    },
    {
      selectors: ['[data-tour="concierge-trigger"]', '[data-tour="customer-mobile-nav"]'],
      title: 'Need Pairing Recommendations?',
      description:
        'Ask Brielle Concierge for immunity, detox, hydration, or bulk event recommendations anytime.',
      side: 'left',
      align: 'end',
    },
  ],

  'customer-cart': [
    {
      selectors: ['[data-tour="cart-sheet-items"]', '[data-tour="cart-drawer"]'],
      title: 'Adjust Bottle Quantities',
      description:
        'Increase or decrease bottle quantities within live stock caps, or remove items anytime before checkout.',
      side: 'left',
      align: 'center',
    },
    {
      selectors: ['[data-tour="cart-free-delivery"]', '[data-tour="cart-drawer"]'],
      title: 'Free Accra Delivery Progress',
      description:
        'Track how close your subtotal is to unlocking complimentary Greater Accra chilled delivery.',
      side: 'top',
      align: 'center',
    },
    {
      selectors: ['[data-tour="cart-checkout-cta"]', '[data-tour="cart-drawer"]'],
      title: 'Proceed to Secure Checkout',
      description:
        'Continue to verified 3-step checkout with MTN MoMo, Telecel Cash, AT Money, Card, or Cash on Delivery.',
      side: 'top',
      align: 'center',
    },
  ],

  'customer-checkout': [
    {
      selectors: ['[data-tour="checkout-steps"]'],
      title: '3-Step Checkout Flow',
      description:
        'Complete Delivery Details, pick your Payment Gateway, and review your final order before paying.',
      side: 'bottom',
      align: 'start',
    },
    {
      selectors: ['[data-tour="checkout-form"]'],
      title: 'Delivery Address & Payment Channel',
      description:
        'Confirm your Accra drop-off details (or pick a saved address) and select Paystack Mobile Money, Card, or Cash on Delivery.',
      side: 'top',
      align: 'start',
    },
    {
      selectors: ['[data-tour="checkout-promo"]'],
      title: 'Promo Code Recalculation',
      description:
        'Enter an eligible promo code here — all discounts and totals are validated server-side before order placement.',
      side: 'top',
      align: 'center',
    },
    {
      selectors: ['[data-tour="checkout-summary"]'],
      title: 'Authoritative Order Summary',
      description:
        'Verify your item subtotals, delivery fee, and final GH₵ total in real time.',
      side: 'left',
      align: 'start',
    },
    {
      selectors: ['[data-tour="checkout-help"]'],
      title: 'Checkout Help & Guidance',
      description:
        'Open the checkout assistant from this header pill if you want step-by-step Mobile Money or promo assistance.',
      side: 'bottom',
      align: 'end',
    },
  ],

  'customer-account': [
    {
      selectors: ['[data-tour="orders-summary"]', '[data-tour="account-tabs"]'],
      title: 'Orders & Account Overview',
      description:
        'Follow active, preparing, out-for-delivery, and completed orders or switch between Profile, Addresses, Orders, and Settings.',
      side: 'bottom',
      align: 'center',
    },
    {
      selectors: [
        '[data-tour="orders-filter"]',
        '[data-tour="account-profile-card"]',
        '[data-tour="account-auth-card"]',
      ],
      title: 'Filter History & Profile Controls',
      description:
        'Filter deliveries by status or manage your customer profile and account sign-in preferences.',
      side: 'bottom',
      align: 'start',
    },
    {
      selectors: ['[data-tour="orders-list"]', '[data-tour="account-tabs"]', '[data-tour="customer-mobile-nav"]'],
      title: 'Track & Manage Deliveries',
      description:
        'Open full receipts, review delivery updates, cancel eligible pending orders, or switch tabs cleanly on mobile.',
      side: 'top',
      align: 'center',
    },
    {
      selectors: ['[data-tour="concierge-trigger"]', '[data-tour="customer-mobile-nav"]'],
      title: 'Concierge Order Checks',
      description:
        'When signed in, ask Brielle Concierge for a quick status readout of your latest orders.',
      side: 'left',
      align: 'end',
    },
  ],

  'admin-dashboard': [
    {
      selectors: ['[data-tour="admin-kpis"]'],
      title: 'Live Business Scorecards',
      description:
        'Monitor server-verified Total Orders, Customers, Revenue, and Products Sold synced from PostgreSQL.',
      side: 'bottom',
      align: 'center',
    },
    {
      selectors: ['[data-tour="admin-revenue-chart"]'],
      title: 'Revenue Velocity & Presets',
      description:
        'Switch timeframes between Today, 7d, 30d, and 90d to compare revenue and order curves.',
      side: 'top',
      align: 'center',
    },
    {
      selectors: ['[data-tour="admin-sidebar"]', '[data-tour="admin-mobile-menu"]'],
      title: 'Operations Console Modules',
      description:
        'Navigate Orders, Fulfilment, Delivery, Inventory, Ledger, Analytics, Products, Payments, and Settings.',
      side: 'right',
      align: 'start',
    },
    {
      selectors: ['[data-tour="admin-search"]'],
      title: 'Global Search (/)',
      description:
        'Press / anywhere in the console to search orders or jump straight to active queues.',
      side: 'bottom',
      align: 'start',
    },
    {
      selectors: ['[data-tour="admin-notifications"]', '[data-tour="admin-assistant"]'],
      title: 'Pending Queue & Ops Assistant',
      description:
        'Inspect pending order notifications or open Brielle Ops Assistant for read-only KPI definitions and summaries.',
      side: 'bottom',
      align: 'end',
    },
  ],

  'admin-orders': [
    {
      selectors: ['[data-tour="admin-orders-kpis"]'],
      title: 'Order Pipeline Counters',
      description:
        'View counts for Total, Pending, Processing, Delivered, and Cancelled orders at a glance.',
      side: 'bottom',
      align: 'center',
    },
    {
      selectors: ['[data-tour="admin-orders-filters"]'],
      title: 'Status Filters, Search & Sort',
      description:
        'Narrow orders by workflow status, search customers or SKUs, and toggle newest/oldest sorting.',
      side: 'bottom',
      align: 'start',
    },
    {
      selectors: ['[data-tour="admin-orders-table"]'],
      title: 'Orders Table & Status Actions',
      description:
        'Select rows for batch actions, inspect delivery details, and advance verified order transitions.',
      side: 'top',
      align: 'center',
    },
    {
      selectors: ['[data-tour="admin-assistant"]', '[data-tour="admin-search"]'],
      title: 'Operational Help',
      description:
        'Ask Brielle Ops Assistant to summarize 7-day order health or use / search to locate specific order IDs.',
      side: 'bottom',
      align: 'end',
    },
  ],

  'admin-inventory': [
    {
      selectors: ['[data-tour="admin-inventory-actions"]'],
      title: 'Restock & Batch Production Logs',
      description:
        'Restock low-stock blends or log a newly pressed production batch with audited stock movements.',
      side: 'bottom',
      align: 'end',
    },
    {
      selectors: ['[data-tour="admin-inventory-kpis"]'],
      title: 'Cold-Chain Stock Summary',
      description:
        'Monitor total bottles on hand, low-stock warnings, daily pressing capacity, and chilled shelf life.',
      side: 'bottom',
      align: 'center',
    },
    {
      selectors: ['[data-tour="admin-inventory-table"]'],
      title: 'Active Stock & Low-Stock Filter',
      description:
        'Toggle the Low Stock filter or adjust bottle inventory for individual blends in real time.',
      side: 'top',
      align: 'center',
    },
  ],

  'admin-fulfil': [
    {
      selectors: ['[data-tour="admin-fulfil-actions"]'],
      title: 'Refresh Queue & CSV Export',
      description:
        'Pull fresh incoming wholesale/bulk orders or export the fulfilment table to CSV.',
      side: 'bottom',
      align: 'end',
    },
    {
      selectors: ['[data-tour="admin-fulfil-stats"]'],
      title: 'Interactive Queue Cards',
      description:
        'Click any status tile to filter incoming batch orders across pending, preparing, or completed states.',
      side: 'bottom',
      align: 'center',
    },
    {
      selectors: ['[data-tour="admin-fulfil-pricing"]'],
      title: 'Bottle Size Tiers & Queue',
      description:
        'Review or update 250ml, 350ml, and 500ml wholesale tier pricing and process active packs.',
      side: 'top',
      align: 'center',
    },
  ],

  'admin-delivery': [
    {
      selectors: ['[data-tour="admin-delivery-actions"]'],
      title: 'Dispatch Riders & Export',
      description:
        'Assign a driver to queued Accra deliveries or export live dispatch reports.',
      side: 'bottom',
      align: 'end',
    },
    {
      selectors: ['[data-tour="admin-delivery-kpis"]'],
      title: 'Delivery SLA Metrics',
      description:
        'Track active dispatches, pending assignments, completed runs today, and average delivery duration.',
      side: 'bottom',
      align: 'center',
    },
    {
      selectors: ['[data-tour="admin-delivery-tabs"]'],
      title: 'Deliveries vs. Fleet Drivers',
      description:
        'Switch between live delivery orders and driver success rate metrics.',
      side: 'bottom',
      align: 'start',
    },
  ],

  'admin-ledger': [
    {
      selectors: ['[data-tour="admin-ledger-controls"]'],
      title: 'Date Range & CSV Export',
      description:
        'Filter sales, expenses, and net margin by period or download audited ledger CSV exports.',
      side: 'bottom',
      align: 'end',
    },
    {
      selectors: ['[data-tour="admin-ledger-tabs"]'],
      title: 'Ledger Views & Entry Logging',
      description:
        'Switch between Overview charts, Sales, Expenses, Transactions, and new ledger entry capture.',
      side: 'bottom',
      align: 'start',
    },
    {
      selectors: ['[data-tour="admin-ledger-kpis"]'],
      title: 'Revenue, Expenses & Margin',
      description:
        'Inspect period revenue against operating expenses, refunds, and calculated net margin.',
      side: 'bottom',
      align: 'center',
    },
  ],

  'admin-analytics': [
    {
      selectors: ['[data-tour="admin-analytics-controls"]'],
      title: 'BI Timeframes & PDF Report',
      description:
        'Toggle between 7d, 30d, 90d, and All-Time business intelligence presets or print PDF summaries.',
      side: 'bottom',
      align: 'end',
    },
    {
      selectors: ['[data-tour="admin-analytics-kpis"]'],
      title: 'Executive KPI Cards',
      description:
        'Review Gross Sales, Payment Collection Rate, Bottles Delivered, and Customer Lifetime Value.',
      side: 'bottom',
      align: 'center',
    },
    {
      selectors: ['[data-tour="admin-analytics-chart"]'],
      title: 'Interactive Revenue Velocity Chart',
      description:
        'Hover across daily points for exact GH₵ revenue curves synced from PostgreSQL analytics RPCs.',
      side: 'top',
      align: 'center',
    },
  ],

  'admin-general': [
    {
      selectors: ['[data-tour="admin-search"]'],
      title: 'Global Command Search (/)',
      description:
        'Press / anywhere in the console to search customer orders or jump to relevant queues.',
      side: 'bottom',
      align: 'start',
    },
    {
      selectors: ['[data-tour="admin-sidebar"]', '[data-tour="admin-mobile-menu"]'],
      title: 'Console Navigation',
      description:
        'Switch seamlessly between Core Operations, Catalog & CRM, Finance & Growth, and Security Settings.',
      side: 'right',
      align: 'start',
    },
    {
      selectors: ['[data-tour="admin-notifications"]', '[data-tour="admin-assistant"]'],
      title: 'Live Alerts & Ops Assistant',
      description:
        'Monitor pending orders or open Brielle Ops Assistant for instant metric definitions and summaries.',
      side: 'bottom',
      align: 'end',
    },
  ],
};

function isElementVisible(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const rect = el.getBoundingClientRect();
  const style = window.getComputedStyle(el);
  return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
}

function findFirstVisibleTarget(selectors: readonly string[]): HTMLElement | null {
  for (const selector of selectors) {
    const matches = document.querySelectorAll(selector);
    for (const node of matches) {
      if (isElementVisible(node)) return node;
    }
  }
  return null;
}

export function resolveTourId(pathname: string, scope: TourScope, explicitTourId?: TourId): TourId {
  if (explicitTourId) return explicitTourId;

  if (scope === 'admin') {
    if (pathname.startsWith('/admin/orders')) return 'admin-orders';
    if (pathname.startsWith('/admin/inventory')) return 'admin-inventory';
    if (pathname.startsWith('/admin/fulfil')) return 'admin-fulfil';
    if (pathname.startsWith('/admin/delivery')) return 'admin-delivery';
    if (pathname.startsWith('/admin/ledger')) return 'admin-ledger';
    if (pathname.startsWith('/admin/analytics')) return 'admin-analytics';
    if (pathname.startsWith('/admin/dashboard') || pathname === '/admin') return 'admin-dashboard';
    return 'admin-general';
  }

  // If cart drawer is currently open, prioritize Shopping Cart steps.
  if (typeof document !== 'undefined' && findFirstVisibleTarget(['[data-tour="cart-sheet-items"]'])) {
    return 'customer-cart';
  }

  if (pathname.startsWith('/checkout')) return 'customer-checkout';
  if (pathname.startsWith('/account') || pathname.startsWith('/orders')) return 'customer-account';
  if (
    pathname.startsWith('/menu') ||
    pathname.startsWith('/catalog') ||
    pathname === '/order'
  ) {
    return 'customer-discovery';
  }
  return 'customer-navigation';
}

function tourStorageKey(tourId: TourId): string {
  return `bjp:tour:v2:${tourId}:status`;
}

function readTourSeen(tourId: TourId): boolean {
  try {
    const val = window.localStorage.getItem(tourStorageKey(tourId));
    return val === 'done' || val === 'skipped';
  } catch {
    return true;
  }
}

function persistTourOutcome(tourId: TourId, scope: TourScope, outcome: 'done' | 'skipped'): void {
  try {
    window.localStorage.setItem(tourStorageKey(tourId), outcome);
    window.localStorage.setItem(`bjp:tour:${scope}:completed`, '1');
  } catch {
    // Ignore storage restrictions in private browsing modes.
  }
}

interface TourTriggerProps {
  scope: TourScope;
  tourId?: TourId;
  label?: string;
  onBeforeStart?: () => void;
  className?: string;
}

export function TourTrigger({
  scope,
  tourId: explicitTourId,
  label,
  onBeforeStart,
  className,
}: TourTriggerProps) {
  const pathname = usePathname() || '/';
  const driverRef = React.useRef<Driver | null>(null);
  const [seen, setSeen] = React.useState(true);

  const activeTourId = React.useMemo(
    () => resolveTourId(pathname, scope, explicitTourId),
    [pathname, scope, explicitTourId]
  );

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSeen(readTourSeen(activeTourId));
    }, 0);
    return () => {
      window.clearTimeout(timer);
      driverRef.current?.destroy();
      driverRef.current = null;
    };
  }, [activeTourId]);

  const startTour = async () => {
    if (onBeforeStart) {
      onBeforeStart();
      await new Promise((resolve) => window.setTimeout(resolve, 180));
    }
    const targetTourId = resolveTourId(pathname, scope, explicitTourId);
    const specs = TOUR_CATALOG[targetTourId];
    const visibleSteps: DriveStep[] = specs
      .map((spec) => {
        const node = findFirstVisibleTarget(spec.selectors);
        if (!node) return null;
        return {
          element: node,
          popover: {
            title: spec.title,
            description: spec.description,
            side: spec.side,
            align: spec.align,
            popoverClass: 'brielle-tour-popover',
          },
        } satisfies DriveStep;
      })
      .filter((step): step is NonNullable<typeof step> => step !== null);

    if (visibleSteps.length === 0) return;

    const { driver } = await import('driver.js');
    driverRef.current?.destroy();

    let skippedExplicitly = false;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const instance = driver({
      showProgress: true,
      animate: !prefersReduced,
      allowClose: true,
      allowKeyboardControl: true,
      overlayClickBehavior: 'close',
      smoothScroll: false,
      scrollIntoView: { block: 'nearest', inline: 'nearest' },
      overlayColor: '#050508',
      overlayOpacity: 0.78,
      stagePadding: 8,
      stageRadius: 14,
      popoverClass: 'brielle-tour-popover',
      nextBtnText: 'Next',
      prevBtnText: 'Back',
      doneBtnText: 'Done',
      closeBtnLabel: 'Exit tour',
      steps: visibleSteps,
      onPopoverRender: (popover, opts) => {
        if (popover.footerButtons.querySelector('.driver-popover-skip-btn')) return;
        const skipButton = document.createElement('button');
        skipButton.type = 'button';
        skipButton.textContent = 'Skip';
        skipButton.className = 'driver-popover-skip-btn';
        skipButton.setAttribute('aria-label', 'Skip guided tour');
        skipButton.addEventListener('click', () => {
          skippedExplicitly = true;
          persistTourOutcome(targetTourId, scope, 'skipped');
          setSeen(true);
          opts.driver.destroy();
        });
        popover.footerButtons.prepend(skipButton);
      },
      onDestroyed: (_el, _step, opts) => {
        const outcome: 'done' | 'skipped' =
          !skippedExplicitly && opts.reason === 'done' ? 'done' : 'skipped';
        persistTourOutcome(targetTourId, scope, outcome);
        setSeen(true);
        driverRef.current = null;
      },
    });

    driverRef.current = instance;
    instance.drive();
  };

  return (
    <button
      type="button"
      onClick={() => void startTour()}
      title={label ? label : 'Interactive guided tour'}
      aria-label={label ?? (scope === 'admin' ? 'Start admin console tour' : 'Start guided tour')}
      className={cn(
        'cta-base group relative min-h-[44px] min-w-[44px] rounded-full p-2 text-neutral-400 transition-all duration-300 hover:bg-white/5 hover:text-white active:scale-90',
        className
      )}
    >
      <Compass className="h-4 w-4 transition-transform duration-500 group-hover:rotate-45" />
      {label && <span className="text-xs font-semibold text-neutral-200">{label}</span>}
      {!seen && (
        <span
          aria-hidden="true"
          className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]"
        />
      )}
    </button>
  );
}
