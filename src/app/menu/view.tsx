'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Navbar } from '@/components/marketing/Navbar';
import type { CatalogProduct } from '@/lib/commerce/types';
import { useCartStore } from '@/hooks/store';
import {
  Heart,
  Leaf,
  FlaskConical,
  Droplet,
  ShieldCheck,
  Check,
  Search,
  X,
} from 'lucide-react';
import { Reveal } from '@/components/motion/Reveal';
import { ShinyText } from '@/components/motion/ShinyText';
import { BorderBeam } from '@/components/motion/BorderBeam';
import { GsapGalleryStage } from '@/components/motion/GsapStagger';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { ImageReveal } from '@/components/motion/ImageReveal';
import { AddToCartButton } from '@/components/motion/CtaButtons';
import { Button } from '@/components/ui/button';
import { trackSelectItem, trackViewItemList } from '@/lib/analytics/ga4';

function SearchParamSync({ onChange }: { onChange: (value: string) => void }) {
  const params = useSearchParams();

  React.useEffect(() => {
    onChange(params.get('search') ?? '');
  }, [params, onChange]);

  return null;
}

export default function MenuView({ initialProducts }: { initialProducts?: CatalogProduct[] }) {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = React.useState('All');
  const [searchTerm, setSearchTerm] = React.useState('');
  const [wishlist, setWishlist] = React.useState<Record<string, boolean>>({});
  const [likedId, setLikedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem('brielle-wishlist');
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            setWishlist(parsed as Record<string, boolean>);
          }
        }
      } catch {
        // ignore invalid stored wishlist
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const [addedToast, setAddedToast] = React.useState<string | null>(null);
  const [products, setProducts] = React.useState<CatalogProduct[]>(initialProducts ?? []);
  const [isLoading, setIsLoading] = React.useState(initialProducts === undefined);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const hasInitialProductsRef = React.useRef((initialProducts ?? []).length > 0);

  const pillsRef = React.useRef<HTMLDivElement | null>(null);
  const [pill, setPill] = React.useState({ left: 0, width: 0, ready: false });

  const addItem = useCartStore((s) => s.addItem);

  const categories = ['All', 'Packages', 'Classic', 'Tropical', 'Detox', 'Wellness'];

  const requestProducts = React.useCallback(async () => {
    const response = await fetch('/api/products', { cache: 'no-store' });
    if (!response.ok) throw new Error('Unable to load products');
    const data = (await response.json()) as { products?: CatalogProduct[] };
    return Array.isArray(data.products) ? data.products : [];
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    requestProducts()
      .then((nextProducts) => {
        if (cancelled) return;
        setProducts(nextProducts);
        setLoadError(null);
      })
      .catch(() => {
        if (cancelled) return;
        if (!hasInitialProductsRef.current) {
          setLoadError('We could not load the menu right now. Please try again.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [requestProducts, reloadKey]);

  const handleRetry = () => {
    setIsLoading(true);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  };

  const featuredProduct = React.useMemo(
    () =>
      products.find((product) => product.slug === 'the-royal-box') ??
      products.find((product) => product.category.toLowerCase() === 'packages') ??
      products.find((product) => product.slug === 'tropical-sunset') ??
      products.find((product) => product.isBestSeller) ??
      products[0] ??
      null,
    [products]
  );

  const filteredProducts = React.useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === 'All' ||
        product.category.toLowerCase() === selectedCategory.toLowerCase();
      const matchesQuery =
        !query ||
        [product.name, product.category, product.subtitle, ...product.ingredients]
          .join(' ')
          .toLowerCase()
          .includes(query);
      return matchesCategory && matchesQuery;
    });
  }, [products, selectedCategory, searchTerm]);

  const trackedMenuListKeyRef = React.useRef('');
  React.useEffect(() => {
    if (isLoading || filteredProducts.length === 0) return;
    const key = `${selectedCategory}:${filteredProducts.map((p) => p.id).join(',')}`;
    if (trackedMenuListKeyRef.current === key) return;
    trackedMenuListKeyRef.current = key;
    trackViewItemList(
      'menu_catalog',
      `Menu - ${selectedCategory}`,
      filteredProducts.map((p, index) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        variant: p.subtitle,
        price: p.price,
        quantity: 1,
        index,
      }))
    );
  }, [isLoading, selectedCategory, filteredProducts]);

  React.useEffect(() => {
    const container = pillsRef.current;
    if (!container) return;

    const update = () => {
      const button = container.querySelector<HTMLButtonElement>(
        `[data-category="${selectedCategory}"]`
      );
      if (!button) return;
      setPill({ left: button.offsetLeft, width: button.offsetWidth, ready: true });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(container);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [selectedCategory]);

  const toggleWishlist = (id: string) => {
    setWishlist((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem('brielle-wishlist', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    setLikedId(id);
    setTimeout(() => setLikedId(null), 550);
  };

  const handleAddToCart = (product: CatalogProduct) => {
    if (product.stock <= 0) return;
    addItem(
      {
        id: product.id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        price: product.price,
        images: [
          {
            id: '1',
            productId: product.id,
            url: product.image,
            alt: product.name,
            order: 0,
            isPrimary: true,
          },
        ],
        categoryId: product.category,
        ingredients: product.ingredients,
        nutritionInfo: {
          servingSize:
            product.category.toLowerCase() === 'packages'
              ? product.subtitle || '350ml Bottles'
              : '250ml',
          calories: product.nutrition.calories,
          totalFat: product.nutrition.fat,
          saturatedFat: 0,
          transFat: 0,
          cholesterol: 0,
          sodium: 10,
          totalCarbohydrate: product.nutrition.carbs,
          dietaryFiber: 1,
          totalSugars: 15,
          addedSugars: 0,
          protein: product.nutrition.protein,
          vitaminD: 0,
          calcium: 20,
          iron: 0,
          potassium: 200,
        },
        tags: [product.category],
        isActive: true,
        isFeatured: true,
        trackInventory: true,
        stockQuantity: product.stock,
        lowStockThreshold: 10,
        rating: product.rating,
        reviewCount: product.reviews,
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      1
    );

    setAddedToast(product.name);
    setTimeout(() => setAddedToast(null), 2200);
  };

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <React.Suspense fallback={null}>
        <SearchParamSync onChange={setSearchTerm} />
      </React.Suspense>
      <Navbar />

      <main className="relative mx-auto max-w-[1400px] space-y-8 px-4 py-8 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
        <div className="pointer-events-none absolute -top-10 right-0 h-72 w-72 rounded-full bg-white/10 blur-[100px]" />

        <div className="relative grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-4">
            <Reveal>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-white">
                Our Menu
              </span>
              <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
                Fresh Juices, <br />
                <ShinyText>Real Goodness</ShinyText>
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-neutral-400">
                Explore 100% cold-pressed fresh fruit juices, natural fruit beverages, and festive
                boxes made with zero added sugar or water for chilled Accra delivery.
              </p>
            </Reveal>

            {searchTerm && (
              <div className="animate-scale-in flex items-center justify-between gap-3 rounded-xl border border-white/25 bg-white/5 px-4 py-2.5 text-xs">
                <span className="flex min-w-0 items-center gap-2 text-neutral-300">
                  <Search className="h-3.5 w-3.5 flex-shrink-0 text-white" />
                  <span className="truncate">
                    Results for <span className="font-semibold text-white">{searchTerm}</span>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    router.replace('/menu', { scroll: false });
                  }}
                  className="cta-base cta-touch rounded-full p-1 text-neutral-400 hover:bg-white/10 hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Category Pills */}
            <Reveal delay={80}>
              <div
                ref={pillsRef}
                data-tour="menu-categories"
                className="scrollbar-hide relative flex gap-2 overflow-x-auto pb-1"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 h-11 sm:h-9 rounded-full bg-white shadow-[0_0_18px_rgba(255,255,255,0.4)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    left: pill.left,
                    width: pill.width,
                    opacity: pill.ready ? 1 : 0,
                  }}
                />
                {categories.map((cat) => {
                  const isActive = selectedCategory === cat;
                  return (
                    <button
                      type="button"
                      key={cat}
                      data-category={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`cta-nav relative z-10 h-11 sm:h-9 flex-shrink-0 whitespace-nowrap rounded-full px-5 text-xs font-semibold ${
                        isActive
                          ? 'text-black'
                          : 'border border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </Reveal>

            {/* Featured Product Card */}
            <Reveal delay={150} variant="scale">
              <SpotlightCard className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0c0c0c] p-5 sm:p-6 shadow-2xl transition-colors duration-500 hover:border-white/30">
                <BorderBeam durationSec={11} />
                <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/15 blur-3xl" />
                <div className="relative z-10 space-y-4">
                  <div className="max-w-[68%] space-y-4 sm:max-w-[72%]">
                    <div className="inline-block rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                      {featuredProduct?.category?.toLowerCase() === 'packages'
                        ? 'Christmas Festive Highlight'
                        : 'Featured'}
                    </div>

                    <div>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                        {featuredProduct?.name ?? 'THE ROYAL BOX'}
                      </h2>
                      <p className="mt-1 text-xs text-neutral-400">
                        {featuredProduct?.subtitle ?? '60 × 350ml Bottles'}
                      </p>
                    </div>

                    <div className="text-xl sm:text-2xl font-black text-white">
                      GH₵{' '}
                      {(featuredProduct?.price ?? 1499).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </div>

                    <AddToCartButton
                      productId={featuredProduct?.id}
                      productName={featuredProduct?.name ?? 'THE ROYAL BOX'}
                      stock={featuredProduct?.stock ?? 0}
                      quantity={1}
                      showCartIcon
                      size="default"
                      className="rounded-full px-5 sm:px-6"
                      onAdd={() => {
                        if (!featuredProduct) return false;
                        handleAddToCart(featuredProduct);
                        return true;
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-2 min-[430px]:grid-cols-3 gap-2.5 border-t border-white/10 pt-4">
                    {[
                      { icon: Leaf, label: '100% Natural' },
                      { icon: FlaskConical, label: 'No Sugar' },
                      { icon: Droplet, label: 'Cold-Pressed' },
                    ].map(({ icon: Icon, label }) => (
                      <div key={label} className="flex min-w-0 items-center gap-1.5">
                        <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <span className="text-[10px] leading-tight text-neutral-300">{label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pointer-events-none absolute bottom-0 right-0 h-44 w-32 opacity-35 min-[390px]:opacity-65 sm:h-64 sm:w-48 sm:opacity-90">
                  <div className="relative h-full w-full">
                    <Image
                      src={featuredProduct?.image || '/products/the-royal-box.png'}
                      alt={
                        featuredProduct
                          ? `${featuredProduct.name}${featuredProduct.subtitle ? ` (${featuredProduct.subtitle})` : ''} — BRIELLE JUICI PRESS featured cold-pressed product`
                          : 'THE ROYAL BOX (60 × 350ml Bottles) — BRIELLE JUICI PRESS Christmas festive package'
                      }
                      fill
                      sizes="192px"
                      className="object-cover object-left-bottom"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0c0c0c] via-[#0c0c0c]/30 to-transparent" />
                  </div>
                </div>
              </SpotlightCard>
            </Reveal>
          </div>

          {/* Right Column: Product Grid */}
          <div data-tour="menu-grid" className="lg:col-span-8">
            <div className="mb-4 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">
              <span>
                {filteredProducts.length}{' '}
                {filteredProducts.length > 0 &&
                filteredProducts.every((p) => p.category.toLowerCase() === 'packages')
                  ? filteredProducts.length === 1
                    ? 'package'
                    : 'packages'
                  : filteredProducts.length === 1
                    ? 'item'
                    : 'items'}
              </span>
              <span className="hidden sm:inline">Pressed fresh daily</span>
            </div>

            {isLoading && (
              <div aria-busy="true" className="space-y-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-neutral-400">
                  Loading menu...
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="skeleton-shimmer h-[290px] rounded-2xl border border-white/8 bg-[#0d0d0d]"
                    />
                  ))}
                </div>
              </div>
            )}

            {loadError && (
              <div
                role="alert"
                className="animate-scale-in rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-16 text-center"
              >
                <p className="font-semibold text-white">Unable to load menu</p>
                <p className="mt-1 text-xs text-neutral-500">{loadError}</p>
                <Button
                  type="button"
                  variant="lime"
                  size="sm"
                  onClick={handleRetry}
                  className="mt-4 rounded-full px-5"
                >
                  Try again
                </Button>
              </div>
            )}

            {!isLoading && !loadError && (
            <GsapGalleryStage
              transitionKey={`${selectedCategory}-${searchTerm}`}
              className={`grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 ${
                filteredProducts.length === 3 ? '' : '2xl:grid-cols-4'
              }`}
            >
              {filteredProducts.map((product, index) => {
                const isFavorite = wishlist[product.id];
                const isAdded = addedToast === product.name;

                return (
                  <article
                    key={product.id}
                    className="animate-rise"
                    style={{ animationDelay: `${Math.min(index, 8) * 55}ms` }}
                  >
                    <div className="group relative flex h-full flex-col justify-between rounded-2xl border border-white/8 bg-[#0d0d0d] p-3.5 transition-all duration-500 hover:-translate-y-1 hover:border-white/40 hover:shadow-[0_20px_40px_-18px_rgba(0,0,0,0.9)] focus-within:border-white/40">
                      <div className="relative z-[4]">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          {product.isBestSeller ? (
                            <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-black">
                              {product.category.toLowerCase() === 'packages' ? 'Festive Box' : 'Best Seller'}
                            </span>
                          ) : (
                            <span className="text-[9px] font-semibold uppercase tracking-wider text-neutral-500">
                              {product.category}
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => toggleWishlist(product.id)}
                            className={`cta-base cta-touch cta-touch-square min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-full p-2 ${
                              isFavorite
                                ? 'text-white'
                                : 'text-neutral-400 hover:text-white'
                            }`}
                            aria-label={
                              isFavorite ? 'Remove from wishlist' : 'Add to wishlist'
                            }
                            aria-pressed={isFavorite}
                          >
                            <Heart
                              className={`h-4 w-4 transition-transform duration-300 ${
                                isFavorite ? 'fill-white text-white' : ''
                              } ${likedId === product.id ? 'animate-wiggle' : ''}`}
                            />
                          </button>
                        </div>

                        <Link
                          href={`/catalog/${product.slug}`}
                          onClick={() =>
                            trackSelectItem('menu_catalog', `Menu - ${selectedCategory}`, {
                              id: product.id,
                              name: product.name,
                              category: product.category,
                              variant: product.subtitle,
                              price: product.price,
                              quantity: 1,
                              index,
                            })
                          }
                          className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                        >
                          <ImageReveal
                            variant="emerald-curtain"
                            className="relative mb-3 flex h-44 w-full items-center justify-center rounded-xl bg-black/40 sm:h-40"
                          >
                            {product.image ? (
                              <Image
                                src={product.image}
                                alt={`${product.name}${product.subtitle ? ` (${product.subtitle})` : ''} — 100% cold-pressed ${product.category.toLowerCase() === 'packages' ? 'juice box package' : 'fruit juice'} by BRIELLE JUICI PRESS`}
                                fill
                                priority={index < 2}
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                              />
                            ) : (
                              <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-white/[0.03] text-neutral-600">
                                <Leaf className="h-7 w-7" />
                                <span className="text-[10px] font-semibold uppercase tracking-widest">
                                  Cold-Pressed
                                </span>
                              </div>
                            )}
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                            {product.stock <= 0 ? (
                              <span className="absolute left-2 top-2 rounded-full border border-white/15 bg-black/80 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-neutral-300 backdrop-blur-sm">
                                Sold Out
                              </span>
                            ) : product.stock <= 5 ? (
                              <span className="absolute left-2 top-2 rounded-full border border-white/20 bg-black/75 px-2 py-0.5 text-[9px] font-semibold text-white backdrop-blur-sm">
                                Only {product.stock} left
                              </span>
                            ) : null}
                            <span className="absolute bottom-2 right-2 translate-y-2 rounded-full bg-black/75 px-2 py-1 text-[9px] font-semibold text-white opacity-0 backdrop-blur-sm transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                              View details
                            </span>
                          </ImageReveal>

                          <div className="mb-2.5 space-y-0.5">
                            <h3 className="truncate text-sm font-bold text-white transition-colors duration-300 group-hover:text-neutral-200">
                              {product.name}
                            </h3>
                            <p className="truncate text-[11px] text-neutral-400">
                              {product.subtitle}
                            </p>
                          </div>
                        </Link>

                        <div className="mb-3 flex items-baseline justify-between gap-2">
                          <span className="text-base font-extrabold text-white">
                            GH₵ {product.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <span className="text-[10px] font-medium text-neutral-500">
                            {product.stock > 0 ? 'In Stock' : 'Restocking soon'}
                          </span>
                        </div>
                      </div>

                      <div className="relative z-[4]">
                        <AddToCartButton
                          productId={product.id}
                          productName={product.name}
                          quantity={1}
                          stock={product.stock}
                          added={isAdded}
                          showCartIcon
                          size="sm"
                          onAdd={() => {
                            handleAddToCart(product);
                            return true;
                          }}
                          className="w-full rounded-lg"
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </GsapGalleryStage>
            )}

            {!isLoading && !loadError && filteredProducts.length === 0 && (
              <div className="animate-scale-in rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-16 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/5 text-neutral-400">
                  <Search className="h-5 w-5" />
                </div>
                <p className="font-semibold text-white">No items found</p>
                <p className="mt-1 text-xs text-neutral-500">
                  Try another category or clear your search.
                </p>
                <button
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedCategory('All');
                    router.replace('/menu', { scroll: false });
                  }}
                  className="cta-base cta-touch mt-4 rounded-full bg-white px-5 py-2 text-xs font-bold text-black transition hover:bg-neutral-300"
                >
                  Show all juices
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Trust Badges Strip */}
        <Reveal className="rounded-2xl border border-white/8 bg-[#0b0b0b] p-4 sm:p-6">
          <div className="grid grid-cols-2 items-center justify-items-center gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { icon: Leaf, title: '100%', copy: 'Cold-Pressed' },
              { icon: Heart, title: 'No Added', copy: 'Sugar' },
              { icon: Droplet, title: 'No Added', copy: 'Water' },
              { icon: Leaf, title: 'Natural', copy: 'Ingredients' },
              { icon: ShieldCheck, title: 'Freshness', copy: 'Guaranteed' },
            ].map(({ icon: Icon, title, copy }, index) => (
              <div
                key={`${title}-${copy}`}
                className="group flex items-center gap-3"
                style={{ animationDelay: `${index * 80}ms` }}
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-all duration-500 group-hover:-translate-y-0.5 group-hover:bg-white/20 group-hover:shadow-[0_0_18px_rgba(255,255,255,0.3)]">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <p className="text-xs font-bold text-white">{title}</p>
                  <p className="text-[11px] text-neutral-400">{copy}</p>
                </div>
              </div>
            ))}
          </div>
        </Reveal>
      </main>

      {/* Floating Add To Cart Toast */}
      {addedToast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-[calc(8.75rem+env(safe-area-inset-bottom))] left-1/2 z-[80] w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 overflow-hidden rounded-xl border border-white/40 bg-[#121212] px-4 py-2.5 text-white shadow-2xl md:bottom-24 md:left-auto md:right-6 md:w-auto md:max-w-md md:translate-x-0 md:px-5 md:py-3"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-black">
              <Check className="h-4 w-4" />
            </div>
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">
              Added <span className="text-white">{addedToast}</span> to cart!
            </p>
            <Link
              href="/checkout"
              className="cta-base inline-flex min-h-[44px] sm:min-h-0 shrink-0 items-center rounded-full border border-white/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white transition hover:border-white/40 hover:text-white"
            >
              Checkout
            </Link>
          </div>
          <span
            aria-hidden="true"
            className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-white"
            style={{ animation: 'toast-progress 2.2s linear both' }}
          />
        </div>
      )}
    </div>
  );
}
