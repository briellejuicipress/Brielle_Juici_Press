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
import { Star, Plus, Minus, Shield, Droplet, Leaf, ChevronLeft, Check } from 'lucide-react';
import type { CatalogProduct } from '@/lib/commerce/types';
import { formatCurrency } from '@/lib/utils';
import { Product } from '@/types';
import { useCartStore } from '@/hooks/store';

const reviews = [
  {
    id: '1',
    user: 'Kwame A.',
    rating: 5,
    comment: 'Absolutely delicious! The mint and lime give it the perfect refreshing kick.',
    date: '2024-01-10',
    verified: true,
  },
  {
    id: '2',
    user: 'Ama M.',
    rating: 5,
    comment: "Best juice I've ever had. Fresh, natural, no artificial taste.",
    date: '2024-01-08',
    verified: true,
  },
  {
    id: '3',
    user: 'Kofi O.',
    rating: 4,
    comment: 'Great taste but a bit pricey for everyday drinking.',
    date: '2024-01-05',
    verified: true,
  },
];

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

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug as string;
  const { addItem } = useCartStore();

  const [source, setSource] = React.useState<CatalogProduct | null>(null);
  const [pending, setPending] = React.useState(true);
  const [loadedSlug, setLoadedSlug] = React.useState<string | null>(null);
  const [notFound, setNotFound] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const isLoading = pending || loadedSlug !== slug;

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
        setLoadError('We could not load this product right now. Please try again.');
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
        servingSize: '250ml',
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

  const [quantity, setQuantity] = React.useState(1);
  const [added, setAdded] = React.useState(false);
  const maxStock = product && product.stockQuantity > 0 ? product.stockQuantity : 99;
  const primaryImage = product.images[0];

  React.useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(false), 1600);
    return () => window.clearTimeout(timer);
  }, [added]);

  const handleAddToCart = () => {
    addItem(product, quantity);
    setAdded(true);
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
        <main className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 lg:px-8">
          <Link
            href="/menu"
            className="group mb-6 inline-flex items-center gap-1 text-sm font-medium text-neutral-400 transition-colors hover:text-white"
          >
            <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            Back to Menu
          </Link>
          <div className="animate-pulse rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-16 text-center">
            <p className="font-semibold text-white">Loading product...</p>
          </div>
        </main>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
        <Navbar />
        <main className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 lg:px-8">
          <Link
            href="/menu"
            className="group mb-6 inline-flex items-center gap-1 text-sm font-medium text-neutral-400 transition-colors hover:text-white"
          >
            <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            Back to Menu
          </Link>
          <div className="animate-scale-in rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-16 text-center">
            <p className="font-semibold text-white">Product not found</p>
            <p className="mt-1 text-xs text-neutral-500">
              This blend is no longer available.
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
        <main className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 lg:px-8">
          <Link
            href="/menu"
            className="group mb-6 inline-flex items-center gap-1 text-sm font-medium text-neutral-400 transition-colors hover:text-white"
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
            <button
              onClick={handleRetry}
              className="mt-4 rounded-full bg-white px-5 py-2 text-xs font-bold text-black transition hover:bg-neutral-300 active:scale-95"
            >
              Try again
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 lg:px-8">
        <Link
          href="/menu"
          className="group mb-6 inline-flex items-center gap-1 text-sm font-medium text-neutral-400 transition-colors hover:text-white"
        >
          <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
          Back to Menu
        </Link>

        <div className="grid gap-10 lg:grid-cols-2">
          <Reveal variant="left" className="space-y-4">
            <div className="group relative aspect-square overflow-hidden rounded-3xl border border-white/10 bg-[#0b0b0b]">
              {primaryImage && (
                <Image
                  src={primaryImage.url}
                  alt={product.name}
                  fill
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
              {product.isFeatured && (
                <Badge
                  variant="success"
                  className="absolute left-4 top-4 animate-badge-pop shadow-[0_0_16px_rgba(255, 255, 255,0.35)]"
                >
                  Featured
                </Badge>
              )}
            </div>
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
              <div className="mb-4 flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <Star className="h-5 w-5 fill-white text-white" aria-hidden="true" />
                  <span className="font-medium text-white">{product.rating.toFixed(1)}</span>
                  <span className="text-neutral-500">({product.reviewCount} reviews)</span>
                </div>
              </div>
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

            <div className="rounded-2xl border border-white/8 bg-[#0b0b0b] p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-neutral-400">Price per bottle</p>
                  <p className="text-3xl font-bold text-white">{formatCurrency(product.price)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    aria-label="Decrease quantity"
                    className="border-white/10 text-white hover:bg-white/10"
                  >
                    <Minus className="h-5 w-5" />
                  </Button>
                  <span
                    key={quantity}
                    className="w-12 animate-hit-pop text-center text-lg font-semibold"
                  >
                    {quantity}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity(Math.min(maxStock, quantity + 1))}
                    disabled={quantity >= maxStock}
                    aria-label="Increase quantity"
                    className="border-white/10 text-white hover:bg-white/10"
                  >
                    <Plus className="h-5 w-5" />
                  </Button>
                </div>
              </div>

              <Button
                className="shine mt-5 w-full"
                size="xl"
                variant={added ? 'default' : 'lime'}
                onClick={handleAddToCart}
                disabled={product.stockQuantity <= 0}
              >
                {product.stockQuantity <= 0 ? (
                  <>Out of Stock</>
                ) : added ? (
                  <span className="flex animate-hit-pop items-center gap-2">
                    <Check className="h-5 w-5" />
                    Added to Cart
                  </span>
                ) : (
                  <>
                    <Plus className="mr-2 h-5 w-5" />
                    Add to Cart
                  </>
                )}
              </Button>

              {product.stockQuantity > 0 && product.stockQuantity <= 10 && (
                <p className="mt-3 animate-pulse text-center text-sm text-white">
                  Only {product.stockQuantity} left in stock!
                </p>
              )}
            </div>

            <Tabs defaultValue="description" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="description">Description</TabsTrigger>
                <TabsTrigger value="ingredients">Ingredients</TabsTrigger>
                <TabsTrigger value="nutrition">Nutrition</TabsTrigger>
                <TabsTrigger value="reviews">Reviews</TabsTrigger>
              </TabsList>

              <TabsContent value="description" className="animate-rise space-y-4 pt-4">
                <p className="leading-relaxed text-neutral-400">{product.description}</p>
                <div className="rounded-xl border border-white/20 bg-white/5 p-4">
                  <h4 className="mb-2 font-medium text-white">Why Cold-Pressed?</h4>
                  <p className="text-sm leading-relaxed text-neutral-400">
                    Our hydraulic press technology extracts maximum nutrients and enzymes without
                    heat, preserving the natural flavor and health benefits of every fruit.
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
                  All ingredients are sourced locally from trusted Ghanaian farmers. No artificial
                  preservatives, colors, or flavors.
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
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-white">
                    Customer Reviews ({product.reviewCount})
                  </h3>
                  <Badge variant="lime">{product.rating.toFixed(1)} Average</Badge>
                </div>
                <div className="space-y-3">
                  {reviews.map((review) => (
                    <div key={review.id} className="rounded-xl border border-white/8 bg-[#0b0b0b] p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 font-medium text-white">
                          {review.user.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-white">{review.user}</p>
                          <div className="flex items-center gap-1 text-sm text-neutral-500">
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
                            <span>{new Date(review.date).toLocaleDateString()}</span>
                            {review.verified && (
                              <Badge variant="success" className="ml-2 text-xs">
                                Verified
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-neutral-400">{review.comment}</p>
                    </div>
                  ))}
                </div>
              </TabsContent>
            </Tabs>

            <Separator className="bg-white/8" />
          </Reveal>
        </div>
      </main>
    </div>
  );
}
