'use client';

import dynamic from 'next/dynamic';

export const HeroAtmosphereLoader = dynamic(
  () => import('@/components/motion/HeroAtmosphere'),
  { ssr: false, loading: () => null }
);
