import type {
  ExperienceMotionEffectsMap,
  ExperienceMotionEngineSettings,
  ExperienceSectionMotionConfig,
  ExperienceSectionRecord,
  LandingLayoutPreset,
  MotionEnginePresetId,
} from './types.ts';

export interface ApprovedMotionPresetDefinition {
  id: MotionEnginePresetId;
  name: string;
  badge: string;
  description: string;
  speed: ExperienceMotionEngineSettings['speed'];
  intensity: ExperienceMotionEngineSettings['intensity'];
  mobileFallbackStrategy: ExperienceMotionEngineSettings['mobileFallback']['strategy'];
  effects: ExperienceMotionEffectsMap;
}

export const APPROVED_MOTION_PRESETS: Readonly<
  Record<MotionEnginePresetId, ApprovedMotionPresetDefinition>
> = {
  'brielle-signature': {
    id: 'brielle-signature',
    name: 'Brielle Signature Cinema',
    badge: 'Flagship Balanced',
    description:
      'Editorial GSAP hero staging, subtle botanical ambient depth, selective Three.js mist and opt-in 3D bottle viewer, with mobile battery protection.',
    speed: 'normal',
    intensity: 'balanced',
    mobileFallbackStrategy: 'poster-only',
    effects: {
      cinematicHeroTransitions: true,
      heroBottleEntrance: true,
      smoothImageReveals: true,
      scrollReveals: true,
      parallaxDepth: true,
      floatingFruitElements: true,
      animatedGradients: true,
      ambient3dHero: true,
      interactive3dBottle: true,
      ctaMicrointeractions: true,
      smoothDesktopScroll: true,
      heroBackgroundVideo: true,
      showcaseVideos: true,
    },
  },
  'organic-vitality': {
    id: 'organic-vitality',
    name: 'Organic Botanical Vitality',
    badge: 'Expressive Craft',
    description:
      'Livelier floating citrus and mint foliage accents, vibrant aurora emerald gradients, responsive product parallax, and interactive 3D showcases.',
    speed: 'cinematic',
    intensity: 'expressive',
    mobileFallbackStrategy: 'mobile-video',
    effects: {
      cinematicHeroTransitions: true,
      heroBottleEntrance: true,
      smoothImageReveals: true,
      scrollReveals: true,
      parallaxDepth: true,
      floatingFruitElements: true,
      animatedGradients: true,
      ambient3dHero: true,
      interactive3dBottle: true,
      ctaMicrointeractions: true,
      smoothDesktopScroll: true,
      heroBackgroundVideo: true,
      showcaseVideos: true,
    },
  },
  'noir-editorial': {
    id: 'noir-editorial',
    name: 'Obsidian Noir Editorial',
    badge: 'Luxury Minimal',
    description:
      'Restrained slow transitions, understated typography reveals, crisp photography fades without heavy 3D particle overlays.',
    speed: 'slow',
    intensity: 'subtle',
    mobileFallbackStrategy: 'poster-only',
    effects: {
      cinematicHeroTransitions: true,
      heroBottleEntrance: true,
      smoothImageReveals: true,
      scrollReveals: true,
      parallaxDepth: false,
      floatingFruitElements: false,
      animatedGradients: true,
      ambient3dHero: false,
      interactive3dBottle: true,
      ctaMicrointeractions: true,
      smoothDesktopScroll: true,
      heroBackgroundVideo: false,
      showcaseVideos: true,
    },
  },
  'performance-lite': {
    id: 'performance-lite',
    name: 'Lightweight Performance',
    badge: 'Low Bandwidth',
    description:
      'Prioritizes Core Web Vitals and low mobile data consumption: crisp CSS fades and CTA states with WebGL and background videos disabled.',
    speed: 'fast',
    intensity: 'subtle',
    mobileFallbackStrategy: 'static-gradient',
    effects: {
      cinematicHeroTransitions: true,
      heroBottleEntrance: true,
      smoothImageReveals: true,
      scrollReveals: true,
      parallaxDepth: false,
      floatingFruitElements: false,
      animatedGradients: false,
      ambient3dHero: false,
      interactive3dBottle: false,
      ctaMicrointeractions: true,
      smoothDesktopScroll: false,
      heroBackgroundVideo: false,
      showcaseVideos: false,
    },
  },
  'static-accessible': {
    id: 'static-accessible',
    name: 'Static & Accessible',
    badge: 'Zero Non-Essential Motion',
    description:
      'Immediate static rendering for maximum cognitive comfort, zero parallax, zero 3D scenes, and instant poster frames.',
    speed: 'fast',
    intensity: 'off',
    mobileFallbackStrategy: 'poster-only',
    effects: {
      cinematicHeroTransitions: false,
      heroBottleEntrance: false,
      smoothImageReveals: false,
      scrollReveals: false,
      parallaxDepth: false,
      floatingFruitElements: false,
      animatedGradients: false,
      ambient3dHero: false,
      interactive3dBottle: false,
      ctaMicrointeractions: false,
      smoothDesktopScroll: false,
      heroBackgroundVideo: false,
      showcaseVideos: false,
    },
  },
};

export function getMotionSpeedMultiplier(
  speed: ExperienceMotionEngineSettings['speed'] = 'normal'
): number {
  if (speed === 'fast') return 0.72;
  if (speed === 'slow') return 1.35;
  if (speed === 'cinematic') return 1.6;
  return 1;
}

export const ENTRANCE_ANIMATIONS = [
  'none',
  'fade-up',
  'split-reveal',
  'zoom-soft',
  'slide-in',
] as const;

export const SCROLL_ANIMATIONS = [
  'none',
  'reveal-once',
  'scrub-float',
  'stagger-children',
] as const;

export const HOVER_EFFECTS = [
  'none',
  'spotlight-glow',
  'subtle-lift',
  'scale-media',
] as const;

export const TRANSITION_SPEEDS = ['fast', 'normal', 'slow', 'cinematic'] as const;

export const BACKGROUND_MOVEMENTS = [
  'static',
  'aurora-drift',
  'parallax-slow',
  'ken-burns',
] as const;

export const MEDIA_BEHAVIORS = [
  'static',
  'soft-float',
  'hover-zoom',
  'ambient-video',
] as const;

export const ANIMATION_INTENSITIES = [
  'off',
  'subtle',
  'balanced',
  'expressive',
] as const;

export const LANDING_LAYOUT_PRESET_IDS = [
  'premium-minimal',
  'cinematic-showcase',
  'fresh-natural',
  'editorial-luxury',
  'seasonal-campaign',
] as const;

export interface LandingLayoutPresetDefinition {
  id: LandingLayoutPreset;
  name: string;
  description: string;
  badge: string;
  heroAlign: 'centered' | 'split';
  heroBackgroundPreset:
    | 'obsidian-emerald'
    | 'pure-noir'
    | 'deep-forest'
    | 'warm-espresso'
    | 'festive-emerald';
  heroCustomBgFrom: string;
  heroCustomBgTo: string;
  backgroundEffect: 'aurora-botanical' | 'subtle-grid' | 'minimal-vignette' | 'none';
  decorativeGraphics: 'botanical-grid-and-halo' | 'soft-halo-only' | 'minimal-lines' | 'none';
  showCornerBadges: boolean;
  ctaVariant: 'green-gradient' | 'emerald-outline' | 'high-contrast';
  socialPresentation: 'compact-grid' | 'stacked' | 'pill-row';
  emailPresentation: 'outline-emerald' | 'ghost-minimal' | 'solid-dark';
  motionDefaults: Required<
    Pick<
      ExperienceSectionMotionConfig,
      | 'entranceAnimation'
      | 'scrollAnimation'
      | 'hoverEffect'
      | 'transitionSpeed'
      | 'backgroundMovement'
      | 'mediaBehavior'
      | 'intensity'
      | 'heroAtmosphere'
      | 'respectReducedMotion'
    >
  >;
}

export const LANDING_LAYOUT_PRESETS: Readonly<
  Record<LandingLayoutPreset, LandingLayoutPresetDefinition>
> = {
  'premium-minimal': {
    id: 'premium-minimal',
    name: 'Premium Minimal',
    description:
      'Refined centered composition with calm noir negative space, understated hairlines, and crisp emerald CTA focus.',
    badge: 'Clean Focus',
    heroAlign: 'centered',
    heroBackgroundPreset: 'pure-noir',
    heroCustomBgFrom: '#040605',
    heroCustomBgTo: '#09100b',
    backgroundEffect: 'minimal-vignette',
    decorativeGraphics: 'minimal-lines',
    showCornerBadges: false,
    ctaVariant: 'green-gradient',
    socialPresentation: 'pill-row',
    emailPresentation: 'ghost-minimal',
    motionDefaults: {
      entranceAnimation: 'fade-up',
      scrollAnimation: 'reveal-once',
      hoverEffect: 'subtle-lift',
      transitionSpeed: 'normal',
      backgroundMovement: 'static',
      mediaBehavior: 'static',
      intensity: 'subtle',
      heroAtmosphere: false,
      respectReducedMotion: true,
    },
  },
  'cinematic-showcase': {
    id: 'cinematic-showcase',
    name: 'Cinematic Product Showcase',
    description:
      'Flagship asymmetrical hero spotlight framing the BRIELLE trio bottles with aurora studio lighting and social proof badges.',
    badge: 'Flagship Default',
    heroAlign: 'split',
    heroBackgroundPreset: 'obsidian-emerald',
    heroCustomBgFrom: '#040805',
    heroCustomBgTo: '#0a1c10',
    backgroundEffect: 'aurora-botanical',
    decorativeGraphics: 'botanical-grid-and-halo',
    showCornerBadges: true,
    ctaVariant: 'green-gradient',
    socialPresentation: 'compact-grid',
    emailPresentation: 'outline-emerald',
    motionDefaults: {
      entranceAnimation: 'split-reveal',
      scrollAnimation: 'stagger-children',
      hoverEffect: 'spotlight-glow',
      transitionSpeed: 'cinematic',
      backgroundMovement: 'aurora-drift',
      mediaBehavior: 'soft-float',
      intensity: 'balanced',
      heroAtmosphere: true,
      respectReducedMotion: true,
    },
  },
  'fresh-natural': {
    id: 'fresh-natural',
    name: 'Fresh & Natural',
    description:
      'Lush forest-green botanical warmth celebrating raw Ghanaian fruit harvesting, glowing highlights, and energetic motion.',
    badge: 'Organic Craft',
    heroAlign: 'split',
    heroBackgroundPreset: 'deep-forest',
    heroCustomBgFrom: '#051109',
    heroCustomBgTo: '#0f2817',
    backgroundEffect: 'aurora-botanical',
    decorativeGraphics: 'soft-halo-only',
    showCornerBadges: true,
    ctaVariant: 'green-gradient',
    socialPresentation: 'compact-grid',
    emailPresentation: 'outline-emerald',
    motionDefaults: {
      entranceAnimation: 'zoom-soft',
      scrollAnimation: 'scrub-float',
      hoverEffect: 'scale-media',
      transitionSpeed: 'normal',
      backgroundMovement: 'aurora-drift',
      mediaBehavior: 'hover-zoom',
      intensity: 'expressive',
      heroAtmosphere: true,
      respectReducedMotion: true,
    },
  },
  'editorial-luxury': {
    id: 'editorial-luxury',
    name: 'Editorial Luxury',
    description:
      'Magazine-grade serif hierarchy over warm deep espresso noir with restrained slow transitions and stacked concierge sign-in.',
    badge: 'Editorial',
    heroAlign: 'centered',
    heroBackgroundPreset: 'warm-espresso',
    heroCustomBgFrom: '#060605',
    heroCustomBgTo: '#12150e',
    backgroundEffect: 'subtle-grid',
    decorativeGraphics: 'minimal-lines',
    showCornerBadges: false,
    ctaVariant: 'high-contrast',
    socialPresentation: 'stacked',
    emailPresentation: 'solid-dark',
    motionDefaults: {
      entranceAnimation: 'fade-up',
      scrollAnimation: 'reveal-once',
      hoverEffect: 'subtle-lift',
      transitionSpeed: 'slow',
      backgroundMovement: 'parallax-slow',
      mediaBehavior: 'soft-float',
      intensity: 'subtle',
      heroAtmosphere: false,
      respectReducedMotion: true,
    },
  },
  'seasonal-campaign': {
    id: 'seasonal-campaign',
    name: 'Seasonal Campaign',
    description:
      'Festive box launch framing with high-impact promotional halo, gift-box priority CTA, and expressive kinetic staging.',
    badge: 'Seasonal Drop',
    heroAlign: 'split',
    heroBackgroundPreset: 'festive-emerald',
    heroCustomBgFrom: '#050b07',
    heroCustomBgTo: '#142613',
    backgroundEffect: 'aurora-botanical',
    decorativeGraphics: 'botanical-grid-and-halo',
    showCornerBadges: true,
    ctaVariant: 'green-gradient',
    socialPresentation: 'pill-row',
    emailPresentation: 'outline-emerald',
    motionDefaults: {
      entranceAnimation: 'slide-in',
      scrollAnimation: 'stagger-children',
      hoverEffect: 'spotlight-glow',
      transitionSpeed: 'fast',
      backgroundMovement: 'aurora-drift',
      mediaBehavior: 'hover-zoom',
      intensity: 'expressive',
      heroAtmosphere: true,
      respectReducedMotion: true,
    },
  },
};

export function resolveTransitionDurationMs(
  speed: ExperienceSectionMotionConfig['transitionSpeed'] = 'normal',
  intensity: ExperienceSectionMotionConfig['intensity'] = 'balanced',
  respectReducedMotion = true,
  prefersReducedMotion = false
): number {
  if (intensity === 'off' || (respectReducedMotion && prefersReducedMotion)) {
    return 0;
  }
  const base =
    speed === 'fast'
      ? 220
      : speed === 'slow'
        ? 680
        : speed === 'cinematic'
          ? 900
          : 420;
  const multiplier = intensity === 'subtle' ? 0.75 : intensity === 'expressive' ? 1.15 : 1;
  return Math.round(base * multiplier);
}

/**
 * Applies a curated layout preset to a page's section stack without wiping
 * custom copy, media URLs, or product selections.
 */
export function applyLayoutPresetToSections(
  presetId: LandingLayoutPreset,
  sections: ExperienceSectionRecord[]
): ExperienceSectionRecord[] {
  const preset = LANDING_LAYOUT_PRESETS[presetId];
  return sections.map((sec) => {
    if (sec.sectionType === 'hero') {
      return {
        ...sec,
        content: {
          ...sec.content,
          heroAlign: preset.heroAlign,
          heroBackgroundPreset: preset.heroBackgroundPreset,
          heroCustomBgFrom: preset.heroCustomBgFrom,
          heroCustomBgTo: preset.heroCustomBgTo,
          backgroundEffect: preset.backgroundEffect,
          decorativeGraphics: preset.decorativeGraphics,
          showCornerBadges: preset.showCornerBadges,
          ctaVariant: preset.ctaVariant,
          socialPresentation: preset.socialPresentation,
          emailPresentation: preset.emailPresentation,
        },
        motionConfig: {
          ...sec.motionConfig,
          ...preset.motionDefaults,
        },
      };
    }

    return {
      ...sec,
      motionConfig: {
        ...sec.motionConfig,
        transitionSpeed: preset.motionDefaults.transitionSpeed,
        intensity: preset.motionDefaults.intensity,
        hoverEffect: preset.motionDefaults.hoverEffect,
        respectReducedMotion: true,
      },
    };
  });
}
