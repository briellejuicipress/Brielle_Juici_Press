'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useCartStore, useUIStore } from '@/hooks/store';
import { Home, Menu, ShoppingBag, User, ShoppingCart } from 'lucide-react';

const navItems = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/catalog', label: 'Menu', icon: Menu, match: (pathname: string) => pathname.startsWith('/catalog') },
  { href: '/orders', label: 'Orders', icon: ShoppingBag, match: (pathname: string) => pathname.startsWith('/orders') },
  { href: '/checkout', label: 'Cart', icon: ShoppingCart, match: (pathname: string) => pathname.startsWith('/checkout') },
  { href: '/account', label: 'Account', icon: User, match: (pathname: string) => pathname.startsWith('/account') },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const viewMode = useUIStore((s) => s.viewMode);
  const cartCount = useCartStore((s) => s.items.reduce((sum, item) => sum + item.quantity, 0));

  if (viewMode === 'admin') return null;

  const isCheckout = pathname.startsWith('/checkout');

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-[#0b0b0b] border-t border-white/8 lg:hidden pb-[env(safe-area-inset-bottom)]"
      aria-label="Mobile navigation"
    >
      <div className="grid grid-cols-5 h-16">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.match ? item.match(pathname) : pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
                isActive ? 'text-white' : 'text-neutral-400 hover:text-neutral-200'
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {item.href === '/checkout' && !isCheckout && cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-black px-1 text-[9px] font-bold text-white">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
                {item.href === '/checkout' && isCheckout && (
                  <span className={cn('absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold text-white', cartCount > 0 ? 'bg-black' : 'bg-gray-400')}>
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </span>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
