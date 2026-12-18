'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { ChevronLeft, ChevronRight, LayoutDashboard, ShoppingBag, Users, Package, Truck, BarChart3, Megaphone, Settings, Home, Box, ShoppingCart, Heart, HelpCircle } from 'lucide-react';

const Star = ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
  <svg className={className} {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

const customerNavItems = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/catalog', label: 'Juices', icon: ShoppingBag },
  { href: '/order', label: 'Order', icon: ShoppingCart },
  { href: '/about', label: 'About', icon: Heart },
  { href: '/reviews', label: 'Reviews', icon: Star },
  { href: '/contact', label: 'Contact', icon: HelpCircle },
];

const adminNavItems = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/admin/fulfil', label: 'Fulfil', icon: Truck },
  { href: '/admin/products', label: 'Products', icon: Box },
  { href: '/admin/inventory', label: 'Inventory', icon: Package },
  { href: '/admin/customers', label: 'Customers', icon: Users },
  { href: '/admin/delivery', label: 'Delivery', icon: Truck },
  { href: '/admin/ledger', label: 'Ledger', icon: BarChart3 },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin/marketing', label: 'Marketing', icon: Megaphone },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  collapsed?: boolean;
  onCollapseToggle?: () => void;
  viewMode: 'customer' | 'admin';
}

export function Sidebar({ collapsed = false, onCollapseToggle, viewMode }: SidebarProps) {
  const pathname = usePathname();
  const navItems = viewMode === 'customer' ? customerNavItems : adminNavItems;
  const brandName = 'BRIELLE';
  const brandTagline = 'JUICI PRESS';

  return (
    <div
      className={cn(
        'flex h-full flex-col bg-black transition-all duration-300 ease-in-out',
        collapsed ? 'w-[64px]' : 'w-[224px]'
      )}
      role="navigation"
      aria-label={viewMode === 'customer' ? 'Customer navigation' : 'Admin navigation'}
    >
      <div className="flex h-16 items-center justify-between px-4 border-b border-white/10">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white">
              <span className="text-black font-bold text-lg">B</span>
            </div>
            <div>
              <p className="text-white font-semibold text-sm tracking-tight">{brandName}</p>
              <p className="text-white text-xs tracking-wide">{brandTagline}</p>
            </div>
          </div>
        )}
        {collapsed && (
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white mx-auto">
            <span className="text-black font-bold text-lg">B</span>
          </div>
        )}
        {!collapsed && onCollapseToggle && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-white/60 hover:text-white hover:bg-white/10"
            onClick={onCollapseToggle}
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        )}
      </div>

      <ScrollArea className="flex-1">
        <nav className="flex-1 p-3 space-y-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-white text-black'
                    : 'text-white/70 hover:text-white hover:bg-white/10',
                  collapsed && 'justify-center'
                )}
                aria-current={isActive ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
              >
                <Icon className={cn('h-5 w-5 flex-shrink-0', isActive && 'text-black')} aria-hidden="true" />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </ScrollArea>

      <div className="border-t border-white/10 p-3">
        <Separator className="mb-3 border-white/10" />
        {onCollapseToggle && (
          <Button
            variant="ghost"
            className="w-full justify-start text-white/70 hover:text-white hover:bg-white/10"
            onClick={onCollapseToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4 mx-auto" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4 mr-3" />
                <span>Collapse</span>
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
