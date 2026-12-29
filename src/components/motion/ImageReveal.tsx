'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useMotionEngine } from './MotionEngineContext';

interface ImageRevealProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  delayMs?: number;
  variant?: 'emerald-curtain' | 'soft-zoom' | 'optical-unblur';
}

/**
 * Smooth GPU-composited image reveal component inspired by ReactBits reveals.
 * Renders immediately without hiding content when reduced motion or low-power mode is active.
 */
export function ImageReveal({
  children,
  delayMs = 0,
  variant = 'emerald-curtain',
  className,
  style,
  ...props
}: ImageRevealProps) {
  const { canRevealImages, speedScale } = useMotionEngine();
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = React.useState(false);

  React.useEffect(() => {
    const node = ref.current;
    if (!node || !canRevealImages) {
      const id = window.setTimeout(() => setRevealed(true), 0);
      return () => window.clearTimeout(id);
    }

    if (typeof IntersectionObserver === 'undefined') {
      const id = window.setTimeout(() => setRevealed(true), 0);
      return () => window.clearTimeout(id);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -4% 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [canRevealImages]);

  const durationMs = Math.round(680 * (speedScale || 1));

  return (
    <div
      ref={ref}
      data-image-reveal={variant}
      data-revealed={revealed ? 'true' : 'false'}
      className={cn(
        'relative overflow-hidden transition-[opacity,transform,filter]',
        !canRevealImages || revealed
          ? 'translate-y-0 scale-100 opacity-100 blur-0'
          : variant === 'soft-zoom'
            ? 'scale-[1.04] opacity-75'
            : variant === 'optical-unblur'
              ? 'translate-y-2 opacity-60 blur-[6px]'
              : 'translate-y-2 opacity-75',
        className
      )}
      style={{
        transitionDuration: canRevealImages ? `${durationMs}ms` : '0ms',
        transitionDelay: canRevealImages ? `${delayMs}ms` : '0ms',
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
        ...style,
      }}
      {...props}
    >
      {children}
      {canRevealImages && variant === 'emerald-curtain' && (
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 z-[3] bg-gradient-to-t from-[#051109] via-[#0a1c10]/65 to-transparent transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]',
            revealed ? '-translate-y-full opacity-0' : 'translate-y-0 opacity-75'
          )}
        />
      )}
    </div>
  );
}
