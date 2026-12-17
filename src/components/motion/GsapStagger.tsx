'use client';

import * as React from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { cn } from '@/lib/utils';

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
 * Scroll-triggered stagger container powered by GSAP with automatic React context cleanup
 * and zero movement under prefers-reduced-motion.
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
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  React.useLayoutEffect(() => {
    const root = containerRef.current;
    if (!root || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    ensureGsapPlugin();

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>(itemSelector, root);
      if (items.length === 0) return;

      gsap.fromTo(
        items,
        { opacity: 0, y: yOffset },
        {
          opacity: 1,
          y: 0,
          duration,
          stagger,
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

    return () => ctx.revert();
  }, [duration, itemSelector, once, stagger, yOffset]);

  return (
    <div ref={containerRef} className={cn(className)} {...props}>
      {children}
    </div>
  );
}

interface GsapParallaxProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  yRange?: number;
  idleFloat?: boolean;
}

/**
 * Gentle GPU-composited scroll parallax + subtle idle levitation for showcase imagery.
 */
export function GsapParallax({
  children,
  yRange = 18,
  idleFloat = false,
  className,
  ...props
}: GsapParallaxProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);

  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!node || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(min-width: 1024px)').matches) return;

    ensureGsapPlugin();

    const ctx = gsap.context(() => {
      gsap.fromTo(
        node,
        { y: -yRange * 0.35 },
        {
          y: yRange,
          ease: 'none',
          scrollTrigger: {
            trigger: node,
            start: 'top 85%',
            end: 'bottom top',
            scrub: 0.75,
          },
        }
      );

      if (idleFloat) {
        const inner = node.firstElementChild;
        if (inner) {
          gsap.to(inner, {
            y: -7,
            duration: 3.4,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
        }
      }
    }, ref);

    return () => ctx.revert();
  }, [idleFloat, yRange]);

  return (
    <div ref={ref} className={cn(className)} {...props}>
      {children}
    </div>
  );
}
