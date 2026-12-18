'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, ShoppingBag, Package, User } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { useCustomerOrderSummary } from '@/hooks/use-customer-order-summary';
import { cn } from '@/lib/utils';
import { CART_ADDED_EVENT, playCartBagFeedback } from '@/lib/motion/cta';

const HIDDEN_PREFIXES = ['/admin', '/login', '/auth'];

/**
 * Fixed one-handed mobile bottom navigation bar for customer storefront routes.
 * Intentionally hidden on /checkout (step form) and auth/admin pages so primary CTAs stay unobstructed.
 */
export function CustomerMobileNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { summary } = useCustomerOrderSummary();
  const shopIconRef = React.useRef<HTMLSpanElement | null>(null);

  React.useEffect(() => {
    const onCartAdded = () => {
      playCartBagFeedback(shopIconRef.current);
    };
    window.addEventListener(CART_ADDED_EVENT, onCartAdded);
    return () => window.removeEventListener(CART_ADDED_EVENT, onCartAdded);
  }, []);

  const shouldHide =
    pathname === '/checkout' ||
    HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (shouldHide) return null;

  const navItems = [
    {
      href: '/',
      label: 'Home',
      icon: Home,
      isActive: pathname === '/',
    },
    {
      href: '/menu',
      label: 'Shop',
      icon: ShoppingBag,
      isActive:
        pathname.startsWith('/menu') ||
        pathname.startsWith('/catalog') ||
        pathname.startsWith('/order') && !pathname.startsWith('/orders'),
    },
    {
      href: '/orders',
      label: 'Orders',
      icon: Package,
      isActive:
        pathname.startsWith('/orders') ||
        pathname.startsWith('/checkout/confirmation'),
      badge: user && summary.active > 0 ? summary.active : 0,
    },
    {
      href: '/account',
      label: 'Account',
      icon: User,
      isActive: pathname.startsWith('/account'),
    },
  ];

  return (
    <nav
      aria-label="Customer mobile navigation"
      data-tour="customer-mobile-nav"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#070709]/95 backdrop-blur-xl supports-[backdrop-filter]:bg-[#070709]/85 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-4 px-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.isActive ? 'page' : undefined}
              className={cn(
                'cta-nav touch-manipulation min-h-[44px] flex-col gap-1 rounded-xl px-1 text-[11px] font-medium transition-[color,transform] duration-200 active:scale-[0.97]',
                item.isActive ? 'text-white font-semibold' : 'text-neutral-400 hover:text-white'
              )}
            >
              {item.isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-[2px] w-8 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.65)]"
                />
              )}
              <span
                ref={item.href === '/menu' ? shopIconRef : undefined}
                className="relative flex items-center justify-center"
              >
                <Icon
                  className={cn(
                    'h-5 w-5 transition-transform duration-200',
                    item.isActive && 'scale-105'
                  )}
                  aria-hidden="true"
                />
                {item.badge && item.badge > 0 ? (
                  <span className="animate-badge-pop absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9px] font-bold text-black">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                ) : null}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
