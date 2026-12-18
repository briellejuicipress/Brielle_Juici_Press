'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface CountUpProps {
  value: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  format?: (value: number) => string;
}

const easeOutExpo = (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

export function CountUp({
  value,
  duration = 1500,
  decimals = 0,
  prefix = '',
  suffix = '',
  className,
  format,
}: CountUpProps) {
  const ref = React.useRef<HTMLSpanElement | null>(null);
  const frameRef = React.useRef<number | null>(null);

  const formatNumber = React.useCallback(
    (num: number) =>
      format?.(num) ??
      `${prefix}${num.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}${suffix}`,
    [decimals, format, prefix, suffix]
  );

  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced || typeof IntersectionObserver === 'undefined') {
      node.textContent = formatNumber(value);
      return;
    }

    const startAnimation = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min((now - start) / duration, 1);
        const current = value * easeOutExpo(progress);
        node.textContent = formatNumber(current);
        if (progress < 1) {
          frameRef.current = requestAnimationFrame(tick);
        } else {
          node.textContent = formatNumber(value);
        }
      };
      frameRef.current = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          startAnimation();
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [duration, formatNumber, value]);

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      {formatNumber(value)}
    </span>
  );
}
