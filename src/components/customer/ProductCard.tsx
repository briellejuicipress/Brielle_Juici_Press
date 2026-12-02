'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import { Product } from '@/types';
import { Star, Plus, ShoppingCart } from 'lucide-react';

interface ProductCardProps {
  product: Product;
  variant?: 'default' | 'compact' | 'featured';
  onAddToCart?: (product: Product) => void;
  showAddToCart?: boolean;
}

export function ProductCard({ product, variant = 'default', onAddToCart, showAddToCart = true }: ProductCardProps) {
  const primaryImage = product.images.find(img => img.isPrimary) || product.images[0];
  const rating = product.rating || 0;
  const reviewCount = product.reviewCount || 0;

  if (variant === 'compact') {
    return (
      <div className="flex gap-3 p-3 bg-white/5 rounded-lg hover:bg-white/10 transition-colors">
        <div className="relative h-16 w-16 flex-shrink-0 rounded-lg overflow-hidden bg-white/10">
          {primaryImage && (
            <Image
              src={primaryImage.url}
              alt={product.name}
              fill
              className="object-cover"
              sizes="64px"
            />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <Link href={`/catalog/${product.slug}`} className="block">
            <p className="font-medium text-white truncate">{product.name}</p>
            <p className="text-sm text-white font-semibold">{formatCurrency(product.price)}</p>
          </Link>
        </div>
        {showAddToCart && onAddToCart && (
          <Button variant="outline" size="icon-sm" onClick={() => onAddToCart(product)} aria-label={`Add ${product.name} to cart`}>
            <Plus className="h-4 w-4" />
          </Button>
        )}
      </div>
    );
  }

  if (variant === 'featured') {
    return (
        <Card className="group flex h-full flex-col overflow-hidden transition-all duration-500 hover:-translate-y-1 hover:border-neutral-400 hover:shadow-lg">
        <Link href={`/catalog/${product.slug}`} className="block relative aspect-square overflow-hidden">
          {primaryImage && (
            <Image
              src={primaryImage.url}
              alt={product.name}
              fill
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
          )}
          <div className="absolute top-3 left-3 flex gap-2">
            {product.tags.slice(0, 2).map((tag) => (
              <Badge key={tag} variant="lime" className="text-xs">{tag}</Badge>
            ))}
            {product.isFeatured && <Badge variant="success" className="text-xs">Featured</Badge>}
          </div>
        </Link>
        <CardContent className="p-4 flex-1 flex flex-col">
          <Link href={`/catalog/${product.slug}`}>
            <h3 className="font-semibold text-white line-clamp-1 group-hover:text-white transition-colors">
              {product.name}
            </h3>
          </Link>
          <p className="mt-1 text-sm text-neutral-400 line-clamp-2 flex-1">{product.shortDescription || product.description}</p>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-lg font-bold text-white">{formatCurrency(product.price)}</span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-sm text-neutral-500 line-through">{formatCurrency(product.compareAtPrice)}</span>
            )}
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
          <CardFooter className="p-4 pt-0">
            <Button
              className="w-full"
              variant="lime"
              onClick={() => onAddToCart?.(product)}
              disabled={product.stockQuantity <= 0}
            >
              {product.stockQuantity <= 0 ? (
                <>
                  <ShoppingCart className="h-4 w-4 mr-2" />
                  Out of Stock
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  Add to Cart
                </>
              )}
            </Button>
          </CardFooter>
        )}
      </Card>
    );
  }

  return (
    <Card className="group overflow-hidden h-full flex flex-col">
      <Link href={`/catalog/${product.slug}`} className="block relative aspect-square overflow-hidden">
        {primaryImage && (
          <Image
            src={primaryImage.url}
            alt={product.name}
            fill
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        )}
        <div className="absolute top-3 left-3 flex gap-1">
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
        <Link href={`/catalog/${product.slug}`}>
          <h3 className="font-semibold text-white line-clamp-1 group-hover:text-white transition-colors">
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
        <CardFooter className="p-4 pt-0">
          <Button
            className="w-full"
            variant={product.stockQuantity <= 0 ? 'outline' : 'lime'}
            onClick={() => onAddToCart?.(product)}
            disabled={product.stockQuantity <= 0}
          >
            {product.stockQuantity <= 0 ? 'Out of Stock' : 'Add to Cart'}
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
