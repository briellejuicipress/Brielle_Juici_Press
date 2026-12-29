'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useMotionEngine } from './MotionEngineContext';

interface FloatingBotanicalsProps {
  className?: string;
  accentHex?: string;
  variant?: 'hero' | 'showcase';
}

/**
 * Art-directed SVG citrus wheels, cold-press emerald leaves, and juice droplets
 * drifting gently behind focal product photography. Zero bitmaps required, pauses
 * under prefers-reduced-motion, low-power devices, or admin effect disablement.
 */
export function FloatingBotanicals({
  className,
  accentHex = '#a3e635',
  variant = 'hero',
}: FloatingBotanicalsProps) {
  const { canFloatBotanicals, intensity } = useMotionEngine();
  if (!canFloatBotanicals) return null;

  const opacityClass =
    intensity === 'subtle'
      ? 'opacity-30'
      : intensity === 'expressive'
        ? 'opacity-70'
        : 'opacity-50';

  return (
    <div
      aria-hidden="true"
      data-floating-botanicals={variant}
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden select-none',
        opacityClass,
        className
      )}
    >
      {/* Top-left fresh pressed lime leaf */}
      <svg
        viewBox="0 0 64 64"
        className="animate-float-botanical absolute left-[6%] top-[10%] h-9 w-9 text-[#84cc16]/45 sm:h-11 sm:w-11"
        fill="none"
      >
        <path
          d="M12 46C14 24 30 10 52 12C50 34 36 48 12 46Z"
          fill="currentColor"
          fillOpacity="0.22"
          stroke={accentHex}
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        <path
          d="M14 44C25 33 36 22 49 14"
          stroke={accentHex}
          strokeOpacity="0.55"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>

      {/* Top-right citrus wheel halo */}
      <svg
        viewBox="0 0 72 72"
        className="animate-float-botanical-slow absolute right-[8%] top-[14%] h-12 w-12 text-[#eab308]/35 sm:h-14 sm:w-14"
        fill="none"
      >
        <circle cx="36" cy="36" r="26" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
        <circle cx="36" cy="36" r="18" stroke={accentHex} strokeOpacity="0.35" strokeWidth="1" />
        <path
          d="M36 18V54M18 36H54M23.3 23.3L48.7 48.7M48.7 23.3L23.3 48.7"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
      </svg>

      {/* Lower-right condensation droplets */}
      <svg
        viewBox="0 0 48 48"
        className="animate-float-botanical absolute bottom-[16%] right-[12%] h-7 w-7 text-[#a3e635]/40"
        fill="none"
      >
        <path
          d="M24 8C24 8 34 21 34 28C34 33.5 29.5 38 24 38C18.5 38 14 33.5 14 28C14 21 24 8 24 8Z"
          fill="currentColor"
          fillOpacity="0.2"
          stroke={accentHex}
          strokeOpacity="0.5"
          strokeWidth="1.4"
        />
      </svg>

      {/* Lower-left botanical mint silhouette */}
      <svg
        viewBox="0 0 56 56"
        className="animate-float-botanical-slow absolute bottom-[14%] left-[10%] hidden h-9 w-9 text-[#22c55e]/35 sm:block"
        fill="none"
      >
        <path
          d="M28 46V12M28 24C21 20 15 16 14 10C21 11 26 16 28 24ZM28 32C35 28 41 24 42 18C35 19 30 24 28 32Z"
          stroke={accentHex}
          strokeOpacity="0.5"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
