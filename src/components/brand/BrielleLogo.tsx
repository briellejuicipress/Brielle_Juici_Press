'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useBrandSystem } from '@/components/brand/BrandSystemContext';

interface BrielleLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  href?: string;
  className?: string;
  light?: boolean;
  leafTone?: 'neutral' | 'lime';
  wordmarkTone?: 'sans' | 'editorial';
  customLogoUrl?: string | null;
}

export function BrielleLogo({
  size = 'md',
  href = '/',
  className = '',
  light = false,
  leafTone,
  wordmarkTone,
  customLogoUrl,
}: BrielleLogoProps) {
  const { brand } = useBrandSystem();
  const effectiveLeafTone = leafTone ?? brand.logoSystem?.leafTone ?? 'lime';
  const effectiveWordmarkTone = wordmarkTone ?? brand.logoSystem?.wordmarkTone ?? 'editorial';

  const brandWordmark = brand.wordmarkPrefix || 'BRIELLE';
  const brandSub = brand.wordmarkSub || 'JUICI PRESS';

  // Use uploaded custom emblem only when explicitly provided or customized away from default /logo.png
  const resolvedCustomUrl =
    customLogoUrl !== undefined
      ? customLogoUrl
      : light
        ? brand.logoSystem?.lightLogoUrl !== '/logo.png'
          ? brand.logoSystem?.lightLogoUrl
          : null
        : brand.logoSystem?.primaryLogoUrl !== '/logo.png'
          ? brand.logoSystem?.primaryLogoUrl
          : null;

  const leafFill = light
    ? '#050505'
    : effectiveLeafTone === 'lime'
      ? brand.colorTokens?.accent ?? '#9be848'
      : '#ffffff';
  const leafRightFill = light
    ? '#050505'
    : effectiveLeafTone === 'lime'
      ? brand.colorTokens?.interactiveHover ?? '#65a30d'
      : '#ffffff';
  const stemStroke = light ? '#ffffff' : effectiveLeafTone === 'lime' ? '#051206' : '#111111';
  const lineTone = light
    ? 'bg-neutral-500/60'
    : effectiveLeafTone === 'lime'
      ? 'bg-[#84cc16]/60'
      : 'bg-white/60';

  const content = resolvedCustomUrl ? (
    <div
      className={cn(
        'inline-flex flex-col items-center justify-center select-none',
        className
      )}
    >
      <div
        className={cn(
          'relative overflow-hidden',
          size === 'sm'
            ? 'h-8 w-24'
            : size === 'xl'
              ? 'h-14 w-44 sm:h-16 sm:w-52'
              : size === 'lg'
                ? 'h-12 w-36'
                : 'h-9 w-28'
        )}
      >
        <Image
          src={resolvedCustomUrl}
          alt={brand.brandName || 'BRIELLE JUICI PRESS'}
          fill
          unoptimized
          sizes="220px"
          className="object-contain object-center"
        />
      </div>
    </div>
  ) : (
    <div className={cn('inline-flex flex-col items-center justify-center select-none', className)}>
      {/* Two Leaf SVG Icon */}
      <div className="relative mb-0.5 flex items-center justify-center">
        <svg
          viewBox="0 0 32 20"
          aria-hidden="true"
          className={
            size === 'sm'
              ? 'h-3.5 w-5'
              : size === 'xl'
                ? 'h-6 w-10 sm:h-7 sm:w-11'
                : size === 'lg'
                  ? 'h-5 w-8'
                  : 'h-4 w-6'
          }
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M16 18C16 18 10 16 7 11C4 6 6 2 6 2C6 2 11 3 14 7C16 9.5 16 14 16 18Z"
            fill={leafFill}
          />
          <path
            d="M16 18C16 18 22 15 25 10C28 5 26 1 26 1C26 1 21 2 18 6C16 8.5 16 14 16 18Z"
            fill={leafRightFill}
          />
          <path
            d="M16 18V8"
            stroke={stemStroke}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Brand Name */}
      <span
        className={cn(
          'leading-none',
          effectiveWordmarkTone === 'editorial' ? 'font-serif font-bold' : 'font-extrabold',
          light ? 'text-black' : 'text-white',
          size === 'sm'
            ? 'text-sm tracking-[0.18em]'
            : size === 'xl'
              ? 'text-3xl tracking-[0.22em] sm:text-4xl sm:tracking-[0.26em]'
              : size === 'lg'
                ? 'text-2xl tracking-[0.22em] sm:tracking-[0.25em]'
                : 'text-base tracking-[0.16em] sm:text-lg sm:tracking-[0.25em]'
        )}
        style={
          effectiveWordmarkTone === 'editorial'
            ? undefined
            : { fontFamily: 'var(--font-sans), sans-serif' }
        }
      >
        {brandWordmark}
      </span>

      {/* Sub-tagline */}
      <div className="mt-1 flex items-center gap-1.5 sm:gap-2">
        <span className={cn('h-[1px] w-3 sm:w-5', lineTone)} />
        <span
          className={cn(
            'uppercase font-medium',
            size === 'xl'
              ? 'text-[9px] tracking-[0.28em] sm:text-[10px]'
              : 'text-[7.5px] tracking-[0.16em] sm:text-[8px] sm:tracking-[0.22em]',
            light ? 'text-neutral-700' : 'text-neutral-200'
          )}
        >
          {brandSub}
        </span>
        <span className={cn('h-[1px] w-3 sm:w-5', lineTone)} />
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="group transition-opacity hover:opacity-90">
        {content}
      </Link>
    );
  }

  return content;
}
