'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { BrielleLogo } from '@/components/brand/BrielleLogo';
import { useCartStore } from '@/hooks/store';
import { useAuth } from '@/lib/auth/auth-context';
import { useCustomerOrderSummary } from '@/hooks/use-customer-order-summary';
import {
  Search,
  ShoppingBag,
  Package,
  ArrowRight,
  Sparkles,
  Menu,
  User,
} from 'lucide-react';
import { CartSheet } from '@/components/customer/CartSheet';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import type { CatalogProduct } from '@/lib/commerce/types';
import { Magnetic } from '@/components/motion/Magnetic';
import { TourTrigger } from '@/components/onboarding/GuidedTour';
import { cn } from '@/lib/utils';
import { CART_ADDED_EVENT, playCartBagFeedback } from '@/lib/motion/cta';

function OrderBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      key={count}
      className="animate-badge-pop absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-black shadow-[0_0_10px_rgba(255,255,255,0.6)]"
    >
      {count > 9 ? '9+' : count}
    </span>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const { summary } = useCustomerOrderSummary();
  const [mounted, setMounted] = React.useState(false);
  const [cartOpen, setCartOpen] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [scrolled, setScrolled] = React.useState(false);
  const [liveProducts, setLiveProducts] = React.useState<CatalogProduct[]>([]);
  const loadedProductsRef = React.useRef(false);
  const cartTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const searchTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const wasSearchOpenRef = React.useRef(false);

  const items = useCartStore((state) => state.items);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  React.useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    const onCartAdded = () => {
      playCartBagFeedback(cartTriggerRef.current);
    };
    window.addEventListener(CART_ADDED_EVENT, onCartAdded);
    return () => window.removeEventListener(CART_ADDED_EVENT, onCartAdded);
  }, []);

  React.useEffect(() => {
    if (!searchOpen || loadedProductsRef.current) return;
    loadedProductsRef.current = true;
    fetch('/api/products')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed'))))
      .then((data: { products?: CatalogProduct[] }) => {
        if (Array.isArray(data.products) && data.products.length > 0) {
          setLiveProducts(data.products);
        }
      })
      .catch(() => {
        loadedProductsRef.current = false;
      });
  }, [searchOpen]);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setSearchOpen(false);
      setMobileMenuOpen(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [pathname]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchOpen(false);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  React.useEffect(() => {
    if (searchOpen) {
      wasSearchOpenRef.current = true;
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const focusTimer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 20);
      return () => {
        window.clearTimeout(focusTimer);
        document.body.style.overflow = prevOverflow;
      };
    } else if (wasSearchOpenRef.current) {
      wasSearchOpenRef.current = false;
      searchTriggerRef.current?.focus();
    }
    return undefined;
  }, [searchOpen]);

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/menu', label: 'Menu' },
    { href: '/about', label: 'About' },
    { href: '/reviews', label: 'Reviews' },
    { href: '/contact', label: 'Contact' },
  ];

  const results = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    return liveProducts.filter((product) =>
      [product.name, product.category, product.subtitle, ...product.ingredients]
        .join(' ')
        .toLowerCase()
        .includes(query)
    ).slice(0, 5);
  }, [searchQuery, liveProducts]);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchOpen(false);
    router.push(`/menu?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
    <>
      <header
        data-hydrated={mounted ? 'true' : 'false'}
        className={cn(
          'sticky top-0 z-50 w-full border-b transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
          scrolled
            ? 'border-white/10 bg-[#050508]/85 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl supports-[backdrop-filter]:bg-[#050508]/70'
            : 'border-white/5 bg-[#050508]/90 backdrop-blur-md'
        )}
      >
        <div
          className={cn(
            'mx-auto flex max-w-7xl items-center justify-between px-4 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-6 lg:px-8',
            scrolled ? 'h-16' : 'h-20'
          )}
        >
          <div className="flex-shrink-0">
            <BrielleLogo size="md" />
          </div>

          <nav
            data-tour="main-nav"
            className="hidden items-center gap-4 lg:gap-8 md:flex"
            aria-label="Main navigation"
          >
            {navLinks.map((link, index) => {
              const isActive =
                pathname === link.href ||
                (link.href === '/menu' && pathname.startsWith('/catalog'));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  data-active={isActive}
                  className={cn(
                    'nav-underline py-1 text-sm font-medium tracking-wide transition-colors duration-300',
                    isActive ? 'text-white font-semibold' : 'text-neutral-400 hover:text-white'
                  )}
                  style={{ transitionDelay: `${index * 20}ms` }}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
            <button
              ref={searchTriggerRef}
              type="button"
              onClick={() => setSearchOpen(true)}
              data-tour="brand-search"
              className="cta-base group relative h-11 w-11 rounded-full text-neutral-400 hover:bg-white/5 hover:text-white"
              aria-label="Search"
            >
              <Search className="h-5 w-5 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />
            </button>

            <button
              ref={cartTriggerRef}
              type="button"
              onClick={() => setCartOpen(true)}
              data-tour="cart-drawer"
              className="cta-base group relative h-11 w-11 rounded-full text-neutral-300 hover:bg-white/5 hover:text-white"
              aria-label={`Shopping cart, ${totalCount} items`}
            >
              <ShoppingBag className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5" />
              {totalCount > 0 && (
                <span
                  key={totalCount}
                  className="animate-badge-pop absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-black shadow-[0_0_10px_rgba(255,255,255,0.6)]"
                >
                  {totalCount}
                </span>
              )}
            </button>

            {user && (
              <Link
                href="/orders"
                aria-label={`My orders, ${summary.active} active`}
                className="cta-nav hidden md:inline-flex group relative h-11 w-11 rounded-full text-neutral-300 hover:bg-white/5 hover:text-white"
              >
                <Package className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5" />
                <OrderBadge count={summary.active} />
              </Link>
            )}

            <TourTrigger scope="customer" className="hidden min-[360px]:inline-flex" />

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              data-tour="mobile-menu-trigger"
              className="cta-base group h-11 w-11 rounded-full text-neutral-300 hover:bg-white/5 hover:text-white md:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Magnetic strength={6} className="hidden sm:inline-block">
              <Link
                href="/menu"
                className="cta-base shine group min-h-[44px] rounded-full bg-white px-3.5 lg:px-5 py-2.5 text-xs lg:text-sm font-semibold text-black shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:bg-neutral-200 hover:-translate-y-0.5 hover:shadow-[0_0_30px_rgba(255,255,255,0.55)]"
              >
                <span>Order Now</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
            </Magnetic>
          </div>
        </div>
      </header>

      <CartSheet open={cartOpen} onOpenChange={setCartOpen} />

      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent
          side="right"
          data-lenis-prevent="true"
          className="flex w-[min(80vw,17.5rem)] max-w-[280px] sm:max-w-[280px] flex-col justify-between overflow-hidden border-l border-white/10 bg-[#0b0b0b] p-5 sm:p-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] text-white"
        >
          <div className="flex min-h-0 flex-1 flex-col gap-5">
            <SheetHeader className="text-left shrink-0 pr-10">
              <SheetTitle className="text-base font-bold tracking-wider text-white">
                BRIELLE JUICI PRESS
              </SheetTitle>
              <SheetDescription className="text-xs text-neutral-400">
                Pure. Fresh. Powerful.
              </SheetDescription>
            </SheetHeader>

            <nav
              aria-label="Mobile drawer navigation"
              data-lenis-prevent="true"
              className="flex flex-1 min-h-0 flex-col space-y-1.5 overflow-y-auto pr-1"
            >
              {[
                ...navLinks,
                { href: '/order', label: 'Wholesale & Bulk' },
                { href: '/orders', label: 'My Orders' },
                { href: '/account', label: 'My Account' },
              ].map((link) => {
                const isActive =
                  pathname === link.href ||
                  (link.href === '/menu' && pathname.startsWith('/catalog'));
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-white text-black font-bold'
                        : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                    )}
                  >
                    <span>{link.label}</span>
                    <ArrowRight className="h-3.5 w-3.5 opacity-60" />
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 border-t border-white/10 pt-4 shrink-0">
            <TourTrigger
              scope="customer"
              label="Guided Page Tour"
              onBeforeStart={() => setMobileMenuOpen(false)}
              className="w-full justify-start gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-2.5 text-neutral-200 hover:bg-white/10"
            />
            <Link
              href="/account"
              onClick={() => setMobileMenuOpen(false)}
              className="cta-nav min-h-[44px] flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/10"
            >
              <User className="h-4 w-4 shrink-0" />
              <span className="truncate">{user ? `Account (${user.name})` : 'Sign In / Create Account'}</span>
            </Link>
            <Link
              href="/menu"
              onClick={() => setMobileMenuOpen(false)}
              className="shine cta-base flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-xs font-bold text-black transition hover:bg-neutral-200"
            >
              <span>Order Fresh Juices</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </SheetContent>
      </Sheet>

      {/* Quick search palette */}
      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search fresh cold-pressed juices"
          data-scroll-lock="true"
          data-lenis-prevent="true"
          className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto px-3 pt-4 pb-6 sm:px-4 sm:pt-20"
        >
          <div
            className="animate-backdrop-in fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setSearchOpen(false)}
          />
          <form
            onSubmit={submitSearch}
            className="animate-scale-in relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#121212] shadow-2xl"
          >
            <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
              <Search className="h-5 w-5 shrink-0 text-white" />
              <input
                ref={searchInputRef}
                type="text"
                autoFocus
                placeholder="Search festive boxes or cold-pressed juices..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="min-w-0 flex-1 bg-transparent py-2 text-base text-white placeholder-neutral-500 focus:outline-none sm:text-base"
                aria-label="Search packages and juices"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="cta-base min-h-[44px] min-w-[44px] rounded-lg bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-neutral-300 transition hover:bg-white/15 hover:text-white"
              >
                ESC
              </button>
            </div>

            <div
              data-lenis-prevent="true"
              className="max-h-[min(60dvh,calc(100dvh-10rem))] overflow-y-auto p-4"
            >
              {searchQuery.trim() && results.length === 0 && (
                <div className="py-8 text-center text-sm text-neutral-500">
                  No items matched “{searchQuery}”. Try Royal Box, Golden Box, or Festive Box.
                </div>
              )}

              {results.length > 0 && (
                <ul className="space-y-1.5">
                  {results.map((product) => (
                    <li key={product.id}>
                      <Link
                        href={`/catalog/${product.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="group flex items-center gap-3 rounded-xl border border-transparent p-2 transition-all duration-200 hover:border-white/10 hover:bg-white/5"
                      >
                        <span className="relative h-11 w-11 flex-shrink-0 overflow-hidden rounded-lg bg-black/40">
                          <Image
                            src={product.image}
                            alt={product.name}
                            fill
                            sizes="44px"
                            className="object-cover transition-transform duration-500 group-hover:scale-110"
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-white">
                            {product.name}
                          </span>
                          <span className="block truncate text-[11px] text-neutral-500">
                            {product.subtitle}
                          </span>
                        </span>
                        <span className="text-sm font-bold text-white">
                          GH₵ {product.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              {!searchQuery.trim() && (
                <>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    <Sparkles className="h-3.5 w-3.5 text-white" />
                    {liveProducts.length > 0 && liveProducts.every((p) => p.category.toLowerCase() === 'packages')
                      ? 'Christmas Festive Packages'
                      : 'Popular Selections'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(liveProducts.length > 0
                      ? liveProducts.slice(0, 5).map((p) => p.name)
                      : ['THE ROYAL BOX', 'THE GOLDEN BOX', 'THE FESTIVE BOX']
                    ).map(
                      (item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setSearchQuery(item)}
                          className="rounded-full border border-white/5 bg-white/5 px-3 py-1.5 text-xs text-neutral-300 transition-all duration-200 hover:border-white/30 hover:bg-white/10 hover:text-white"
                        >
                          {item}
                        </button>
                      )
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5 text-[10px] text-neutral-500">
              <span>Press Enter to view all results</span>
              <span className="hidden sm:inline">⌘K to open</span>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
