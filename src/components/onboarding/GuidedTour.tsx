'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { Compass } from 'lucide-react';
import type { DriveStep, Driver } from 'driver.js';
import { cn } from '@/lib/utils';

type TourScope = 'customer' | 'admin';

interface TourStepSpec {
  selector: string;
  title: string;
  description: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
}

const TOUR_STEPS: Record<TourScope, TourStepSpec[]> = {
  customer: [
    {
      selector: '[data-tour="brand-search"]',
      title: 'Instant Flavour Search (⌘K)',
      description:
        'Search all cold-pressed juices by fruit, wellness goal, or ingredient without leaving your current page.',
      side: 'bottom',
      align: 'end',
    },
    {
      selector: '[data-tour="featured-juices"]',
      title: 'Signature Cold-Pressed Blends',
      description:
        'Every blend is hydraulically pressed daily in Accra with 100% pure fruit, zero added sugar, and zero added water.',
      side: 'top',
      align: 'center',
    },
    {
      selector: '[data-tour="menu-categories"]',
      title: 'Filter by Flavour & Goal',
      description:
        'Browse Classic, Tropical, Detox, Immunity, and Wellness blends smoothly or filter directly from the sidebar.',
      side: 'bottom',
      align: 'start',
    },
    {
      selector: '[data-tour="cart-drawer"]',
      title: 'Smart Bag & Free Accra Delivery',
      description:
        'Track live quantities against stock limits and unlock free Accra delivery on orders above GH₵ 150.',
      side: 'bottom',
      align: 'end',
    },
    {
      selector: '[data-tour="concierge-trigger"]',
      title: 'Ask Brielle Concierge',
      description:
        'Open our interactive concierge anytime for live prices, flavour pairings, delivery windows, or WhatsApp dispatch support.',
      side: 'left',
      align: 'end',
    },
  ],
  admin: [
    {
      selector: '[data-tour="admin-search"]',
      title: 'Global Command Search (/)',
      description:
        'Press / anywhere in the console to search customer orders and jump straight to live dispatch queues.',
      side: 'bottom',
      align: 'start',
    },
    {
      selector: '[data-tour="admin-sidebar"]',
      title: 'Single-Screen Operations Console',
      description:
        'Switch between Orders, Fulfilment batches, Delivery tracking, Inventory movements, Ledger, Analytics, Marketing, and Paystack reconciliation.',
      side: 'right',
      align: 'start',
    },
    {
      selector: '[data-tour="admin-notifications"]',
      title: 'Pending Order Queue',
      description:
        'Real-time count of customer orders awaiting kitchen confirmation or payment review.',
      side: 'bottom',
      align: 'end',
    },
    {
      selector: '[data-tour="admin-kpis"]',
      title: 'Live Business Scorecards',
      description:
        'Server-verified revenue, total orders, customer volume, and units sold synced directly from PostgreSQL.',
      side: 'bottom',
      align: 'center',
    },
  ],
};

function isElementVisible(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const rect = el.getBoundingClientRect();
  const style = window.getComputedStyle(el);
  return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
}

interface TourTriggerProps {
  scope: TourScope;
  className?: string;
}

export function TourTrigger({ scope, className }: TourTriggerProps) {
  const pathname = usePathname();
  const driverRef = React.useRef<Driver | null>(null);

  React.useEffect(() => {
    return () => {
      driverRef.current?.destroy();
      driverRef.current = null;
    };
  }, [pathname]);

  const startTour = async () => {
    const specs = TOUR_STEPS[scope];
    const visibleSteps: DriveStep[] = specs
      .map((spec) => {
        const node = document.querySelector(spec.selector);
        if (!isElementVisible(node)) return null;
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

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const instance = driver({
      showProgress: true,
      animate: !prefersReduced,
      allowClose: true,
      smoothScroll: false,
      overlayColor: '#050508',
      overlayOpacity: 0.78,
      stagePadding: 8,
      stageRadius: 14,
      popoverClass: 'brielle-tour-popover',
      nextBtnText: 'Next',
      prevBtnText: 'Back',
      doneBtnText: 'Done',
      steps: visibleSteps,
      onDestroyed: () => {
        try {
          window.localStorage.setItem(`bjp:tour:${scope}:completed`, '1');
        } catch {
          // Ignore private browsing storage failures.
        }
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
      title="Interactive guided tour"
      aria-label={scope === 'admin' ? 'Start admin console tour' : 'Start guided tour'}
      className={cn(
        'cta-base group min-h-[44px] min-w-[44px] rounded-full p-2 text-neutral-400 transition-all duration-300 hover:bg-white/5 hover:text-white active:scale-90',
        className
      )}
    >
      <Compass className="h-4 w-4 transition-transform duration-500 group-hover:rotate-45" />
    </button>
  );
}
