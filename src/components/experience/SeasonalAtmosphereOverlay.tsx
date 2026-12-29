'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import type { ExperienceThemeRecord } from '@/lib/experience/types';

interface SeasonalAtmosphereOverlayProps {
  theme: ExperienceThemeRecord;
}

const EXCLUDED_PREFIXES = ['/checkout', '/admin', '/orders', '/login', '/auth'];

/**
 * Lightweight, non-blocking seasonal visual accent layer.
 * - Never mounts on checkout, login, order tracking, or admin screens.
 * - Respects prefers-reduced-motion and effectIntensity='off'.
 * - Strictly pointer-events-none and aria-hidden so readability & forms stay crisp.
 */
export function SeasonalAtmosphereOverlay({ theme }: SeasonalAtmosphereOverlayProps) {
  const pathname = usePathname() ?? '/';
  const [reducedMotion, setReducedMotion] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mql.matches);
    sync();
    mql.addEventListener('change', sync);
    return () => mql.removeEventListener('change', sync);
  }, []);

  if (EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  const sc = theme.seasonalConfig;
  if (
    !sc ||
    sc.effectIntensity === 'off' ||
    (sc.decorativeEffect === 'none' && sc.backgroundGraphic === 'none')
  ) {
    return null;
  }

  const opacity = sc.effectIntensity === 'balanced' ? 0.34 : 0.2;
  const accent = theme.tokens.accentColor || '#84cc16';
  const bright = theme.tokens.accentBright || '#a3e635';
  const glow = theme.tokens.glowColor || 'rgba(132, 204, 22, 0.24)';

  return (
    <div
      aria-hidden="true"
      data-testid="seasonal-atmosphere-overlay"
      data-effect={sc.decorativeEffect}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{ opacity }}
    >
      {/* Background Graphic Wash */}
      {sc.backgroundGraphic === 'botanical-grid' && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(${glow} 1px, transparent 1px)`,
            backgroundSize: '36px 36px',
          }}
        />
      )}

      {sc.backgroundGraphic === 'radial-halo' && (
        <div
          className="absolute -top-36 left-1/2 h-[460px] w-[760px] -translate-x-1/2 rounded-full blur-[120px]"
          style={{
            background: `radial-gradient(circle, ${glow}, transparent 70%)`,
          }}
        />
      )}

      {sc.backgroundGraphic === 'gold-shimmer' && (
        <div
          className="absolute inset-x-0 top-0 h-[420px]"
          style={{
            background: `linear-gradient(180deg, ${glow} 0%, transparent 75%)`,
          }}
        />
      )}

      {sc.backgroundGraphic === 'frost-mist' && (
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 20% 15%, rgba(255,255,255,0.08), transparent 45%), radial-gradient(circle at 80% 25%, ${glow}, transparent 55%)`,
          }}
        />
      )}

      {sc.backgroundGraphic === 'ribbon-streak' && (
        <div
          className="absolute -right-24 top-16 h-64 w-[520px] rotate-[-12deg] blur-[90px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${glow}, transparent)`,
          }}
        />
      )}

      {sc.backgroundGraphic === 'floral-bloom' && (
        <div
          className="absolute -bottom-24 left-12 h-80 w-80 rounded-full blur-[110px]"
          style={{ background: glow }}
        />
      )}

      {/* Subtle Decorative Accents */}
      {sc.decorativeEffect !== 'none' && !reducedMotion && (
        <>
          <span
            className="absolute left-[10%] top-[18%] h-2.5 w-2.5 rounded-full blur-[1px]"
            style={{ backgroundColor: bright }}
          />
          <span
            className="absolute right-[14%] top-[24%] h-2 w-2 rounded-full blur-[1px]"
            style={{ backgroundColor: accent }}
          />
          <span
            className="absolute left-[22%] top-[68%] h-2 w-2 rounded-full blur-[1px]"
            style={{ backgroundColor: accent }}
          />
          <span
            className="absolute right-[20%] top-[74%] h-3 w-3 rounded-full blur-[1px]"
            style={{ backgroundColor: bright }}
          />
        </>
      )}
    </div>
  );
}
