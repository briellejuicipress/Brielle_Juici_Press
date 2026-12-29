'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { DEFAULT_MOTION_ENGINE_SETTINGS } from '@/lib/experience/defaults';
import { getMotionSpeedMultiplier } from '@/lib/experience/presets';
import type { ExperienceMotionEngineSettings } from '@/lib/experience/types';
import { useDeviceCapabilities, type DeviceMotionCapabilities } from '@/lib/motion/capabilities';

interface MotionEngineContextValue {
  settings: ExperienceMotionEngineSettings;
  capabilities: DeviceMotionCapabilities;
  speedScale: number;
  intensity: ExperienceMotionEngineSettings['intensity'];
  canAnimate: boolean;
  canAnimateHero: boolean;
  canAnimateBottleEntrance: boolean;
  canRevealImages: boolean;
  canScrollReveal: boolean;
  canParallax: boolean;
  canFloatBotanicals: boolean;
  canAnimateGradients: boolean;
  canPlayHero3D: boolean;
  canPlayBottle3D: boolean;
  canUseCtaMicro: boolean;
  canUseSmoothDesktopScroll: boolean;
  canPlayHeroVideo: boolean;
  canPlayShowcaseVideo: boolean;
  setLiveSettings: (next: ExperienceMotionEngineSettings) => void;
}

const MotionEngineContext = React.createContext<MotionEngineContextValue | null>(null);

export function MotionEngineProvider({
  children,
  initialSettings,
}: {
  children: React.ReactNode;
  initialSettings?: ExperienceMotionEngineSettings;
}) {
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith('/admin');
  const [fetchedSettings, setFetchedSettings] =
    React.useState<ExperienceMotionEngineSettings>(
      initialSettings ?? DEFAULT_MOTION_ENGINE_SETTINGS
    );
  const capabilities = useDeviceCapabilities();

  const settings = initialSettings ?? fetchedSettings;

  React.useEffect(() => {
    if (isAdminRoute || initialSettings || pathname === '/') return;
    let cancelled = false;
    fetch('/api/experience?route=/', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { experience?: { motionSettings?: ExperienceMotionEngineSettings } } | null) => {
        if (cancelled || !body?.experience?.motionSettings) return;
        setFetchedSettings(body.experience.motionSettings);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [initialSettings, isAdminRoute, pathname]);

  const value = React.useMemo<MotionEngineContextValue>(() => {
    const reducedBlocked =
      (settings.respectReducedMotion && capabilities.reducedMotion) ||
      settings.intensity === 'off';
    const powerBlocked =
      settings.respectLowBandwidthAndBattery && capabilities.lowPower;
    const isMobile = capabilities.isMobileViewport;
    const ef = settings.effects;

    const canAnimate = !reducedBlocked;
    const canPlayHero3D =
      canAnimate &&
      ef.ambient3dHero &&
      capabilities.webGL &&
      !powerBlocked &&
      !(isMobile && settings.mobileFallback.disable3dOnMobile);

    const canPlayBottle3D =
      canAnimate &&
      ef.interactive3dBottle &&
      capabilities.webGL &&
      !powerBlocked;

    const canPlayHeroVideo =
      canAnimate &&
      ef.heroBackgroundVideo &&
      !powerBlocked &&
      !(isMobile && settings.mobileFallback.strategy !== 'mobile-video');

    const canPlayShowcaseVideo =
      !reducedBlocked &&
      ef.showcaseVideos &&
      !(settings.respectLowBandwidthAndBattery && capabilities.saveData);

    return {
      settings,
      capabilities,
      speedScale: reducedBlocked ? 0 : getMotionSpeedMultiplier(settings.speed),
      intensity: reducedBlocked ? 'off' : settings.intensity,
      canAnimate,
      canAnimateHero: canAnimate && ef.cinematicHeroTransitions,
      canAnimateBottleEntrance: canAnimate && ef.heroBottleEntrance && !powerBlocked,
      canRevealImages: canAnimate && ef.smoothImageReveals,
      canScrollReveal: canAnimate && ef.scrollReveals,
      canParallax:
        canAnimate &&
        ef.parallaxDepth &&
        !powerBlocked &&
        !(isMobile && settings.mobileFallback.disableParallaxOnMobile),
      canFloatBotanicals:
        canAnimate &&
        ef.floatingFruitElements &&
        !powerBlocked &&
        !(isMobile && settings.mobileFallback.disableFloatingFruitOnMobile),
      canAnimateGradients: canAnimate && ef.animatedGradients && !powerBlocked,
      canPlayHero3D,
      canPlayBottle3D,
      canUseCtaMicro: canAnimate && ef.ctaMicrointeractions,
      canUseSmoothDesktopScroll: canAnimate && ef.smoothDesktopScroll && !isMobile,
      canPlayHeroVideo,
      canPlayShowcaseVideo,
      setLiveSettings: setFetchedSettings,
    };
  }, [capabilities, settings]);

  return (
    <MotionEngineContext.Provider value={value}>
      <div
        className="contents"
        style={
          {
            '--brielle-motion-scale': String(value.speedScale || 0),
          } as React.CSSProperties
        }
      >
        {children}
      </div>
    </MotionEngineContext.Provider>
  );
}

export function useMotionEngine(): MotionEngineContextValue {
  const ctx = React.useContext(MotionEngineContext);
  const capabilities = useDeviceCapabilities();

  return React.useMemo<MotionEngineContextValue>(() => {
    if (ctx) return ctx;
    const blocked = capabilities.reducedMotion;
    const low = capabilities.lowPower;
    return {
      settings: DEFAULT_MOTION_ENGINE_SETTINGS,
      capabilities,
      speedScale: blocked ? 0 : 1,
      intensity: blocked ? 'off' : DEFAULT_MOTION_ENGINE_SETTINGS.intensity,
      canAnimate: !blocked,
      canAnimateHero: !blocked,
      canAnimateBottleEntrance: !blocked && !low,
      canRevealImages: !blocked,
      canScrollReveal: !blocked,
      canParallax: !blocked && !low && !capabilities.isMobileViewport,
      canFloatBotanicals: !blocked && !low,
      canAnimateGradients: !blocked && !low,
      canPlayHero3D: !blocked && !low && capabilities.webGL && !capabilities.isMobileViewport,
      canPlayBottle3D: !blocked && !low && capabilities.webGL,
      canUseCtaMicro: !blocked,
      canUseSmoothDesktopScroll: !blocked && !capabilities.isMobileViewport,
      canPlayHeroVideo: !blocked && !low && !capabilities.isMobileViewport,
      canPlayShowcaseVideo: !blocked && !capabilities.saveData,
      setLiveSettings: () => undefined,
    };
  }, [capabilities, ctx]);
}
