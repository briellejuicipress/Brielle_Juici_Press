'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface ShinyTextProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * ReactBits-inspired monochrome metallic highlight sweep tailored to BRIELLE typography.
 * Automatically renders crisp static text when prefers-reduced-motion is enabled.
 */
export function ShinyText({ children, className }: ShinyTextProps) {
  return <span className={cn('text-shiny inline-block', className)}>{children}</span>;
}
