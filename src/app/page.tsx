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
  CheckCircle2,
  Star,
} from 'lucide-react';
import type { CatalogProduct } from '@/lib/commerce/types';
import { useCartStore } from '@/hooks/store';
import { Reveal } from '@/components/motion/Reveal';
import { CountUp } from '@/components/motion/CountUp';
import { Marquee } from '@/components/motion/Marquee';
import { Magnetic } from '@/components/motion/Magnetic';

export default function HomePage() {
  const addItem = useCartStore((s) => s.addItem);
  const [addedId, setAddedId] = React.useState<string | null>(null);
  const [products, setProducts] = React.useState<CatalogProduct[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = React.useState(true);
  const [productsError, setProductsError] = React.useState<string | null>(null);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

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
        setProductsError('Featured products are unavailable right now.');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProducts(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleQuickAdd = (product: CatalogProduct) => {
    if (product.stock <= 0) return;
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
        servingSize: '250ml',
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
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1500);
  };

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      {/* Hero Section */}
      <section className="bg-noise relative overflow-hidden pb-16 pt-6 lg:pb-24 lg:pt-12">
        {/* Aurora ambience */}
        <div
          className="aurora-blob -right-24 top-[-180px] h-[520px] w-[520px] bg-[radial-gradient(circle,rgba(101,163,13,0.55),transparent_65%)]"
          style={{ animationDelay: '-4s' }}
        />
        <div
          className="aurora-blob -left-32 bottom-[-220px] h-[480px] w-[480px] bg-[radial-gradient(circle,rgba(255, 255, 255,0.32),transparent_65%)]"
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
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-6">
            {/* Left Content Column */}
            <div className="z-10 space-y-6 lg:col-span-6 lg:space-y-8">
              <Reveal delay={40}>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3.5 py-1.5">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-white sm:text-xs">
                    Pure. Fresh. Powerful.
                  </span>
                </div>
              </Reveal>

              <Reveal delay={110}>
                <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
                  100% Cold-Pressed
                  <span className="text-shiny mt-1 block">
                    Fresh Juices
                  </span>
                </h1>
              </Reveal>

              <Reveal delay={190}>
                <p className="max-w-xl text-base font-normal leading-relaxed text-neutral-300 sm:text-lg">
                  Real fruits. No added sugar. No added water. Just pure goodness in every bottle.
                </p>
              </Reveal>

              <Reveal delay={270}>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Magnetic strength={7}>
                    <Link
                      href="/menu"
                      className="shine group inline-flex items-center justify-center gap-2 rounded-full bg-white px-8 py-4 text-sm font-bold tracking-wide text-black shadow-[0_0_25px_rgba(255, 255, 255,0.35)] transition-all duration-300 hover:bg-neutral-300 hover:shadow-[0_10px_40px_-6px_rgba(255, 255, 255,0.7)] active:scale-95"
                    >
                      <span>Order Now</span>
                      <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                    </Link>
                  </Magnetic>

                  <Link
                    href="/menu"
                    className="group inline-flex items-center justify-center rounded-full border border-white/20 bg-transparent px-8 py-4 text-sm font-medium tracking-wide text-white transition-all duration-300 hover:border-white/40 hover:bg-white/5 active:scale-95"
                  >
                    Explore Our Juices
                    <ArrowRight className="ml-2 h-4 w-4 opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100" />
                  </Link>
                </div>
              </Reveal>

              <Reveal delay={350}>
                <div className="grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-8">
                  {[
                    { icon: Leaf, title: '100%', subtitle: 'Cold-Pressed' },
                    { icon: Ban, title: 'No Added', subtitle: 'Sugar' },
                    { icon: Droplets, title: 'No Added', subtitle: 'Water' },
                  ].map(({ icon: Icon, title, subtitle }, index) => (
                    <div
                      key={subtitle}
                      className="group flex items-center gap-3"
                      style={{ animationDelay: `${index * 90}ms` }}
                    >
                      <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full border border-white/30 bg-neutral-700/60 text-white transition-all duration-500 group-hover:-translate-y-0.5 group-hover:border-white/60 group-hover:bg-white/15 group-hover:shadow-[0_0_18px_rgba(255, 255, 255,0.35)]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold leading-tight text-white">{title}</p>
                        <p className="text-[11px] leading-tight text-neutral-400">{subtitle}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </Reveal>
            </div>

            {/* Right Bottles Column */}
            <div className="relative flex items-center justify-center lg:col-span-6">
              <Reveal variant="scale" delay={220} className="w-full">
                <div className="relative mx-auto w-full max-w-[620px]">
                  <div className="pointer-events-none absolute inset-8 rounded-full bg-white/20 blur-[70px]" />
                  <div className="relative aspect-[592/364] drop-shadow-[0_30px_60px_rgba(0,0,0,0.85)]">
                    <div className="relative h-full w-full">
                      <Image
                        src="/images/hero-bottles.png"
                        alt="BRIELLE 100% Cold-Pressed Juices - Watermelon Bliss, Pineapple Glow, Green Detox, Tropical Sunset"
                        fill
                        priority
                        sizes="(max-width: 1024px) 100vw, 620px"
                        className="object-contain"
                      />
                    </div>
                  </div>

                  <div className="absolute -left-2 bottom-6 hidden items-center gap-2 rounded-2xl border border-white/10 bg-[#0b0b0b]/85 px-4 py-2.5 shadow-xl backdrop-blur-md sm:flex">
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
              </Reveal>
            </div>
          </div>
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
                Natural Craft
              </p>
              <h2 className="mt-1 text-3xl font-extrabold text-white">
                Our Most Loved Creations
              </h2>
            </div>
            <Link
              href="/menu"
              className="group mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-white transition-colors hover:text-white md:mt-0"
            >
              <span>View Full Menu (8 Juices)</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </Reveal>

          {(!mounted || isLoadingProducts) && (
            <div className="rounded-2xl border border-white/8 bg-[#121212] p-6 text-center text-sm text-neutral-400">
              Loading featured products...
            </div>
          )}

          {productsError && (
            <div role="alert" className="rounded-2xl border border-white/8 bg-[#121212] p-6 text-center text-sm text-neutral-400">
              {productsError}
            </div>
          )}

          {mounted && !isLoadingProducts && !productsError && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.slice(0, 4).map((juice, index) => (
              <Reveal key={juice.id} delay={index * 90} className="h-full">
                <div className="group relative flex h-full flex-col justify-between rounded-2xl border border-white/8 bg-[#121212] p-4 transition-all duration-500 hover:border-white/40 hover:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.9)]">
                  <div className="relative z-[4]">
                    {juice.isBestSeller && (
                      <span className="absolute left-0 top-0 z-10 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-black shadow-[0_0_16px_rgba(255, 255, 255,0.4)]">
                        Best Seller
                      </span>
                    )}

                    <div className="relative mb-4 flex h-52 w-full items-center justify-center overflow-hidden rounded-xl bg-black/40">
                      <Image
                        src={juice.image}
                        alt={juice.name}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                    </div>

                    <div>
                      <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                        {juice.category}
                      </span>
                      <h3 className="text-lg font-bold text-white transition-colors duration-300 group-hover:text-white">
                        {juice.name}
                      </h3>
                      <p className="mb-3 mt-0.5 text-xs text-neutral-400">{juice.subtitle}</p>
                    </div>
                  </div>

                  <div className="relative z-[4] flex items-center justify-between border-t border-white/5 pt-3">
                    <span className="text-base font-extrabold text-white">
                      GH₵ {juice.price.toFixed(2)}
                    </span>
                    <button
                      onClick={() => handleQuickAdd(juice)}
                      disabled={juice.stock <= 0}
                      className="relative flex items-center gap-1 overflow-hidden rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-black transition-all duration-300 hover:bg-neutral-300 hover:shadow-[0_0_18px_rgba(255, 255, 255,0.45)] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {juice.stock <= 0 ? (
                        <span>Out of Stock</span>
                      ) : addedId === juice.id ? (
                        <span className="animate-hit-pop flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Added</span>
                        </span>
                      ) : (
                        <span>+ Add to Cart</span>
                      )}
                    </button>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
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
              className="group rounded-xl border border-transparent bg-white/[0.02] p-4 transition-all duration-500 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.04]"
            >
              <p className="text-2xl font-black text-white">
                <CountUp value={stat.value} prefix={stat.prefix} suffix={stat.suffix} />
              </p>
              <p className="mt-1 text-xs font-semibold text-white">{stat.title}</p>
              <p className="text-[11px] text-neutral-500">{stat.copy}</p>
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
            <span className="text-shiny">pure goodness</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-neutral-400 sm:text-base">
            Eight signature blends. Zero shortcuts. Delivered chilled to your door across Greater
            Accra.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Magnetic strength={7}>
              <Link
                href="/menu"
                className="shine inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-sm font-bold text-black shadow-[0_0_25px_rgba(255, 255, 255,0.35)] transition-all duration-300 hover:bg-neutral-300 hover:shadow-[0_10px_40px_-6px_rgba(255, 255, 255,0.7)] active:scale-95"
              >
                Start Your Order
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Magnetic>
            <Link
              href="/reviews"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-7 py-4 text-sm font-medium text-white transition-all duration-300 hover:border-white/30 hover:bg-white/5 active:scale-95"
            >
              <Heart className="h-4 w-4 text-white" />
              Read Reviews
            </Link>
          </div>
        </Reveal>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 bg-[#050508] py-12 text-sm text-neutral-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:px-6 md:flex-row lg:px-8">
          <div className="flex items-center gap-3">
            <span className="text-base font-bold tracking-widest text-white">BRIELLE</span>
            <span className="text-xs font-bold tracking-wider text-white">— JUICI PRESS</span>
          </div>
          <div className="flex flex-wrap gap-6 text-xs text-neutral-400">
            <Link href="/" className="transition-colors hover:text-white">
              Home
            </Link>
            <Link href="/menu" className="transition-colors hover:text-white">
              Menu
            </Link>
            <Link href="/about" className="transition-colors hover:text-white">
              About Us
            </Link>
            <Link href="/contact" className="transition-colors hover:text-white">
              Contact
            </Link>
          </div>
          <p className="text-xs text-neutral-500">
            &copy; 2025 BRIELLE JUICI PRESS. Accra, Ghana. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
