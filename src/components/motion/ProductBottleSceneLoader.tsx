'use client';

import dynamic from 'next/dynamic';

export const ProductBottleSceneLoader = dynamic(
  () => import('@/components/motion/ProductBottleScene'),
  { ssr: false, loading: () => null }
);
