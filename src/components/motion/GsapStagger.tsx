'use client';

import * as React from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '@/lib/motion/capabilities';
import { cn } from '@/lib/utils';
import { useMotionEngine } from './MotionEngineContext';

let pluginRegistered = false;

function ensureGsapPlugin() {
  if (!pluginRegistered) {
    gsap.registerPlugin(ScrollTrigger);
    pluginRegistered = true;
  }
}

interface GsapStaggerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  itemSelector?: string;
  stagger?: number;
  yOffset?: number;
  duration?: number;
  once?: boolean;
}

/**
 * Scroll-triggered stagger container powered by GSAP with automatic React context cleanup,
 * ScrollTrigger refresh calibration, and Motion Engine + reduced-motion gating.
 */
export function GsapStagger({
  children,
  itemSelector = '[data-gsap-item]',
  stagger = 0.08,
  yOffset = 22,
  duration = 0.72,
  once = true,
  className,
  ...props
}: GsapStaggerProps) {
  const { canScrollReveal, speedScale, intensity } = useMotionEngine();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const shouldAnimate = canScrollReveal && intensity !== 'off';

  React.useLayoutEffect(() => {
    const root = containerRef.current;
    if (!root || typeof window === 'undefined') return;
    if (!shouldAnimate || prefersReducedMotion()) return;

    ensureGsapPlugin();
    const mult = 1 / (speedScale || 1);

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>(itemSelector, root);
      if (items.length === 0) return;

      gsap.fromTo(
        items,
        { opacity: 0, y: yOffset },
        {
          opacity: 1,
          y: 0,
          duration: duration * mult,
          stagger: stagger * mult,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: root,
            start: 'top 86%',
            once,
          },
        }
      );
    }, containerRef);

    const raf = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      cancelAnimationFrame(raf);
      ctx.revert();
    };
  }, [duration, itemSelector, once, shouldAnimate, speedScale, stagger, yOffset]);

  return (
    <div ref={containerRef} className={cn(className)} {...props}>
      {children}
    </div>
  );
}

interface GsapGalleryStageProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  transitionKey: string;
}

/**
 * Scoped GSAP transition container for gallery mode switches, promotional card swaps,
 * and modal/drawer inner step reveals without disturbing outer Radix portal lifecycles.
 */
export function GsapGalleryStage({
  children,
  transitionKey,
  className,
  ...props
}: GsapGalleryStageProps) {
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const firstRender = React.useRef(true);

  React.useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el || typeof window === 'undefined') return;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0.5, scale: 0.985 },
        {
          opacity: 1,
          scale: 1,
          duration: 0.38,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        }
      );
    }, stageRef);

    return () => ctx.revert();
  }, [transitionKey]);

  return (
    <div ref={stageRef} className={cn(className)} {...props}>
      {children}
    </div>
  );
}
