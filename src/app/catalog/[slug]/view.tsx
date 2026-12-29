'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Navbar } from '@/components/marketing/Navbar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Reveal } from '@/components/motion/Reveal';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { GsapGalleryStage } from '@/components/motion/GsapStagger';
import { Bottle3DStageLoader } from '@/components/motion/Bottle3DStageLoader';
import { FloatingBotanicals } from '@/components/motion/FloatingBotanicals';
import { ImageReveal } from '@/components/motion/ImageReveal';
import { useMotionEngine } from '@/components/motion/MotionEngineContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Star, Shield, Droplet, Leaf, ChevronLeft, ZoomIn, ZoomOut, ArrowRight, Box } from 'lucide-react';
import type { CatalogProduct, CatalogProductVariantRecord } from '@/lib/commerce/types';
import type { EditorialArticleRecord } from '@/lib/seo/content-strategy';
import { formatCurrency } from '@/lib/utils';
import { Product } from '@/types';
import { useCartStore } from '@/hooks/store';
import { AddToCartButton } from '@/components/motion/CtaButtons';
import { trackSelectItem, trackViewItem } from '@/lib/analytics/ga4';

interface ProductReviewItem {
  id: string;
  customerName: string;
  rating: number;
  title: string | null;
  content: string;
  verified: boolean;
  createdAt: string;
}

const EMPTY_SOURCE: CatalogProduct = {
  id: '',
  name: '',
  slug: '',
  subtitle: '',
  description: '',
  category: '',
  price: 0,
  stock: 0,
  status: 'Out of Stock',
  isBestSeller: false,
  isActive: false,
  ingredients: [],
  nutrition: { calories: 0, carbs: 0, protein: 0, fat: 0 },
  image: '',
  rating: 0,
  reviews: 0,
};

interface ProductDetailViewProps {
  initialProduct?: CatalogProduct | null;
  initialVariants?: CatalogProductVariantRecord[];
  initialRelatedProducts?: CatalogProduct[];
  initialReviews?: ProductReviewItem[];
  initialAverageRating?: number | null;
  initialRelatedGuides?: EditorialArticleRecord[];
}

export default function ProductDetailView({
  initialProduct,
  initialVariants,
  initialRelatedProducts,
  initialReviews,
  initialAverageRating,
  initialRelatedGuides = [],
}: ProductDetailViewProps) {
  const params = useParams<{ slug: string }>();
  const slug = params.slug as string;
  const { addItem } = useCartStore();

  const hasInitialProduct = Boolean(initialProduct && initialProduct.slug === slug);
  const [source, setSource] = React.useState<CatalogProduct | null>(hasInitialProduct ? initialProduct! : null);
  const [pending, setPending] = React.useState(!hasInitialProduct);
  const [loadedSlug, setLoadedSlug] = React.useState<string | null>(hasInitialProduct ? slug : null);
  const [notFound, setNotFound] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [relatedProducts, setRelatedProducts] = React.useState<CatalogProduct[]>(initialRelatedProducts ?? []);
  const [liveReviews, setLiveReviews] = React.useState<ProductReviewItem[]>(initialReviews ?? []);
  const [reviewsLoading, setReviewsLoading] = React.useState(initialReviews === undefined);
  const [liveAverageRating, setLiveAverageRating] = React.useState<number | null>(
    initialAverageRating ?? null
  );
  const [zoomed, setZoomed] = React.useState(false);
  const [bottle3dOpen, setBottle3dOpen] = React.useState(false);
  const { canPlayBottle3D } = useMotionEngine();
  const isLoading = pending || loadedSlug !== slug;
  const hasInitialProductRef = React.useRef(hasInitialProduct);
  const trackedProductIdRef = React.useRef<string>('');

  React.useEffect(() => {
    if (isLoading || !source || !source.isActive) return;
    if (trackedProductIdRef.current === source.id) return;
    trackedProductIdRef.current = source.id;
    trackViewItem({
      id: source.id,
      name: source.name,
      category: source.category,
      variant: source.subtitle,
      price: source.price,
      quantity: 1,
    });
  }, [isLoading, source]);

  const requestProduct = React.useCallback(async (productSlug: string) => {
    const response = await fetch(`/api/products?slug=${encodeURIComponent(productSlug)}`, {
      cache: 'no-store',
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Unable to load product');
    const data = (await response.json()) as { product?: CatalogProduct };
    return data.product ?? null;
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    requestProduct(slug)
      .then((result) => {
        if (cancelled) return;
        setSource(result);
        setNotFound(result === null);
        setLoadError(null);
      })
      .catch(() => {
        if (cancelled) return;
        if (!hasInitialProductRef.current) {
          setLoadError('We could not load this product right now. Please try again.');
        }
      })
      .finally(() => {
        if (cancelled) return;
        setLoadedSlug(slug);
        setPending(false);
      });
    return () => {
      cancelled = true;
    };
  }, [requestProduct, slug, reloadKey]);

  React.useEffect(() => {
    const controller = new AbortController();
    fetch('/api/products', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: { products?: CatalogProduct[] }) => {
        if (controller.signal.aborted || !Array.isArray(data.products)) return;
        setRelatedProducts(
          data.products.filter((item) => item.isActive && item.slug !== slug).slice(0, 4)
        );
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [slug]);

  React.useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/reviews?slug=${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || controller.signal.aborted) return;
        setLiveReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setLiveAverageRating(typeof data.averageRating === 'number' ? data.averageRating : null);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setReviewsLoading(false);
      });
    return () => controller.abort();
  }, [slug]);

  const handleRetry = () => {
    setPending(true);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  };

  const product = React.useMemo<Product>(() => {
    const item = source ?? EMPTY_SOURCE;
    return {
      id: item.id,
      name: item.name,
      slug: item.slug,
      description: item.description,
      shortDescription: item.subtitle,
      price: item.price,
      images: [
        {
          id: `${item.id}-image`,
          productId: item.id,
          url: item.image,
          alt: item.name,
          order: 0,
          isPrimary: true,
        },
      ],
      categoryId: item.category,
      ingredients: item.ingredients,
      nutritionInfo: {
        servingSize: item.category.toLowerCase() === 'packages' ? item.subtitle || '350ml Bottles' : '250ml',
        calories: item.nutrition.calories,
        totalFat: item.nutrition.fat,
        saturatedFat: 0,
        transFat: 0,
        cholesterol: 0,
        sodium: 10,
        totalCarbohydrate: item.nutrition.carbs,
        dietaryFiber: 1,
        totalSugars: item.nutrition.carbs,
        addedSugars: 0,
        protein: item.nutrition.protein,
        vitaminD: 0,
        calcium: 20,
        iron: 0,
        potassium: 200,
      },
      tags: [item.category, item.status, item.isBestSeller ? 'Best Seller' : 'Cold-Pressed'],
      isActive: item.isActive,
      isFeatured: item.isBestSeller,
      trackInventory: true,
      stockQuantity: item.stock,
      lowStockThreshold: 10,
      rating: item.rating,
      reviewCount: item.reviews,
      createdAt: '',
      updatedAt: '',
    };
  }, [source]);

  const primaryImage = product.images[0];
  const hasPrimaryImage = Boolean(primaryImage?.url && primaryImage.url.trim().length > 0);

  const handleAddToCart = () => {
    addItem(product, 1);
    return true;
  };

  const nutritionRows = [
    { label: 'Serving Size', value: product.nutritionInfo.servingSize },
    { label: 'Calories', value: `${product.nutritionInfo.calories} kcal` },
    { label: 'Total Fat', value: `${product.nutritionInfo.totalFat}g` },
    { label: 'Saturated Fat', value: `${product.nutritionInfo.saturatedFat}g` },
    { label: 'Sodium', value: `${product.nutritionInfo.sodium}mg` },
    { label: 'Total Carbs', value: `${product.nutritionInfo.totalCarbohydrate}g` },
    { label: 'Dietary Fiber', value: `${product.nutritionInfo.dietaryFiber}g` },
    { label: 'Total Sugars', value: `${product.nutritionInfo.totalSugars}g` },
    { label: 'Protein', value: `${product.nutritionInfo.protein}g` },
    { label: 'Calcium', value: `${product.nutritionInfo.calcium}mg` },
    { label: 'Potassium', value: `${product.nutritionInfo.potassium}mg` },
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
        <Navbar />
        <main className="mx-auto max-w-7xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-8 sm:px-6 lg:px-8 md:pb-20">
          <Link
            href="/menu"
            className="cta-nav group mb-6 inline-flex min-h-[44px] items-center gap-1 pr-2 text-sm font-medium text-neutral-400 transition-colors hover:text-white"
          >
            <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            Back to Menu
          </Link>
          <div aria-busy="true" className="grid gap-10 lg:grid-cols-2">
            <span className="sr-only">Loading product...</span>
            <div className="space-y-4">
              <div className="skeleton-shimmer aspect-square rounded-3xl border border-white/10" />
              <div className="grid grid-cols-2 gap-3">
                <div className="skeleton-shimmer h-16 rounded-2xl border border-white/10" />
                <div className="skeleton-shimmer h-16 rounded-2xl border border-white/10" />
              </div>
            </div>
            <div className="space-y-5">
              <div className="skeleton-shimmer h-6 w-36 rounded-full" />
              <div className="skeleton-shimmer h-10 w-3/4 rounded-xl" />
              <div className="skeleton-shimmer h-20 w-full rounded-2xl" />
              <div className="skeleton-shimmer h-40 w-full rounded-2xl" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
        <Navbar />
        <main className="mx-auto max-w-7xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-8 sm:px-6 lg:px-8 md:pb-20">
          <Link
            href="/menu"
            className="cta-nav group mb-6 inline-flex min-h-[44px] items-center gap-1 pr-2 text-sm font-medium text-neutral-400 transition-colors hover:text-white"
          >
            <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            Back to Menu
          </Link>
          <div className="animate-scale-in rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-16 text-center">
            <p className="font-semibold text-white">Product not found</p>
            <p className="mt-1 text-xs text-neutral-500">
              This item is no longer available.
            </p>
            <Link
              href="/menu"
              className="mt-4 inline-block rounded-full bg-white px-5 py-2 text-xs font-bold text-black transition hover:bg-neutral-300 active:scale-95"
            >
              Browse the menu
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
        <Navbar />
        <main className="mx-auto max-w-7xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-8 sm:px-6 lg:px-8 md:pb-20">
          <Link
            href="/menu"
            className="cta-nav group mb-6 inline-flex min-h-[44px] items-center gap-1 pr-2 text-sm font-medium text-neutral-400 transition-colors hover:text-white"
          >
            <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            Back to Menu
          </Link>
          <div
            role="alert"
            className="animate-scale-in rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-16 text-center"
          >
            <p className="font-semibold text-white">Unable to load product</p>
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
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-8 sm:px-6 lg:px-8 md:pb-20">
        <Link
          href="/menu"
          className="cta-nav group mb-6 inline-flex min-h-[44px] items-center gap-1 pr-2 text-sm font-medium text-neutral-400 transition-colors hover:text-white"
        >
          <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
          Back to Menu
        </Link>

        <div className="grid gap-10 lg:grid-cols-2">
          <Reveal variant="left" className="space-y-4">
            <GsapGalleryStage
              transitionKey="studio"
              className="group relative aspect-square overflow-hidden rounded-3xl border border-white/10 bg-[#0b0b0b]"
            >
              <FloatingBotanicals variant="showcase" />
              {hasPrimaryImage && primaryImage ? (
                <ImageReveal variant="soft-zoom" className="h-full w-full">
                  <Image
                    src={primaryImage.url}
                    alt={`${product.name}${product.shortDescription ? ` (${product.shortDescription})` : ''} — 100% cold-pressed ${product.categoryId.toLowerCase() === 'packages' ? 'festive juice package' : 'fruit juice'} by BRIELLE JUICI PRESS`}
                    fill
                    className={`object-cover transition-transform duration-700 ease-out ${
                      zoomed ? 'scale-125 cursor-zoom-out' : 'group-hover:scale-105 cursor-zoom-in'
                    }`}
                    onClick={() => setZoomed((z) => !z)}
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                  />
                </ImageReveal>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-white/[0.03] text-neutral-600">
                  <Leaf className="h-12 w-12" />
                  <span className="text-xs font-semibold uppercase tracking-widest">
                    Cold-Pressed
                  </span>
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
              <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2">
                {canPlayBottle3D && (
                  <button
                    type="button"
                    onClick={() => setBottle3dOpen(true)}
                    aria-label="Inspect product bottle in 3D"
                    className="cta-base cta-touch rounded-full border border-[#84cc16]/35 bg-[#08130a]/85 px-3 py-1.5 text-[11px] font-semibold text-[#d9f99d] backdrop-blur-md hover:border-[#84cc16]/70"
                  >
                    <Box className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>3D View</span>
                  </button>
                )}
                {hasPrimaryImage && (
                  <button
                    type="button"
                    onClick={() => setZoomed((z) => !z)}
                    aria-label={zoomed ? 'Reset product image zoom' : 'Zoom product image'}
                    className="cta-base cta-touch rounded-full border border-white/20 bg-black/75 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md hover:border-white/40 hover:bg-black"
                  >
                    {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                    <span>{zoomed ? 'Reset' : 'Zoom'}</span>
                  </button>
                )}
              </div>

              {product.isFeatured && (
                <Badge
                  variant="success"
                  className="absolute left-4 top-4 z-10 animate-badge-pop shadow-[0_0_16px_rgba(255,255,255,0.35)]"
                >
                  Featured
                </Badge>
              )}
            </GsapGalleryStage>
          </Reveal>

          <Reveal variant="right" delay={120} className="space-y-6">
            <div>
              <div className="mb-3 flex flex-wrap gap-2">
                {product.tags.map((tag) => (
                  <Badge key={tag} variant="lime" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
              <h1 className="mb-2 text-3xl font-bold tracking-tight text-white md:text-4xl">
                {product.name}
              </h1>
              {(liveReviews.length > 0 || product.reviewCount > 0) && (
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <Star className="h-5 w-5 fill-white text-white" aria-hidden="true" />
                    <span className="font-medium text-white">
                      {(liveAverageRating ?? product.rating).toFixed(1)}
                    </span>
                    <span className="text-neutral-500">
                      ({liveReviews.length || product.reviewCount} reviews)
                    </span>
                  </div>
                </div>
              )}
              <p className="mb-6 text-lg text-neutral-400">
                {product.shortDescription || product.description}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-white/8 bg-[#0b0b0b] p-4 sm:grid-cols-3">
              {[
                { icon: Shield, title: 'No Added Sugar', copy: 'Only natural sweetness' },
                { icon: Droplet, title: 'No Added Water', copy: 'Never diluted' },
                { icon: Leaf, title: 'Cold-Pressed', copy: 'Maximum nutrients' },
              ].map((item) => (
                <div key={item.title} className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">{item.title}</p>
                    <p className="text-xs text-neutral-500">{item.copy}</p>
                  </div>
                </div>
              ))}
            </div>

            <div
              data-tour="product-purchase-card"
              className="rounded-2xl border border-white/8 bg-[#0b0b0b] p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm text-neutral-400">
                      {product.categoryId.toLowerCase() === 'packages'
                        ? 'Price per package'
                        : 'Price per bottle'}
                    </p>
                    <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {product.stockQuantity <= 0
                        ? 'Out of Stock'
                        : product.stockQuantity <= 10
                        ? `${product.stockQuantity} left`
                        : 'In Stock'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-3xl font-bold text-white">{formatCurrency(product.price)}</p>
                  <p className="mt-1 text-xs text-neutral-400">
                    {initialVariants && initialVariants.length > 0
                      ? `Size & Pack: ${initialVariants.map((v) => v.label || `${v.sizeMl}ml`).join(' · ')} · Currency: GHS`
                      : `${product.shortDescription || product.nutritionInfo.servingSize} · Currency: GHS`}
                  </p>
                </div>
              </div>

              <AddToCartButton
                productId={product.id}
                productName={product.name}
                quantity={1}
                stock={product.stockQuantity}
                showCartIcon
                size="xl"
                onAdd={handleAddToCart}
                className="mt-5 w-full"
              />

              {product.stockQuantity > 0 && product.stockQuantity <= 10 && (
                <p className="mt-3 animate-pulse text-center text-sm text-white">
                  Only {product.stockQuantity} left in stock!
                </p>
              )}
            </div>

            <Tabs data-tour="product-details-tabs" defaultValue="description" className="w-full">
              <TabsList className="flex w-full justify-start sm:grid sm:grid-cols-4">
                <TabsTrigger value="description" className="shrink-0 sm:shrink">Description</TabsTrigger>
                <TabsTrigger value="ingredients" className="shrink-0 sm:shrink">Ingredients</TabsTrigger>
                <TabsTrigger value="nutrition" className="shrink-0 sm:shrink">Nutrition</TabsTrigger>
                <TabsTrigger value="reviews" className="shrink-0 sm:shrink">Reviews</TabsTrigger>
              </TabsList>

              <TabsContent value="description" className="animate-rise space-y-4 pt-4">
                <p className="leading-relaxed text-neutral-400">{product.description}</p>
                {((initialVariants && initialVariants.length > 0) || product.shortDescription) && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                    <h2 className="mb-2 font-medium text-white">Available Sizes &amp; Pack Options</h2>
                    <div className="flex flex-wrap gap-2">
                      {initialVariants && initialVariants.length > 0 ? (
                        initialVariants.map((variant) => (
                          <Badge key={variant.id} variant="outline" className="text-xs">
                            {variant.label || `${variant.sizeMl}ml`} — {formatCurrency(variant.price, variant.currency || 'GHS')}
                          </Badge>
                        ))
                      ) : (
                        <Badge variant="outline" className="text-xs">
                          {product.shortDescription} — {formatCurrency(product.price, 'GHS')}
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
                <div className="rounded-xl border border-white/20 bg-white/5 p-4">
                  <h2 className="mb-2 font-medium text-white">Why Cold-Pressed?</h2>
                  <p className="text-sm leading-relaxed text-neutral-400">
                    Our hydraulic press technology extracts maximum nutrients and enzymes without
                    heat, preserving the natural flavor of every fruit with no added sugar or water.
                  </p>
                </div>
              </TabsContent>

              <TabsContent value="ingredients" className="animate-rise space-y-4 pt-4">
                <div className="flex flex-wrap gap-2">
                  {product.ingredients.map((ingredient) => (
                    <Badge key={ingredient} variant="outline" className="text-sm">
                      {ingredient}
                    </Badge>
                  ))}
                </div>
                <p className="text-sm leading-relaxed text-neutral-500">
                  100% cold-pressed fruit beverages crafted with no added sugar, no added water, and
                  no artificial preservatives, colors, or flavors.
                </p>
              </TabsContent>

              <TabsContent value="nutrition" className="animate-rise pt-4">
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                  {nutritionRows.map((row) => (
                    <div key={row.label} className="rounded-xl border border-white/8 bg-white/[0.03] p-3">
                      <p className="text-[11px] uppercase tracking-wide text-neutral-500">{row.label}</p>
                      <p className="font-medium text-white">{row.value}</p>
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="reviews" className="animate-rise space-y-4 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-white">
                    Customer Reviews ({liveReviews.length})
                  </h3>
                  {liveAverageRating !== null && (
                    <Badge variant="lime">{liveAverageRating.toFixed(1)} Average</Badge>
                  )}
                </div>
                {reviewsLoading ? (
                  <p className="text-xs text-neutral-400">Loading verified reviews...</p>
                ) : liveReviews.length === 0 ? (
                  <div className="rounded-xl border border-white/8 bg-[#0b0b0b] p-5 text-sm text-neutral-400">
                    No verified customer reviews yet for {product.name}.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {liveReviews.map((review) => (
                      <div key={review.id} className="rounded-xl border border-white/8 bg-[#0b0b0b] p-4">
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 font-medium text-white">
                            {review.customerName.charAt(0)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-white">{review.customerName}</p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-neutral-500">
                              <span className="flex items-center gap-1">
                                {[...Array(5)].map((_, index) => (
                                  <Star
                                    key={index}
                                    className={`h-4 w-4 ${
                                      index < review.rating
                                        ? 'fill-white text-white'
                                        : 'text-neutral-600'
                                    }`}
                                    aria-hidden="true"
                                  />
                                ))}
                              </span>
                              <span>{new Date(review.createdAt).toLocaleDateString()}</span>
                              {review.verified && (
                                <Badge variant="success" className="text-xs">
                                  Verified
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                        {review.title && (
                          <p className="mt-3 text-sm font-medium text-white">{review.title}</p>
                        )}
                        <p className="mt-2 text-sm leading-relaxed text-neutral-400">{review.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>

            <Separator className="bg-white/8" />
          </Reveal>
        </div>

        {relatedProducts.length > 0 && (
          <Reveal delay={140} className="mt-14 space-y-6 border-t border-white/8 pt-10">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                  Continue Exploring
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-white">
                  {product.categoryId.toLowerCase() === 'packages'
                    ? 'More Christmas Festive Packages'
                    : 'More Cold-Pressed Blends'}
                </h2>
              </div>
              <Link
                href="/menu"
                className="cta-nav inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-xs font-semibold text-white transition-colors hover:text-neutral-300"
              >
                <span>Full Menu</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.map((related, relIdx) => (
                <Link
                  key={related.id}
                  href={`/catalog/${related.slug}`}
                  onClick={() =>
                    trackSelectItem('related_products', 'Related Products', {
                      id: related.id,
                      name: related.name,
                      category: related.category,
                      variant: related.subtitle,
                      price: related.price,
                      quantity: 1,
                      index: relIdx,
                    })
                  }
                  className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  <SpotlightCard className="flex h-full flex-col justify-between rounded-2xl border border-white/8 bg-[#0d0d0d] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-white/30">
                    <div className="space-y-3">
                      <div className="relative h-40 w-full overflow-hidden rounded-xl bg-black/40">
                        {related.image ? (
                          <Image
                            src={related.image}
                            alt={`${related.name}${related.subtitle ? ` (${related.subtitle})` : ''} — BRIELLE JUICI PRESS`}
                            fill
                            sizes="(max-width: 768px) 100vw, 25vw"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-white/[0.03] text-neutral-600">
                            <Leaf className="h-7 w-7" />
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                          {related.category}
                        </p>
                        <h3 className="mt-0.5 truncate text-sm font-bold text-white">
                          {related.name}
                        </h3>
                        <p className="truncate text-xs text-neutral-500">{related.subtitle}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2.5 text-xs">
                      <span className="font-extrabold text-white">
                        GH₵ {related.price.toFixed(2)}
                      </span>
                      <span className="font-semibold text-neutral-400 group-hover:text-white">
                        View &rarr;
                      </span>
                    </div>
                  </SpotlightCard>
                </Link>
              ))}
            </div>
          </Reveal>
        )}

        {initialRelatedGuides.length > 0 && (
          <section
            aria-labelledby="product-guides-heading"
            className="mt-12 border-t border-white/10 pt-10"
          >
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-lime-400">
                  Product &amp; Storage Guides
                </p>
                <h2 id="product-guides-heading" className="text-xl font-extrabold text-white">
                  Related Reading from BRIELLE Journal
                </h2>
              </div>
              <Link
                href="/journal"
                className="text-xs font-semibold text-white hover:text-lime-400 transition-colors"
              >
                All Guides &rarr;
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {initialRelatedGuides.map((guide) => (
                <Link
                  key={guide.id}
                  href={`/journal/${guide.slug}`}
                  className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5 hover:border-white/30 transition-colors"
                >
                  <h3 className="text-sm font-bold text-white">{guide.title}</h3>
                  <p className="mt-2 line-clamp-2 text-xs text-neutral-400">
                    {guide.excerpt || guide.metaDescription}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-lime-400">
                    <span>Read Guide</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <Dialog open={bottle3dOpen} onOpenChange={setBottle3dOpen}>
        <DialogContent className="border-white/15 bg-[#0a0d0b] text-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg font-bold text-white">
              3D Bottle Presentation
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Drag to inspect the {product.name} chilled bottle silhouette in 360°.
            </DialogDescription>
          </DialogHeader>
          {bottle3dOpen && (
            <Bottle3DStageLoader
              productName={product.name}
              subtitle={product.shortDescription}
              category={product.categoryId}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
