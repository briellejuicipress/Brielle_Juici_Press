'use client';

import * as React from 'react';

let cachedWebGLSupport: boolean | null = null;

interface NavigatorWithCapabilities extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
    addEventListener?: (type: string, listener: () => void) => void;
    removeEventListener?: (type: string, listener: () => void) => void;
  };
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isSaveDataOrSlowNetwork(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithCapabilities;
  if (nav.connection?.saveData) return true;
  const eff = nav.connection?.effectiveType;
  return eff === '2g' || eff === 'slow-2g';
}

/**
 * Identifies constrained mobile devices or user data-saver modes so GPU-heavy
 * effects cleanly degrade to crisp static styling without slowing down commerce flows.
 */
export function isLowPowerDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (isSaveDataOrSlowNetwork()) return true;
  const nav = navigator as NavigatorWithCapabilities;
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return true;
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 2) return true;
  return false;
}

export function supportsWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  try {
    const canvas = document.createElement('canvas');
    cachedWebGLSupport = Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    cachedWebGLSupport = false;
  }
  return cachedWebGLSupport;
}

export function shouldEnable3D(): boolean {
  return !prefersReducedMotion() && !isLowPowerDevice() && supportsWebGL();
}

export interface DeviceMotionCapabilities {
  ready: boolean;
  reducedMotion: boolean;
  lowPower: boolean;
  saveData: boolean;
  isMobileViewport: boolean;
  webGL: boolean;
}

export function useDeviceCapabilities(): DeviceMotionCapabilities {
  const [caps, setCaps] = React.useState<DeviceMotionCapabilities>({
    ready: false,
    reducedMotion: false,
    lowPower: false,
    saveData: false,
    isMobileViewport: false,
    webGL: false,
  });

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobileQuery = window.matchMedia('(max-width: 767px)');

    const sync = () => {
      setCaps({
        ready: true,
        reducedMotion: motionQuery.matches,
        lowPower: isLowPowerDevice(),
        saveData: isSaveDataOrSlowNetwork(),
        isMobileViewport: mobileQuery.matches,
        webGL: supportsWebGL(),
      });
    };

    sync();
    motionQuery.addEventListener('change', sync);
    mobileQuery.addEventListener('change', sync);
    const nav = navigator as NavigatorWithCapabilities;
    nav.connection?.addEventListener?.('change', sync);

    return () => {
      motionQuery.removeEventListener('change', sync);
      mobileQuery.removeEventListener('change', sync);
      nav.connection?.removeEventListener?.('change', sync);
    };
  }, []);

  return caps;
}
