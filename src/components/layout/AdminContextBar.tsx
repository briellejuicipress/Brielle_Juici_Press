'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Home } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RouteMeta {
  pillarLabel: string;
  sectionLabel: string;
  subLabel?: string;
  groupHref: string;
}

export interface SubNavTab {
  href: string;
  label: string;
}

const ROUTE_META_MAP: Record<string, RouteMeta> = {
  '/admin': {
    pillarLabel: 'Overview',
    sectionLabel: 'Dashboard Overview',
    groupHref: '/admin/dashboard',
  },
  '/admin/dashboard': {
    pillarLabel: 'Overview',
    sectionLabel: 'Dashboard Overview',
    groupHref: '/admin/dashboard',
  },
  '/admin/experience': {
    pillarLabel: 'Experience Management',
    sectionLabel: 'Page Manager',
    subLabel: 'Control & Automation Hub',
    groupHref: '/admin/experience/pages',
  },
  '/admin/experience/landing': {
    pillarLabel: 'Experience Management',
    sectionLabel: 'Landing Page Studio',
    groupHref: '/admin/experience/landing',
  },
  '/admin/experience/homepage': {
    pillarLabel: 'Experience Management',
    sectionLabel: 'Homepage Studio',
    groupHref: '/admin/experience/homepage',
  },
  '/admin/experience/pages': {
    pillarLabel: 'Experience Management',
    sectionLabel: 'Page Manager',
    groupHref: '/admin/experience/pages',
  },
  '/admin/experience/campaigns': {
    pillarLabel: 'Experience Management',
    sectionLabel: 'Publishing Calendar',
    subLabel: 'Visual Campaigns',
    groupHref: '/admin/experience/calendar',
  },
  '/admin/experience/media': {
    pillarLabel: 'Experience Management',
    sectionLabel: 'Motion & Media',
    groupHref: '/admin/experience/media',
  },
  '/admin/experience/ads': {
    pillarLabel: 'Experience Management',
    sectionLabel: 'Advertisement Manager',
    groupHref: '/admin/experience/ads',
  },
  '/admin/experience/social': {
    pillarLabel: 'Experience Management',
    sectionLabel: 'Social Media Manager',
    groupHref: '/admin/experience/social',
  },
  '/admin/experience/calendar': {
    pillarLabel: 'Experience Management',
    sectionLabel: 'Publishing Calendar',
    groupHref: '/admin/experience/calendar',
  },
  '/admin/experience/brand': {
    pillarLabel: 'Brand Management',
    sectionLabel: 'Brand Studio',
    groupHref: '/admin/experience/brand',
  },
  '/admin/experience/themes': {
    pillarLabel: 'Brand Management',
    sectionLabel: 'Theme Manager',
    groupHref: '/admin/experience/themes',
  },
  '/admin/experience/templates': {
    pillarLabel: 'Brand Management',
    sectionLabel: 'Template Library',
    groupHref: '/admin/experience/templates',
  },
  '/admin/experience/assets': {
    pillarLabel: 'Brand Management',
    sectionLabel: 'Asset Library',
    groupHref: '/admin/experience/assets',
  },
  '/admin/orders': {
    pillarLabel: 'Business Operations',
    sectionLabel: 'Orders & Products',
    subLabel: 'Orders',
    groupHref: '/admin/orders',
  },
  '/admin/products': {
    pillarLabel: 'Business Operations',
    sectionLabel: 'Orders & Products',
    subLabel: 'Products & Catalog',
    groupHref: '/admin/orders',
  },
  '/admin/customers': {
    pillarLabel: 'Business Operations',
    sectionLabel: 'Orders & Products',
    subLabel: 'Customers',
    groupHref: '/admin/orders',
  },
  '/admin/inventory': {
    pillarLabel: 'Business Operations',
    sectionLabel: 'Inventory & Fulfilment',
    subLabel: 'Inventory Stock',
    groupHref: '/admin/inventory',
  },
  '/admin/fulfil': {
    pillarLabel: 'Business Operations',
    sectionLabel: 'Inventory & Fulfilment',
    subLabel: 'Fulfilment Queue',
    groupHref: '/admin/inventory',
  },
  '/admin/delivery': {
    pillarLabel: 'Business Operations',
    sectionLabel: 'Inventory & Fulfilment',
    subLabel: 'Delivery Dispatch',
    groupHref: '/admin/inventory',
  },
  '/admin/ledger': {
    pillarLabel: 'Business Operations',
    sectionLabel: 'Financial Ledger',
    subLabel: 'Ledger',
    groupHref: '/admin/ledger',
  },
  '/admin/payments': {
    pillarLabel: 'Business Operations',
    sectionLabel: 'Financial Ledger',
    subLabel: 'Payments & MTN MoMo',
    groupHref: '/admin/ledger',
  },
  '/admin/analytics': {
    pillarLabel: 'Business Operations',
    sectionLabel: 'Analytics',
    subLabel: 'Analytics & SEO',
    groupHref: '/admin/analytics',
  },
  '/admin/marketing': {
    pillarLabel: 'Business Operations',
    sectionLabel: 'Analytics',
    subLabel: 'Promo Campaigns & Journal',
    groupHref: '/admin/analytics',
  },
  '/admin/settings': {
    pillarLabel: 'Business Operations',
    sectionLabel: 'Settings & Security',
    groupHref: '/admin/settings',
  },
};

const ORDERS_PRODUCTS_TABS: readonly SubNavTab[] = [
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/products', label: 'Products & Catalog' },
  { href: '/admin/customers', label: 'Customers' },
];

const INVENTORY_FULFILMENT_TABS: readonly SubNavTab[] = [
  { href: '/admin/inventory', label: 'Inventory Stock' },
  { href: '/admin/fulfil', label: 'Fulfilment Queue' },
  { href: '/admin/delivery', label: 'Delivery Dispatch' },
];

const FINANCIAL_TABS: readonly SubNavTab[] = [
  { href: '/admin/ledger', label: 'Financial Ledger' },
  { href: '/admin/payments', label: 'Payments & MTN MoMo' },
];

const ANALYTICS_GROWTH_TABS: readonly SubNavTab[] = [
  { href: '/admin/analytics', label: 'Analytics & SEO' },
  { href: '/admin/marketing', label: 'Promo Campaigns & Journal' },
];

const EXPERIENCE_WORKFLOW_TABS: readonly SubNavTab[] = [
  { href: '/admin/experience', label: 'Orchestration Hub' },
  { href: '/admin/experience/pages', label: 'Page Manager' },
  { href: '/admin/experience/campaigns', label: 'Visual Campaigns' },
  { href: '/admin/experience/calendar', label: 'Publishing Calendar' },
];

function normalizeAdminPathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function getSubTabsForPath(normalized: string): readonly SubNavTab[] {
  if (
    normalized === '/admin/orders' ||
    normalized === '/admin/products' ||
    normalized === '/admin/customers'
  ) {
    return ORDERS_PRODUCTS_TABS;
  }
  if (
    normalized === '/admin/inventory' ||
    normalized === '/admin/fulfil' ||
    normalized === '/admin/delivery'
  ) {
    return INVENTORY_FULFILMENT_TABS;
  }
  if (normalized === '/admin/ledger' || normalized === '/admin/payments') {
    return FINANCIAL_TABS;
  }
  if (normalized === '/admin/analytics' || normalized === '/admin/marketing') {
    return ANALYTICS_GROWTH_TABS;
  }
  if (
    normalized === '/admin/experience' ||
    normalized === '/admin/experience/pages' ||
    normalized === '/admin/experience/campaigns' ||
    normalized === '/admin/experience/calendar'
  ) {
    return EXPERIENCE_WORKFLOW_TABS;
  }
  return [];
}

/**
 * Renders contextual route breadcrumbs and preserved-route operational sub-navigation tabs
 * inside AdminPageShell so every Admin route stays 1-click reachable without cluttering the sidebar.
 */
export function AdminContextBar() {
  const rawPathname = usePathname() || '/admin/dashboard';
  const pathname = normalizeAdminPathname(rawPathname);
  const meta = ROUTE_META_MAP[pathname] ?? {
    pillarLabel: 'Admin Console',
    sectionLabel: pathname.split('/').filter(Boolean).pop() ?? 'Overview',
    groupHref: '/admin/dashboard',
  };
  const subTabs = getSubTabsForPath(pathname);

  return (
    <div className="shrink-0 border-b border-white/8 bg-[#07070b]/95 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[11px] min-w-0">
        <Link
          href="/admin/dashboard"
          className="inline-flex items-center gap-1 text-neutral-400 hover:text-white transition-colors shrink-0"
        >
          <Home className="h-3 w-3" aria-hidden="true" />
          <span>Admin</span>
        </Link>
        <ChevronRight className="h-3 w-3 text-neutral-600 shrink-0" aria-hidden="true" />
        <span className="text-neutral-400 truncate">{meta.pillarLabel}</span>
        <ChevronRight className="h-3 w-3 text-neutral-600 shrink-0" aria-hidden="true" />
        {meta.subLabel ? (
          <>
            <Link
              href={meta.groupHref}
              className="text-neutral-300 hover:text-white transition-colors truncate"
            >
              {meta.sectionLabel}
            </Link>
            <ChevronRight className="h-3 w-3 text-neutral-600 shrink-0" aria-hidden="true" />
            <span className="font-semibold text-white truncate" aria-current="page">
              {meta.subLabel}
            </span>
          </>
        ) : (
          <span className="font-semibold text-white truncate" aria-current="page">
            {meta.sectionLabel}
          </span>
        )}
      </nav>

      {subTabs.length > 0 && (
        <nav
          aria-label="Section sub-navigation"
          className="flex items-center gap-1 overflow-x-auto scrollbar-hide max-w-full"
        >
          {subTabs.map((tab) => {
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap',
                  active
                    ? 'bg-white text-black'
                    : 'border border-white/10 bg-white/[0.03] text-neutral-300 hover:bg-white/10 hover:text-white'
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
