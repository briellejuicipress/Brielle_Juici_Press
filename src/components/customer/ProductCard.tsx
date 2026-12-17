'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import { Product } from '@/types';
import { Star, Plus, Minus, Leaf } from 'lucide-react';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { AddToCartButton } from '@/components/motion/CtaButtons';

interface ProductCardProps {
  product: Product;
  variant?: 'default' | 'compact' | 'featured';
  onAddToCart?: (product: Product, quantity?: number) => void;
  showAddToCart?: boolean;
}

export function ProductCard({ product, variant = 'default', onAddToCart, showAddToCart = true }: ProductCardProps) {
  const primaryImage = product.images.find(img => img.isPrimary) || product.images[0];
  const hasImage = Boolean(primaryImage?.url && primaryImage.url.trim().length > 0);
  const rating = product.rating || 0;
  const reviewCount = product.reviewCount || 0;
  const [quantity, setQuantity] = React.useState(1);

  const maxStock = product.stockQuantity > 0 ? product.stockQuantity : 99;

  const triggerAdd = () => {
    if (product.stockQuantity <= 0) return false;
    onAddToCart?.(product, quantity);
    return true;
  };

  if (variant === 'compact') {
    return (
      <div className="flex gap-3 p-3 bg-white/5 rounded-xl border border-white/5 hover:border-white/20 hover:bg-white/[0.08] transition-all duration-300">
        <div className="relative h-16 w-16 flex-shrink-0 rounded-lg overflow-hidden bg-white/10">
          {hasImage && primaryImage ? (
            <Image
              src={primaryImage.url}
              alt={product.name}
              fill
              className="object-cover"
              sizes="64px"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-neutral-500">
              <Leaf className="h-5 w-5" />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <Link href={`/catalog/${product.slug}`} className="block focus-visible:outline-none focus-visible:underline">
            <p className="font-medium text-white truncate">{product.name}</p>
            <p className="text-sm text-white font-semibold">{formatCurrency(product.price)}</p>
          </Link>
        </div>
        {showAddToCart && onAddToCart && (
          <AddToCartButton
            productId={product.id}
            productName={product.name}
            stock={product.stockQuantity}
            quantity={1}
            iconOnly
            size="icon-sm"
            onAdd={triggerAdd}
          />
        )}
      </div>
    );
  }

  if (variant === 'featured') {
    return (
      <SpotlightCard className="h-full rounded-xl">
        <Card className="group flex h-full flex-col overflow-hidden transition-all duration-500 hover:-translate-y-1 hover:border-white/35 hover:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.9)] focus-within:border-white/35">
        <Link href={`/catalog/${product.slug}`} className="block relative aspect-square overflow-hidden focus-visible:outline-none">
          {hasImage && primaryImage ? (
            <Image
              src={primaryImage.url}
              alt={product.name}
              fill
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-white/[0.03] text-neutral-600">
              <Leaf className="h-10 w-10" />
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
          <div className="absolute top-3 left-3 right-3 flex flex-wrap gap-1.5">
            {product.tags.slice(0, 2).map((tag) => (
              <Badge key={tag} variant="lime" className="text-xs">{tag}</Badge>
            ))}
            {product.isFeatured && <Badge variant="success" className="text-xs">Featured</Badge>}
          </div>
          {product.stockQuantity <= 0 && (
            <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
              <Badge variant="destructive" className="text-xs px-3 py-1">Out of Stock</Badge>
            </div>
          )}
        </Link>
        <CardContent className="p-4 flex-1 flex flex-col">
          <Link href={`/catalog/${product.slug}`} className="focus-visible:outline-none focus-visible:underline">
            <h3 className="font-semibold text-white line-clamp-1 group-hover:text-neutral-200 transition-colors">
              {product.name}
            </h3>
          </Link>
          <p className="mt-1 text-sm text-neutral-400 line-clamp-2 flex-1">{product.shortDescription || product.description}</p>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-white">{formatCurrency(product.price)}</span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <span className="text-sm text-neutral-500 line-through">{formatCurrency(product.compareAtPrice)}</span>
              )}
            </div>
            <span className="text-[11px] text-neutral-400">
              {product.stockQuantity <= 0
                ? 'Out of stock'
                : product.stockQuantity <= 5
                ? `Only ${product.stockQuantity} left`
                : 'In stock'}
            </span>
          </div>
          {(rating > 0 || reviewCount > 0) && (
            <div className="mt-2 flex items-center gap-1 text-sm text-neutral-400">
              <Star className="h-4 w-4 fill-white text-white" aria-hidden="true" />
              <span className="font-medium">{rating.toFixed(1)}</span>
              <span className="text-neutral-500">({reviewCount})</span>
            </div>
          )}
        </CardContent>
        {showAddToCart && (
          <CardFooter className="p-4 pt-0 flex-wrap gap-2">
            <div className="flex items-center rounded-lg border border-white/10 bg-white/5 px-1">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="cta-base cta-touch flex h-8 w-7 items-center justify-center rounded-md text-neutral-400 hover:text-white"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-5 text-center text-xs font-semibold text-white">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                disabled={quantity >= maxStock}
                aria-label="Increase quantity"
                className="cta-base cta-touch flex h-8 w-7 items-center justify-center rounded-md text-neutral-400 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <AddToCartButton
              productId={product.id}
              productName={product.name}
              quantity={quantity}
              stock={product.stockQuantity}
              showCartIcon
              onAdd={triggerAdd}
              className="min-w-[120px] flex-1"
            />
          </CardFooter>
        )}
      </Card>
      </SpotlightCard>
    );
  }

  return (
    <SpotlightCard className="h-full rounded-xl">
    <Card className="group overflow-hidden h-full flex flex-col transition-all duration-500 hover:-translate-y-1 hover:border-white/35 focus-within:border-white/35">
      <Link href={`/catalog/${product.slug}`} className="block relative aspect-square overflow-hidden focus-visible:outline-none">
        {hasImage && primaryImage ? (
          <Image
            src={primaryImage.url}
            alt={product.name}
            fill
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-white/[0.03] text-neutral-600">
            <Leaf className="h-10 w-10" />
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
        <div className="absolute top-3 left-3 right-3 flex flex-wrap gap-1">
          {product.tags.slice(0, 2).map((tag) => (
            <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
          ))}
        </div>
        {product.stockQuantity <= 0 && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <Badge variant="destructive" className="text-sm px-3 py-1">Out of Stock</Badge>
          </div>
        )}
      </Link>
      <CardContent className="p-4 flex-1 flex flex-col">
        <Link href={`/catalog/${product.slug}`} className="focus-visible:outline-none focus-visible:underline">
          <h3 className="font-semibold text-white line-clamp-1 group-hover:text-neutral-200 transition-colors">
            {product.name}
          </h3>
        </Link>
        <p className="mt-1 text-sm text-neutral-400 line-clamp-2 flex-1">{product.shortDescription || product.description}</p>
        <div className="mt-3 flex items-center justify-between">
          <div>
            <span className="text-lg font-bold text-white">{formatCurrency(product.price)}</span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="ml-2 text-sm text-neutral-500 line-through">{formatCurrency(product.compareAtPrice)}</span>
            )}
          </div>
          {(rating > 0 || reviewCount > 0) && (
            <div className="flex items-center gap-1 text-sm text-neutral-400">
              <Star className="h-4 w-4 fill-white text-white" aria-hidden="true" />
              <span className="font-medium">{rating.toFixed(1)}</span>
            </div>
          )}
        </div>
      </CardContent>
      {showAddToCart && (
        <CardFooter className="p-4 pt-0 flex-wrap gap-2">
          <div className="flex items-center rounded-lg border border-white/10 bg-white/5 px-1">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="cta-base cta-touch flex h-8 w-7 items-center justify-center rounded-md text-neutral-400 hover:text-white"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-5 text-center text-xs font-semibold text-white">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
              disabled={quantity >= maxStock}
              aria-label="Increase quantity"
              className="cta-base cta-touch flex h-8 w-7 items-center justify-center rounded-md text-neutral-400 hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <AddToCartButton
            productId={product.id}
            productName={product.name}
            quantity={quantity}
            stock={product.stockQuantity}
            onAdd={triggerAdd}
            className="min-w-[120px] flex-1"
          />
        </CardFooter>
      )}
    </Card>
    </SpotlightCard>
  );
}
