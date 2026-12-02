'use client';

import * as React from 'react';
import { ProductCard } from './ProductCard';
import { Product } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface ProductGridProps {
  products: Product[];
  variant?: 'default' | 'compact' | 'featured';
  columns?: 1 | 2 | 3 | 4;
  onAddToCart?: (product: Product) => void;
  showAddToCart?: boolean;
  isLoading?: boolean;
  loadingCount?: number;
  emptyMessage?: string;
}

export function ProductGrid({
  products,
  variant = 'default',
  columns = 4,
  onAddToCart,
  showAddToCart = true,
  isLoading = false,
  loadingCount = 8,
  emptyMessage = 'No products found',
}: ProductGridProps) {
  const columnClasses = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
  };

  if (isLoading) {
    return (
      <div className={cn('grid gap-4', columnClasses[columns])}>
        {Array.from({ length: loadingCount }).map((_, i) => (
          <Skeleton key={i} className="h-64 rounded-lg" />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <div className="h-16 w-16 rounded-full bg-white/10 flex items-center justify-center mb-4">
          <svg className="h-8 w-8 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-white mb-1">No products found</h3>
        <p className="text-neutral-400">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={cn('grid gap-4', columnClasses[columns])}>
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          variant={variant}
          onAddToCart={onAddToCart}
          showAddToCart={showAddToCart}
        />
      ))}
    </div>
  );
}
