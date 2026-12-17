'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useReducedMotion } from '@/lib/motion/cta';

interface MagneticProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: React.ReactNode;
  strength?: number;
  disabled?: boolean;
}

export function Magnetic({ children, className, strength = 8, disabled = false, ...props }: MagneticProps) {
  const ref = React.useRef<HTMLSpanElement | null>(null);
  const reducedMotion = useReducedMotion();

  const onMove = (event: React.PointerEvent<HTMLSpanElement>) => {
    if (disabled || reducedMotion || event.pointerType !== 'mouse') return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    node.style.transform = `translate3d(${x * strength}px, ${y * strength}px, 0)`;
  };

  const onLeave = () => {
    if (!ref.current) return;
    ref.current.style.transform = 'translate3d(0, 0, 0)';
  };

  return (
    <span
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={cn(
        'inline-block transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform',
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
