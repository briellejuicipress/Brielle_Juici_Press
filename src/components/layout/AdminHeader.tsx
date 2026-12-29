'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, Bell, MessageSquare, ChevronDown, Store, LogOut, Settings, ShoppingBag, Menu, Sparkles } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/lib/auth/auth-context';
import { TourTrigger } from '@/components/onboarding/GuidedTour';
import { openBrielleAssistant } from '@/lib/support/assistant-events';

interface AdminHeaderProps {
  placeholder?: string;
  onSearch?: (query: string) => void;
  onOpenMobileMenu?: () => void;
}

interface PendingOrderItem {
  id: string;
  orderNumber: string;
  customer: string;
  total: number;
}

export function AdminHeader({
  placeholder = 'Search anything...',
  onSearch,
  onOpenMobileMenu,
}: AdminHeaderProps) {
  const router = useRouter();
  const { user, role, signOut } = useAuth();
  const [searchVal, setSearchVal] = React.useState('');
  const [todayLabel, setTodayLabel] = React.useState('');
  const [pendingOrders, setPendingOrders] = React.useState<PendingOrderItem[]>([]);
  const [pendingTotal, setPendingTotal] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setTodayLabel(
        new Date().toLocaleDateString('en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    fetch('/api/orders?page=1&pageSize=5&status=Pending', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: { orders?: PendingOrderItem[]; total?: number }) => {
        if (controller.signal.aborted) return;
        setPendingOrders(Array.isArray(data.orders) ? data.orders : []);
        setPendingTotal(typeof data.total === 'number' ? data.total : 0);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchVal(e.target.value);
    onSearch?.(e.target.value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSearch && searchVal.trim()) {
      router.push(`/admin/orders?search=${encodeURIComponent(searchVal.trim())}`);
    }
  };

  const displayName = user?.name || 'Admin';
  const roleLabel = role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2) || 'AD';

  return (
    <header className="h-16 w-full shrink-0 bg-[#0a0a0a] border-b border-white/8 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-40">
      {onOpenMobileMenu && (
        <button
          type="button"
          onClick={onOpenMobileMenu}
          data-tour="admin-mobile-menu"
          aria-label="Open admin navigation"
          className="md:hidden cta-base flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-neutral-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Menu className="h-5 w-5" />
        </button>
      )}
      {/* Search Bar matching Image 5 & 2 */}
      <form onSubmit={handleSubmit} data-tour="admin-search" className="flex-1 min-w-0 max-w-xl">
        <div className="group relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400 transition-colors duration-300 group-focus-within:text-white" />
          <input
            ref={inputRef}
            type="text"
            value={searchVal}
            onChange={handleChange}
            placeholder={placeholder}
            aria-label={placeholder}
            className="h-10 w-full rounded-xl border border-white/10 bg-white/5 pl-10 pr-3 sm:pr-12 text-base sm:text-sm text-white placeholder-neutral-500 transition-all duration-300 focus:border-white/50 focus:bg-white/[0.07] focus:outline-none focus:ring-1 focus:ring-white/50"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] font-medium text-neutral-500 sm:block">
            /
          </kbd>
        </div>
      </form>

      {/* Right Controls */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {todayLabel && (
          <span className="hidden xl:inline-block text-xs font-medium text-neutral-400">
            {todayLabel}
          </span>
        )}

        {/* Storefront Switcher */}
        <Link
          href="/"
          title="Back to Customer Storefront"
          className="cta-nav cta-touch hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10"
        >
          <Store className="w-3.5 h-3.5 text-white" />
          <span>Customer View</span>
        </Link>

        {/* Admin Operations Assistant */}
        <button
          type="button"
          data-tour="admin-assistant"
          onClick={() => openBrielleAssistant({ mode: 'admin' })}
          aria-label="Open admin operations assistant"
          title="Brielle Ops Assistant"
          className="cta-base hidden min-[360px]:inline-flex h-10 w-10 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 text-xs font-medium text-neutral-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Sparkles className="h-4 w-4 text-white shrink-0" />
          <span className="hidden md:inline">Ops Assistant</span>
        </button>

        {/* Admin Guided Tour */}
        <TourTrigger scope="admin" className="hidden min-[360px]:inline-flex rounded-lg" />

        {/* Notification Bell */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              data-tour="admin-notifications"
              className="cta-base h-11 w-11 sm:h-10 sm:w-10 group relative rounded-lg p-2 text-neutral-400 hover:bg-white/5 hover:text-white"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4 transition-transform duration-300 group-hover:-rotate-12" />
              {pendingTotal > 0 && (
                <span className="animate-pulse-ring absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white px-1 text-[9px] font-bold text-black">
                  {pendingTotal > 9 ? '9+' : pendingTotal}
                </span>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-1rem)]">
            <DropdownMenuLabel className="text-xs font-semibold">
              Pending Orders ({pendingTotal})
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {pendingOrders.length === 0 ? (
              <div className="px-3 py-2 text-xs text-neutral-400">No pending orders awaiting action.</div>
            ) : (
              pendingOrders.map((o) => (
                <DropdownMenuItem key={o.id} asChild>
                  <Link href="/admin/orders" className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="truncate font-medium text-white">
                      #{o.orderNumber} · {o.customer}
                    </span>
                    <span className="text-neutral-400 ml-2">GH₵ {Number(o.total).toFixed(2)}</span>
                  </Link>
                </DropdownMenuItem>
              ))
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/admin/orders" className="text-xs font-semibold text-white cursor-pointer">
                View all orders
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/inventory" className="text-xs text-neutral-300 cursor-pointer">
                Low-stock alerts &amp; batches
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/experience" className="text-xs text-neutral-300 cursor-pointer">
                Content &amp; publishing queue
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Chat / Dispatch Messages Link */}
        <Link
          href="/admin/orders"
          aria-label="Orders & customer dispatch"
          title="View orders and customer delivery notes"
          className="cta-nav cta-touch hidden sm:inline-flex p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-white/5"
        >
          <MessageSquare className="w-4 h-4" />
        </Link>

        {/* Admin Avatar & Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Admin account menu"
              className="cta-base min-h-[44px] flex items-center gap-2 pl-2 pr-1 rounded-lg border-l border-white/10 text-left hover:opacity-90"
            >
              <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-gradient-to-tr from-white to-neutral-900 text-xs font-extrabold text-black ring-2 ring-transparent transition-all duration-300 hover:ring-white/40">
                {initials}
              </div>
              <div className="hidden md:block text-left leading-tight">
                <p className="text-xs font-bold text-white">{displayName}</p>
                <p className="text-[10px] text-neutral-400">{roleLabel}</p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel className="text-xs font-semibold">{displayName}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/" className="flex items-center gap-2 text-xs cursor-pointer">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Customer View</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              className="flex items-center gap-2 text-xs cursor-pointer min-[360px]:hidden"
              onClick={() => openBrielleAssistant({ mode: 'admin' })}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ops Assistant</span>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/settings" className="flex items-center gap-2 text-xs cursor-pointer">
                <Settings className="w-3.5 h-3.5" />
                <span>System Settings</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="flex items-center gap-2 text-xs cursor-pointer text-white"
              onClick={() => {
                void signOut().then(() => router.push('/admin/login?reason=signed_out'));
              }}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
