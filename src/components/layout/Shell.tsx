'use client';

import * as React from 'react';
import { PageTransition } from '@/components/motion/PageTransition';
import { ScrollProgress } from '@/components/motion/ScrollProgress';
import { CursorGlow } from '@/components/motion/CursorGlow';

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen w-full bg-[#050508] text-white">
      <ScrollProgress />
      <CursorGlow />
      <PageTransition>{children}</PageTransition>
    </div>
  );
}
