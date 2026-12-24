'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import {
  ArrowRight,
  Leaf,
  Droplets,
  Ban,
  ShieldCheck,
  Heart,
  Sparkles,
  Star,
} from 'lucide-react';
import type { CatalogProduct } from '@/lib/commerce/types';
import { useCartStore } from '@/hooks/store';
import { Reveal } from '@/components/motion/Reveal';
import { CountUp } from '@/components/motion/CountUp';
import { Marquee } from '@/components/motion/Marquee';
import { SplitText } from '@/components/motion/SplitText';
import { BlurText } from '@/components/motion/BlurText';
import { ShinyText } from '@/components/motion/ShinyText';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { GsapHeroSequence } from '@/components/motion/GsapHero';
import { GsapStagger } from '@/components/motion/GsapStagger';
import { HeroAtmosphereLoader } from '@/components/motion/HeroAtmosphereLoader';
import { AddToCartButton, NavigationCtaLink } from '@/components/motion/CtaButtons';
import { OPEN_CONSENT_BANNER_EVENT } from '@/components/analytics/GoogleAnalyticsConsent';
import { resolveGaMeasurementId, trackSelectItem, trackViewItemList } from '@/lib/analytics/ga4';

export default function HomeView({ initialProducts }: { initialProducts?: CatalogProduct[] }) {
  const addItem = useCartStore((s) => s.addItem);
  const [products, setProducts] = React.useState<CatalogProduct[]>(initialProducts ?? []);
  const [isLoadingProducts, setIsLoadingProducts] = React.useState(initialProducts === undefined);
  const [productsError, setProductsError] = React.useState<string | null>(null);
  const initialCountRef = React.useRef((initialProducts ?? []).length);
  const trackedListKeyRef = React.useRef<string>('');

  React.useEffect(() => {
    if (isLoadingProducts || products.length === 0) return;
    const listItems = products.slice(0, 4);
    const listKey = listItems.map((p) => p.id).join(',');
    if (trackedListKeyRef.current === listKey) return;
    trackedListKeyRef.current = listKey;
    trackViewItemList(
      'home_featured',
      'Featured Cold-Pressed Blends',
      listItems.map((p, index) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        variant: p.subtitle,
        price: p.price,
        quantity: 1,
        index,
      }))
    );
  }, [isLoadingProducts, products]);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/products', { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Unable to load products');
        return response.json() as Promise<{ products?: CatalogProduct[] }>;
      })
      .then((data) => {
        if (cancelled) return;
        setProducts(Array.isArray(data.products) ? data.products : []);
        setProductsError(null);
      })
      .catch(() => {
        if (cancelled) return;
        if (initialCountRef.current === 0) {
          setProductsError('Featured products are unavailable right now.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProducts(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleQuickAdd = (product: CatalogProduct) => {
    if (product.stock <= 0) return false;
    addItem({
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
        servingSize: product.category.toLowerCase() === 'packages' ? product.subtitle || '350ml Bottles' : '250ml',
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
    });
    return true;
  };

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      <main>
      {/* Hero Section */}
      <section className="bg-noise relative overflow-hidden pb-16 pt-6 lg:pb-24 lg:pt-12">
        <HeroAtmosphereLoader />
        {/* Aurora ambience */}
        <div
          className="aurora-blob -right-24 top-[-180px] h-[520px] w-[520px] bg-[radial-gradient(circle,rgba(101,163,13,0.55),transparent_65%)]"
          style={{ animationDelay: '-4s' }}
        />
        <div
          className="aurora-blob -left-32 bottom-[-220px] h-[480px] w-[480px] bg-[radial-gradient(circle,rgba(255,255,255,0.32),transparent_65%)]"
          style={{ animationDelay: '-11s' }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(ellipse at 50% 0%, #000 20%, transparent 75%)',
            WebkitMaskImage: 'radial-gradient(ellipse at 50% 0%, #000 20%, transparent 75%)',
          }}
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <GsapHeroSequence className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-6">
            {/* Left Content Column */}
            <div className="z-10 space-y-6 lg:col-span-6 lg:space-y-8">
              <div data-hero-eyebrow>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3.5 py-1.5">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-white sm:text-xs">
                    Pure. Fresh. Powerful.
                  </span>
                </div>
              </div>

              <div>
                <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
                  <SplitText text="100% Cold-Pressed" delay={0.05} />
                  <ShinyText className="mt-1 block">
                    Fresh Juices
                  </ShinyText>
                </h1>
              </div>

              <div data-hero-copy>
                <p className="max-w-xl text-base font-normal leading-relaxed text-neutral-300 sm:text-lg">
                  Real fruits. Natural cold-pressed fruit beverages with no added sugar, no added
                  water, and chilled juice delivery across Accra.
                </p>
              </div>

              <div data-hero-cta>
                <div className="flex flex-wrap items-center gap-4 pt-2" data-tour="hero-cta">
                  <NavigationCtaLink href="/menu" variant="primary" size="lg" magnetic>
                    Order Now
                  </NavigationCtaLink>

                  <NavigationCtaLink href="/menu" variant="outline" size="lg">
                    Browse Fresh Menu &amp; Boxes
                  </NavigationCtaLink>
                </div>
              </div>

              <div data-hero-trust>
                <div className="grid max-w-lg grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 border-t border-white/10 pt-8">
                  {[
                    { icon: Leaf, title: '100%', subtitle: 'Cold-Pressed' },
                    { icon: Ban, title: 'No Added', subtitle: 'Sugar' },
                    { icon: Droplets, title: 'No Added', subtitle: 'Water' },
                  ].map(({ icon: Icon, title, subtitle }, index) => (
                    <div
                      key={subtitle}
                      className="group flex min-w-0 items-center gap-2.5 sm:gap-3"
                      style={{ animationDelay: `${index * 90}ms` }}
                    >
                      <div className="flex h-10 w-10 sm:h-11 sm:w-11 flex-shrink-0 items-center justify-center rounded-full border border-white/30 bg-neutral-700/60 text-white transition-all duration-500 group-hover:-translate-y-0.5 group-hover:border-white/60 group-hover:bg-white/15 group-hover:shadow-[0_0_18px_rgba(255,255,255,0.35)]">
                        <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold leading-tight text-white">{title}</p>
                        <p className="text-[11px] leading-tight text-neutral-400">{subtitle}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Bottles Column */}
            <div className="relative flex items-center justify-center lg:col-span-6" data-tour="hero-showcase">
              <div className="w-full">
                <div className="relative mx-auto w-full max-w-[620px]">
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-8 rounded-full bg-white/20 blur-[70px]" />
                    <div className="relative aspect-[1478/1154] drop-shadow-[0_30px_60px_rgba(0,0,0,0.85)]">
                      <div className="relative h-full w-full">
                        <Image
                          src="/images/hero-bottles.png"
                          alt="BRIELLE JUICI PRESS 100% cold-pressed fresh fruit juices and natural fruit beverages in Accra, Ghana"
                          fill
                          priority
                          fetchPriority="high"
                          sizes="(max-width: 1024px) 100vw, 620px"
                          className="object-contain"
                        />
                      </div>
                    </div>

                    <div
                      className="absolute -left-2 bottom-6 hidden items-center gap-2 rounded-2xl border border-white/10 bg-[#0b0b0b]/85 px-4 py-2.5 shadow-xl backdrop-blur-md sm:flex"
                    >
                      <ShieldCheck className="h-4 w-4 text-white" />
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-white">
                          Freshness
                        </p>
                        <p className="text-[10px] text-neutral-400">Guaranteed daily</p>
                      </div>
                    </div>

                    <div
                      className="absolute -right-1 top-8 hidden items-center gap-2 rounded-2xl border border-white/10 bg-[#0b0b0b]/85 px-4 py-2.5 shadow-xl backdrop-blur-md sm:flex"
                    >
                      <Star className="h-4 w-4 fill-white text-white" />
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-white">
                          4.9 / 5
                        </p>
                        <p className="text-[10px] text-neutral-400">2,400+ reviews</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </GsapHeroSequence>
        </div>
      </section>

      {/* Marquee trust strip */}
      <div className="border-y border-white/5 bg-[#0a0a0a] py-4">
        <Marquee
          duration={34}
          items={[
            'Cold-pressed daily in Accra',
            'No added sugar',
            'No added water',
            '100% real fruit',
            'Free delivery over GH₵ 150',
            'Bottled within 24 hours',
          ]}
          className="text-[11px] font-semibold uppercase tracking-[0.28em] text-neutral-400"
        />
      </div>

      {/* Featured Juices Row */}
      <section className="relative overflow-hidden border-t border-white/5 bg-[#0a0a0a] py-16">
        <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[700px] -translate-x-1/2 rounded-full bg-white/5 blur-[100px]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-10 flex flex-col justify-between md:flex-row md:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-white">
                {!isLoadingProducts && !productsError && products.length > 0 && products.every((p) => p.category.toLowerCase() === 'packages')
                  ? 'Christmas Festive Collection'
                  : 'Natural Craft'}
              </p>
              <BlurText
                text={
                  !isLoadingProducts && !productsError && products.length > 0 && products.every((p) => p.category.toLowerCase() === 'packages')
                    ? 'Christmas Festive Packages'
                    : 'Our Most Loved Creations'
                }
                as="h2"
                className="mt-1 text-3xl font-extrabold text-white"
              />
            </div>
            <Link
              href="/menu"
              className="group mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-white transition-colors hover:text-white md:mt-0"
            >
              <span>
                {!isLoadingProducts && !productsError && products.length > 0
                  ? products.every((p) => p.category.toLowerCase() === 'packages')
                    ? `View Festive Packages (${products.length})`
                    : `View Full Menu (${products.length})`
                  : 'View Full Menu'}
              </span>
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </Reveal>

          {isLoadingProducts && (
            <div aria-busy="true" className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <span className="sr-only">Loading featured products...</span>
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="skeleton-shimmer h-[340px] rounded-2xl border border-white/8 bg-[#121212] p-4"
                />
              ))}
            </div>
          )}

          {productsError && (
            <div role="alert" className="rounded-2xl border border-white/8 bg-[#121212] p-6 text-center text-sm text-neutral-400">
              {productsError}
            </div>
          )}

          {!isLoadingProducts && !productsError && (
          <GsapStagger
            data-tour="featured-juices"
            className={`grid grid-cols-1 gap-6 sm:grid-cols-2 ${
              products.slice(0, 4).length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
            }`}
          >
            {products.slice(0, 4).map((juice) => (
              <div key={juice.id} data-gsap-item className="h-full">
                <article className="h-full">
                <SpotlightCard className="group flex h-full flex-col justify-between rounded-2xl border border-white/8 bg-[#121212] p-4 transition-all duration-500 hover:border-white/40 hover:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.9)]">
                  <div className="flex h-full flex-col justify-between">
                    <div className="relative z-[4]">
                      {juice.isBestSeller && (
                        <span className="absolute left-0 top-0 z-10 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-black shadow-[0_0_16px_rgba(255,255,255,0.4)]">
                          {juice.category.toLowerCase() === 'packages' ? 'Festive Box' : 'Best Seller'}
                        </span>
                      )}

                      <Link
                        href={`/catalog/${juice.slug}`}
                        onClick={() =>
                          trackSelectItem('home_featured', 'Featured Cold-Pressed Blends', {
                            id: juice.id,
                            name: juice.name,
                            category: juice.category,
                            variant: juice.subtitle,
                            price: juice.price,
                            quantity: 1,
                          })
                        }
                        className="group/link block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                      >
                        <div className="relative mb-4 flex h-52 w-full items-center justify-center overflow-hidden rounded-xl bg-black/40">
                          {juice.image ? (
                            <Image
                              src={juice.image}
                              alt={`${juice.name}${juice.subtitle ? ` (${juice.subtitle})` : ''} — 100% cold-pressed fruit beverage by BRIELLE JUICI PRESS`}
                              fill
                              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                              className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-white/[0.03] text-neutral-600">
                              <Leaf className="h-9 w-9" />
                            </div>
                          )}
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                          <span className="pointer-events-none absolute bottom-2 right-2 translate-y-2 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-semibold text-white opacity-0 backdrop-blur-sm transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                            {juice.category.toLowerCase() === 'packages' ? 'View Box' : 'View Blend'}
                          </span>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                              {juice.category}
                            </span>
                            {juice.stock > 0 && juice.stock <= 5 && (
                              <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[9px] font-semibold text-neutral-300">
                                {juice.stock} left
                              </span>
                            )}
                          </div>
                          <h3 className="mt-0.5 text-lg font-bold text-white transition-colors duration-300 group-hover/link:text-neutral-200">
                            {juice.name}
                          </h3>
                          <p className="mb-3 mt-0.5 text-xs text-neutral-400">{juice.subtitle}</p>
                        </div>
                      </Link>
                    </div>

                    <div className="relative z-[4] flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3">
                      <span className="text-base font-extrabold text-white">
                        GH₵ {juice.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <AddToCartButton
                        productId={juice.id}
                        productName={juice.name}
                        stock={juice.stock}
                        label="+ Add to Cart"
                        size="sm"
                        onAdd={() => handleQuickAdd(juice)}
                      />
                    </div>
                  </div>
                </SpotlightCard>
                </article>
              </div>
            ))}
          </GsapStagger>
          )}
        </div>
      </section>

      {/* Brand Value Strip */}
      <section className="border-y border-white/5 bg-black py-12">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 text-center sm:px-6 md:grid-cols-4 lg:px-8">
          {[
            {
              value: 100,
              prefix: '',
              suffix: '%',
              title: 'Raw Cold-Pressed',
              copy: 'Hydraulic extraction preserves all enzymes',
            },
            {
              value: 0,
              prefix: '',
              suffix: '%',
              title: 'Added Sugar or Water',
              copy: 'Pure natural sweetness from Ghanaian farms',
            },
            {
              value: 24,
              prefix: '',
              suffix: 'H',
              title: 'Freshly Pressed',
              copy: 'Bottled daily in chilled small batches',
            },
            {
              value: 150,
              prefix: 'GH₵ ',
              title: 'Free Delivery',
              copy: 'Across Greater Accra & surrounding areas',
            },
          ].map((stat, index) => (
            <Reveal
              key={stat.title}
              delay={index * 80}
              className="h-full"
            >
              <SpotlightCard className="group h-full rounded-xl border border-white/8 bg-white/[0.02] p-4 transition-all duration-500 hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.04]">
                <p className="text-2xl font-black text-white">
                  <CountUp value={stat.value} prefix={stat.prefix} suffix={stat.suffix} />
                </p>
                <p className="mt-1 text-xs font-semibold text-white">{stat.title}</p>
                <p className="text-[11px] text-neutral-500">{stat.copy}</p>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="relative overflow-hidden py-20">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-1/2 h-[420px] w-[820px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(101,163,13,0.25),transparent_70%)] blur-2xl" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        </div>
        <Reveal className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-300">
            <Sparkles className="h-3.5 w-3.5 text-white" />
            Pressed for you, today
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Your daily dose of{' '}
            <ShinyText>pure goodness</ShinyText>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-neutral-400 sm:text-base">
            Christmas festive packages and pure cold-pressed blends. Zero shortcuts. Delivered
            chilled to your door across Greater Accra.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <NavigationCtaLink href="/menu" variant="primary" size="lg" magnetic>
              Start Your Order
            </NavigationCtaLink>
            <NavigationCtaLink href="/reviews" variant="outline" size="lg" showArrow={false}>
              <span className="inline-flex items-center gap-2">
                <Heart className="h-4 w-4 text-white" aria-hidden="true" />
                <span>Read Reviews</span>
              </span>
            </NavigationCtaLink>
          </div>
        </Reveal>
      </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 bg-[#050508] py-12 pb-[calc(6.75rem+env(safe-area-inset-bottom))] text-sm text-neutral-400 md:pb-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 text-center sm:px-6 md:flex-row md:text-left lg:px-8">
          <div className="flex items-center gap-3">
            <span className="text-base font-bold tracking-widest text-white">BRIELLE</span>
            <span className="text-xs font-bold tracking-wider text-white">— JUICI PRESS</span>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs text-neutral-400">
            <Link href="/" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
              Home
            </Link>
            <Link href="/menu" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
              Menu
            </Link>
            <Link href="/order" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
              Bulk Orders
            </Link>
            <Link href="/reviews" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
              Reviews
            </Link>
            <Link href="/about" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
              About Us
            </Link>
            <Link href="/journal" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
              Journal
            </Link>
            <Link href="/contact" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
              Contact
            </Link>
            {resolveGaMeasurementId() && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_BANNER_EVENT))}
                className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white"
              >
                Analytics Preferences
              </button>
            )}
          </nav>
          <p className="text-xs text-neutral-400">
            &copy; 2026 BRIELLE JUICI PRESS. Accra, Ghana. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
