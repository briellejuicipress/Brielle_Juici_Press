'use client';

import * as React from 'react';
import Link from 'next/link';

interface BrielleLogoProps {
  size?: 'sm' | 'md' | 'lg';
  href?: string;
  className?: string;
  light?: boolean;
}

export function BrielleLogo({ size = 'md', href = '/', className = '', light = false }: BrielleLogoProps) {
  const content = (
    <div className={`inline-flex flex-col items-center justify-center select-none ${className}`}>
      {/* Two Leaf SVG Icon */}
      <div className="relative flex items-center justify-center mb-0.5">
        <svg
          viewBox="0 0 32 20"
          className={size === 'sm' ? 'w-5 h-3.5' : size === 'lg' ? 'w-8 h-5' : 'w-6 h-4'}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Left leaf */}
          <path
            d="M16 18C16 18 10 16 7 11C4 6 6 2 6 2C6 2 11 3 14 7C16 9.5 16 14 16 18Z"
            fill={light ? '#050505' : '#ffffff'}
          />
          {/* Right leaf */}
          <path
            d="M16 18C16 18 22 15 25 10C28 5 26 1 26 1C26 1 21 2 18 6C16 8.5 16 14 16 18Z"
            fill={light ? '#050505' : '#ffffff'}
          />
          {/* Center stem */}
          <path
            d="M16 18V8"
            stroke={light ? '#ffffff' : '#111111'}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Brand Name */}
      <span
        className={`font-extrabold leading-none ${
          light ? 'text-black' : 'text-white'
        } ${
          size === 'sm'
            ? 'text-sm tracking-[0.18em]'
            : size === 'lg'
              ? 'text-2xl tracking-[0.22em] sm:tracking-[0.25em]'
              : 'text-base sm:text-lg tracking-[0.16em] sm:tracking-[0.25em]'
        }`}
        style={{ fontFamily: 'var(--font-sans), sans-serif' }}
      >
        BRIELLE
      </span>

      {/* Sub-tagline */}
      <div className="flex items-center gap-1 sm:gap-1.5 mt-0.5">
        <span className="w-2 sm:w-2.5 h-[1px] bg-white/60" />
        <span
          className={`font-medium tracking-[0.16em] sm:tracking-[0.22em] text-[7.5px] sm:text-[8px] uppercase ${
            light ? 'text-neutral-700' : 'text-neutral-300'
          }`}
        >
          JUICI PRESS
        </span>
        <span className="w-2 sm:w-2.5 h-[1px] bg-white/60" />
      </div>
    </div>
  );

  if (href) {
    return <Link href={href} className="group transition-opacity hover:opacity-90">{content}</Link>;
  }

  return content;
}
