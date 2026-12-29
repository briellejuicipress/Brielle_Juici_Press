'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  ShoppingBag,
  Warehouse,
  BarChart3,
  Settings,
  Leaf,
  Receipt,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  Store,
  X,
  Sparkles,
  LayoutTemplate,
  FileText,
  Image as ImageIcon,
  Palette,
  BadgePercent,
  Share2,
  Gem,
  Layers,
  CalendarClock,
  FolderOpen,
} from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { TourTrigger } from '@/components/onboarding/GuidedTour';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface AdminNavGroup {
  id: string;
  label: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    matchPrefixes?: readonly string[];
  }>;
}

const navGroups: AdminNavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      {
        href: '/admin/dashboard',
        label: 'Dashboard Overview',
        icon: LayoutDashboard,
        matchPrefixes: ['/admin', '/admin/dashboard'],
      },
    ],
  },
  {
    id: 'experience',
    label: 'Experience Management',
    items: [
      { href: '/admin/experience/landing', label: 'Landing Page Studio', icon: Sparkles },
      { href: '/admin/experience/homepage', label: 'Homepage Studio', icon: LayoutTemplate },
      {
        href: '/admin/experience/pages',
        label: 'Page Manager',
        icon: FileText,
        matchPrefixes: ['/admin/experience/pages', '/admin/experience'],
      },
      { href: '/admin/experience/media', label: 'Motion & Media', icon: ImageIcon },
      { href: '/admin/experience/ads', label: 'Advertisement Manager', icon: BadgePercent },
      { href: '/admin/experience/social', label: 'Social Media Manager', icon: Share2 },
      {
        href: '/admin/experience/calendar',
        label: 'Publishing Calendar',
        icon: CalendarClock,
        matchPrefixes: ['/admin/experience/calendar', '/admin/experience/campaigns'],
      },
    ],
  },
  {
    id: 'brand',
    label: 'Brand Management',
    items: [
      { href: '/admin/experience/brand', label: 'Brand Studio', icon: Gem },
      { href: '/admin/experience/themes', label: 'Theme Manager', icon: Palette },
      { href: '/admin/experience/templates', label: 'Template Library', icon: Layers },
      { href: '/admin/experience/assets', label: 'Asset Library', icon: FolderOpen },
    ],
  },
  {
    id: 'operations',
    label: 'Business Operations',
    items: [
      {
        href: '/admin/orders',
        label: 'Orders & Products',
        icon: ShoppingBag,
        matchPrefixes: ['/admin/orders', '/admin/products', '/admin/customers'],
      },
      {
        href: '/admin/inventory',
        label: 'Inventory & Fulfilment',
        icon: Warehouse,
        matchPrefixes: ['/admin/inventory', '/admin/fulfil', '/admin/delivery'],
      },
      {
        href: '/admin/ledger',
        label: 'Financial Ledger',
        icon: Receipt,
        matchPrefixes: ['/admin/ledger', '/admin/payments'],
      },
      {
        href: '/admin/analytics',
        label: 'Analytics',
        icon: BarChart3,
        matchPrefixes: ['/admin/analytics', '/admin/marketing'],
      },
      { href: '/admin/settings', label: 'Settings & Security', icon: Settings },
    ],
  },
];

interface AdminSidebarProps {
  collapsed?: boolean;
  mobile?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}

export function AdminSidebar({
  collapsed = false,
  mobile = false,
  onToggleCollapse,
  onNavigate,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const { user, role } = useAuth();
  const [pendingCount, setPendingCount] = React.useState<number | null>(null);
  const [collapsedGroups, setCollapsedGroups] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    const controller = new AbortController();
    fetch('/api/orders?page=1&pageSize=1&status=Pending', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: { total?: number }) => {
        if (!controller.signal.aborted && typeof data.total === 'number') {
          setPendingCount(data.total);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const displayName = user?.name || 'Admin';
  const roleLabel = role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const avatarInitial = displayName.charAt(0).toUpperCase() || 'A';

  const isCompact = collapsed && !mobile;

  const isItemActive = React.useCallback(
    (item: AdminNavGroup['items'][number]) => {
      if (item.matchPrefixes) {
        return item.matchPrefixes.some((prefix) =>
          prefix === '/admin' || prefix === '/admin/experience'
            ? pathname === prefix
            : pathname === prefix || pathname.startsWith(`${prefix}/`)
        );
      }
      return pathname === item.href || pathname.startsWith(`${item.href}/`);
    },
    [pathname]
  );

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  return (
    <div
      className={cn(
        'flex h-full shrink-0 flex-col bg-[var(--bjp-bg-secondary,#050508)] text-[var(--bjp-text-primary,#ffffff)] transition-all duration-300 ease-in-out',
        mobile
          ? 'w-full'
          : cn(
              'hidden md:flex border-r border-white/8',
              isCompact ? 'w-[64px]' : 'w-[64px] lg:w-[200px] xl:w-[216px] 2xl:w-[224px]'
            )
      )}
    >
      {/* Logo */}
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-white/8',
          mobile
            ? 'justify-between px-4'
            : isCompact
              ? 'justify-center px-3'
              : 'justify-center px-3 lg:justify-between lg:px-4'
        )}
      >
        {!isCompact ? (
          <Link
            href="/admin/dashboard"
            onClick={() => onNavigate?.()}
            className="flex min-h-[44px] items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center">
              <Leaf className="h-6 w-6 animate-breathe text-white" />
            </div>
            <div className={mobile ? 'block' : 'hidden lg:block'}>
              <p className="font-bold text-white text-sm tracking-widest">BRIELLE</p>
              <p className="text-white text-[10px] tracking-widest font-medium">JUICI PRESS</p>
            </div>
          </Link>
        ) : (
          <Link
            href="/admin/dashboard"
            aria-label="BRIELLE Admin Dashboard"
            className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/5"
          >
            <Leaf className="h-6 w-6 text-white" />
          </Link>
        )}

        {mobile && onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close admin navigation"
            className="cta-base min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {!mobile && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'cta-base hidden lg:inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-neutral-400 hover:bg-white/10 hover:text-white',
              isCompact && 'mx-auto'
            )}
          >
            {isCompact ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Nav */}
      <TooltipProvider delayDuration={150}>
        <nav
          data-tour="admin-sidebar"
          data-lenis-prevent="true"
          className="flex-1 overflow-y-auto scrollbar-hide p-3 space-y-3"
          aria-label="Admin navigation"
        >
          {navGroups.map((group) => {
            const groupHasActive = group.items.some((item) => isItemActive(item));
            const isGroupExpanded = !collapsedGroups[group.id] || groupHasActive;

            return (
              <div key={group.id} className="space-y-1">
                {!isCompact && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isGroupExpanded}
                    className={cn(
                      'cta-base w-full items-center justify-between rounded-lg px-2.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 hover:bg-white/5 hover:text-white',
                      mobile ? 'flex min-h-[44px]' : 'hidden lg:flex py-1.5'
                    )}
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 transition-transform duration-200',
                        !isGroupExpanded && '-rotate-90'
                      )}
                      aria-hidden="true"
                    />
                  </button>
                )}

                {isCompact && group.id !== 'overview' && (
                  <div className="mx-2 my-1 h-px bg-white/8" aria-hidden="true" />
                )}

                <div
                  className={cn(
                    'space-y-0.5',
                    !isCompact && !isGroupExpanded && (mobile ? 'hidden' : 'lg:hidden')
                  )}
                >
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = isItemActive(item);
                    const badge =
                      item.href === '/admin/orders' && pendingCount && pendingCount > 0
                        ? pendingCount
                        : null;

                    const linkNode = (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => onNavigate?.()}
                        aria-label={item.label}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'cta-nav cta-touch group relative flex items-center gap-3 overflow-hidden rounded-lg px-3 py-2 text-sm font-medium',
                          isActive
                            ? 'bg-white text-black shadow-[0_8px_24px_-10px_rgba(255,255,255,0.45)]'
                            : 'text-white/60 hover:translate-x-0.5 hover:bg-white/8 hover:text-white',
                          isCompact
                            ? 'min-h-[44px] justify-center px-2'
                            : mobile
                              ? 'min-h-[44px] justify-start px-3'
                              : 'min-h-[44px] justify-center px-2 lg:min-h-[40px] lg:justify-start lg:px-3'
                        )}
                        title={mobile ? undefined : item.label}
                      >
                        {isActive && (
                          <span
                            className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full"
                            style={{ backgroundColor: 'var(--bjp-brand-primary, #84cc16)' }}
                          />
                        )}
                        <Icon
                          className={cn(
                            'h-5 w-5 flex-shrink-0 transition-transform duration-300 group-hover:scale-110',
                            isActive ? 'text-black' : ''
                          )}
                        />
                        {!isCompact && (
                          <span className={cn('flex-1 truncate', !mobile && 'hidden lg:block')}>
                            {item.label}
                          </span>
                        )}
                        {!isCompact && badge && (
                          <span
                            key={badge}
                            className={cn(
                              'animate-badge-pop ml-auto h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-xs font-semibold',
                              mobile ? 'flex' : 'hidden lg:flex',
                              isActive ? 'bg-black/20 text-black' : 'bg-white text-black'
                            )}
                          >
                            {badge}
                          </span>
                        )}
                        {!isActive && (
                          <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/5 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                        )}
                      </Link>
                    );

                    if (!mobile) {
                      return (
                        <Tooltip key={item.href}>
                          <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
                          <TooltipContent
                            side="right"
                            className={cn('text-xs font-medium', !isCompact && 'lg:hidden')}
                          >
                            <span>{item.label}</span>
                            {badge ? ` (${badge})` : ''}
                          </TooltipContent>
                        </Tooltip>
                      );
                    }

                    return linkNode;
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </TooltipProvider>

      {/* Bottom promo + mobile quick links */}
      {!isCompact ? (
        <div
          className={cn(
            'shrink-0 border-t border-white/8 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-3',
            !mobile && 'hidden lg:block'
          )}
        >
          {mobile && (
            <div className="space-y-2">
              <TourTrigger
                scope="admin"
                label="Console Tour"
                onBeforeStart={onNavigate}
                className="w-full justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-3 py-2 text-neutral-200 hover:bg-white/10"
              />
              <Link
                href="/"
                onClick={() => onNavigate?.()}
                className="cta-nav flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
              >
                <Store className="h-4 w-4" />
                <span>Customer Storefront</span>
              </Link>
            </div>
          )}
          <div className="rounded-xl bg-gradient-to-br from-neutral-900/40 to-neutral-900/20 border border-white/20 p-3">
            <div className="flex items-center gap-2">
              <Leaf className="h-4 w-4 shrink-0 text-white" />
              <span className="text-xs font-semibold text-white">Real Fruit. Real Impact.</span>
            </div>
          </div>
          {/* Admin avatar */}
          <div className="flex items-center gap-2 px-1">
            <div className="h-8 w-8 rounded-full bg-white flex items-center justify-center text-black font-bold text-sm flex-shrink-0">
              {avatarInitial}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">{displayName}</p>
              <p className="text-[10px] text-white/40 truncate">{roleLabel}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="hidden lg:flex justify-center py-3 border-t border-white/8 shrink-0">
          <div
            title={`${displayName} · ${roleLabel}`}
            className="h-8 w-8 rounded-full bg-white flex items-center justify-center text-black font-bold text-sm"
          >
            {avatarInitial}
          </div>
        </div>
      )}
    </div>
  );
}
