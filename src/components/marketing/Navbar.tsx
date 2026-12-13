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
  Sun,
  Moon,
  Laptop,
  Sparkles,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { CartSheet } from '@/components/customer/CartSheet';
import { PRODUCTS } from '@/lib/data';
import type { CatalogProduct } from '@/lib/commerce/types';
import { Magnetic } from '@/components/motion/Magnetic';
import { cn } from '@/lib/utils';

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
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();
  const { summary } = useCustomerOrderSummary();
  const [mounted, setMounted] = React.useState(false);
  const [cartOpen, setCartOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [scrolled, setScrolled] = React.useState(false);
  const [liveProducts, setLiveProducts] = React.useState<CatalogProduct[]>(PRODUCTS);
  const loadedProductsRef = React.useRef(false);

  const items = useCartStore((state) => state.items);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  React.useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(timer);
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
    document.body.style.overflow = searchOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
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

          <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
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

          <div className="flex items-center gap-1.5 sm:gap-3">
            <button
              onClick={() => setSearchOpen(true)}
              className="group relative rounded-full p-2 text-neutral-400 transition-all duration-300 hover:bg-white/5 hover:text-white active:scale-90"
              aria-label="Search"
            >
              <Search className="h-5 w-5 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />
            </button>

            <button
              onClick={() => setCartOpen(true)}
              className="group relative rounded-full p-2 text-neutral-300 transition-all duration-300 hover:bg-white/5 hover:text-white active:scale-90"
              aria-label={`Shopping cart, ${totalCount} items`}
            >
              <ShoppingBag className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5" />
              {totalCount > 0 && (
                <span
                  key={totalCount}
                  className="animate-badge-pop absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-black shadow-[0_0_10px_rgba(255, 255, 255,0.6)]"
                >
                  {totalCount}
                </span>
              )}
            </button>

            {user && (
              <Link
                href="/orders"
                aria-label={`My orders, ${summary.active} active`}
                className="group relative rounded-full p-2 text-neutral-300 transition-all duration-300 hover:bg-white/5 hover:text-white active:scale-90"
              >
                <Package className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5" />
                <OrderBadge count={summary.active} />
              </Link>
            )}

            {mounted && (
              <button
                onClick={() =>
                  setTheme(theme === 'dark' ? 'light' : theme === 'light' ? 'system' : 'dark')
                }
                title={`Current: ${theme}. Click to switch`}
                className="group rounded-full p-2 text-neutral-400 transition-all duration-300 hover:bg-white/5 hover:text-white active:scale-90"
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? (
                  <Moon className="h-4 w-4 text-white transition-transform duration-500 group-hover:-rotate-12" />
                ) : theme === 'light' ? (
                  <Sun className="h-4 w-4 text-white transition-transform duration-500 group-hover:rotate-90" />
                ) : (
                  <Laptop className="h-4 w-4 text-neutral-400" />
                )}
              </button>
            )}

            <Magnetic strength={6} className="hidden sm:inline-block">
              <Link
                href="/menu"
                className="shine inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black shadow-[0_0_20px_rgba(255, 255, 255,0.3)] transition-all duration-300 hover:bg-neutral-300 hover:shadow-[0_0_30px_rgba(255, 255, 255,0.55)] active:scale-95"
              >
                <span>Order Now</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
            </Magnetic>
          </div>
        </div>
      </header>

      <CartSheet open={cartOpen} onOpenChange={setCartOpen} />

      {/* Quick search palette */}
      {searchOpen && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-20 sm:pt-28">
          <div
            className="animate-backdrop-in absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setSearchOpen(false)}
          />
          <form
            onSubmit={submitSearch}
            className="animate-scale-in relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#121212] shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
              <Search className="h-5 w-5 text-white" />
              <input
                type="text"
                autoFocus
                placeholder="Search fresh cold-pressed juices..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="flex-1 bg-transparent text-base text-white placeholder-neutral-500 focus:outline-none"
                aria-label="Search juices"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-neutral-400 transition hover:bg-white/15 hover:text-white"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-4">
              {searchQuery.trim() && results.length === 0 && (
                <div className="py-8 text-center text-sm text-neutral-500">
                  No juices matched “{searchQuery}”. Try watermelon, detox or citrus.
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
                          GH₵ {product.price.toFixed(2)}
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
                    Popular Flavors
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {['Watermelon Bliss', 'Green Detox', 'Pineapple Glow', 'Tropical Sunset', 'Citrus Cleanse'].map(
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
