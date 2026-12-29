'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useMotionEngine } from './MotionEngineContext';

interface ShinyTextProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * ReactBits-inspired monochrome metallic highlight sweep tailored to BRIELLE typography.
 * Automatically renders crisp static text when Motion Engine or reduced-motion disables sheen.
 */
export function ShinyText({ children, className }: ShinyTextProps) {
  const { canAnimate, canUseCtaMicro, intensity } = useMotionEngine();
  const shineEnabled = canAnimate && canUseCtaMicro && intensity !== 'off';
  return <span className={cn(shineEnabled && 'text-shiny', 'inline-block', className)}>{children}</span>;
}
