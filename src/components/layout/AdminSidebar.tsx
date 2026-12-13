'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Package,
  Warehouse,
  BarChart3,
  Megaphone,
  Settings,
  CreditCard,
  Leaf,
  Truck,
  ClipboardList,
  Receipt,
} from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';

const baseNavItems = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/admin/fulfil', label: 'Fulfil', icon: ClipboardList },
  { href: '/admin/delivery', label: 'Delivery', icon: Truck },
  { href: '/admin/customers', label: 'Customers', icon: Users },
  { href: '/admin/products', label: 'Products', icon: Package },
  { href: '/admin/inventory', label: 'Inventory', icon: Warehouse },
  { href: '/admin/ledger', label: 'Ledger', icon: Receipt },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin/marketing', label: 'Marketing', icon: Megaphone },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

interface AdminSidebarProps {
  collapsed?: boolean;
}

export function AdminSidebar({ collapsed = false }: AdminSidebarProps) {
  const pathname = usePathname();
  const { user, role } = useAuth();
  const [pendingCount, setPendingCount] = React.useState<number | null>(null);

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

  const adminNavItems = React.useMemo(
    () =>
      baseNavItems.map((item) => ({
        ...item,
        badge: item.href === '/admin/orders' && pendingCount && pendingCount > 0 ? pendingCount : null,
      })),
    [pendingCount]
  );

  const displayName = user?.name || 'Admin';
  const roleLabel = role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const avatarInitial = displayName.charAt(0).toUpperCase() || 'A';

  return (
    <div
      className={cn(
        'flex h-full flex-col bg-[#050508] transition-all duration-300 ease-in-out',
        collapsed ? 'w-[72px]' : 'w-[72px] lg:w-[220px]'
      )}
    >
      {/* Logo */}
      <div className="flex h-16 items-center justify-center border-b border-white/8 px-4">
        {!collapsed ? (
          <div className="flex items-center gap-2">
            <div className="relative flex h-8 w-8 items-center justify-center">
              <Leaf className="h-6 w-6 animate-breathe text-white" />
            </div>
            <div className="hidden lg:block">
              <p className="font-bold text-white text-sm tracking-widest">BRIELLE</p>
              <p className="text-white text-[10px] tracking-widest font-medium">JUICI PRESS</p>
            </div>
          </div>
        ) : (
          <Leaf className="h-6 w-6 text-white" />
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5" aria-label="Admin navigation">
        {adminNavItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== '/admin/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'group relative flex items-center gap-3 overflow-hidden rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-300',
                isActive
                  ? 'bg-white text-black shadow-[0_8px_24px_-10px_rgba(255, 255, 255,0.9)]'
                  : 'text-white/60 hover:translate-x-0.5 hover:bg-white/8 hover:text-white',
                collapsed
                  ? 'justify-center px-2'
                  : 'justify-center px-2 lg:justify-start lg:px-3'
              )}
              title={item.label}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-black/60" />
              )}
              <Icon
                className={cn(
                  'h-5 w-5 flex-shrink-0 transition-transform duration-300 group-hover:scale-110',
                  isActive ? 'text-black' : ''
                )}
              />
              {!collapsed && <span className="hidden lg:block flex-1">{item.label}</span>}
              {!collapsed && item.badge && (
                <span
                  key={item.badge}
                  className={cn(
                    'animate-badge-pop ml-auto hidden h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-xs font-semibold lg:flex',
                    isActive ? 'bg-black/20 text-black' : 'bg-white text-black'
                  )}
                >
                  {item.badge}
                </span>
              )}
              {!isActive && (
                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/5 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom promo */}
      {!collapsed && (
        <div className="hidden lg:block p-3 border-t border-white/8">
          <div className="rounded-xl bg-gradient-to-br from-neutral-900/40 to-neutral-900/20 border border-white/20 p-3 mb-3">
            <div className="flex items-center gap-2 mb-1">
              <Leaf className="h-4 w-4 text-white" />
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
      )}
    </div>
  );
}
