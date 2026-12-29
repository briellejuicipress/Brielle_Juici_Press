import type {
  ExperienceCampaignRecord,
  ExperienceThemeCategory,
  ExperienceThemePriorityTier,
  ExperienceThemeRecord,
  ExperienceThemeSeasonalConfig,
  ExperienceThemeTokens,
} from './types.ts';
import { isWithinPublicationWindow } from './workflow.ts';

export const THEME_CATEGORY_LABELS: Record<ExperienceThemeCategory, string> = {
  brand_default: 'Global Brand Identity',
  public_holiday: 'Public Holidays',
  festive_holiday: 'Festive Holidays',
  commercial_event: 'Commercial Events',
  brand_event: 'Brand Events & Drops',
  custom_event: 'Custom Event',
};

export interface EventThemeStarter {
  id: string;
  name: string;
  themeCategory: ExperienceThemeCategory;
  eventName: string;
  seasonTag: string;
  description: string;
  priorityOrder: number;
  tokens: ExperienceThemeTokens;
  seasonalConfig: ExperienceThemeSeasonalConfig;
}

/**
 * Curated starter palettes spanning Public Holidays, Festive Holidays,
 * Commercial Events, and Brand Events — administrators can also create any custom event.
 */
export const EVENT_THEME_STARTERS: readonly EventThemeStarter[] = [
  {
    id: 'new-years-glow',
    name: "New Year's Luminous Refresh",
    themeCategory: 'public_holiday',
    eventName: "New Year's Day",
    seasonTag: 'new-year',
    description:
      'Crisp obsidian & champagne-lime palette for fresh annual cleanse & celebration boxes.',
    priorityOrder: 120,
    tokens: {
      backgroundColor: '#040806',
      surfaceColor: '#0a140e',
      surfaceElevated: '#102016',
      accentColor: '#eab308',
      accentBright: '#bef264',
      ctaFrom: '#bef264',
      ctaTo: '#84cc16',
      ctaText: '#041106',
      textPrimary: '#ffffff',
      textMuted: '#cbd5e1',
      borderColor: 'rgba(190, 242, 100, 0.28)',
      glowColor: 'rgba(234, 179, 8, 0.24)',
      headingFont: 'cormorant',
      bodyFont: 'inter',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: 'BRIELLE New Year cold-pressed juice collection',
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'gold-shimmer',
      decorativeEffect: 'new-year-sparkles',
      effectIntensity: 'subtle',
      productPresentationStyle: 'luxury-gold-rim',
      ctaShape: 'pill',
      ctaLabelOverride: 'Start Fresh',
      bannerEnabled: true,
      bannerEyebrow: 'Happy New Year',
      bannerHeadline: 'Kickstart your New Year ritual with 100% cold-pressed clarity boxes',
      bannerCtaLabel: 'Shop Cleanse Boxes',
      bannerCtaHref: '/menu',
      illustrationStyle: 'starburst-gold',
    },
  },
  {
    id: 'ghana-independence-edition',
    name: 'Ghana Independence Heritage',
    themeCategory: 'public_holiday',
    eventName: 'Independence Day',
    seasonTag: 'independence-day',
    description:
      'Black, deep harvest emerald, and warm Ghanaian heritage gold accents honoring local fruit growers.',
    priorityOrder: 110,
    tokens: {
      backgroundColor: '#050806',
      surfaceColor: '#0b150e',
      surfaceElevated: '#132418',
      accentColor: '#facc15',
      accentBright: '#a3e635',
      ctaFrom: '#a3e635',
      ctaTo: '#65a30d',
      ctaText: '#041106',
      textPrimary: '#ffffff',
      textMuted: '#d4d4d8',
      borderColor: 'rgba(250, 204, 21, 0.28)',
      glowColor: 'rgba(132, 204, 22, 0.26)',
      headingFont: 'cormorant',
      bodyFont: 'inter',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: 'BRIELLE Ghana Independence cold-pressed harvest',
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'radial-halo',
      decorativeEffect: 'custom-shimmer',
      effectIntensity: 'subtle',
      productPresentationStyle: 'luxury-gold-rim',
      ctaShape: 'pill',
      ctaLabelOverride: 'Taste Local Harvest',
      bannerEnabled: true,
      bannerEyebrow: 'Heritage Harvest Edition',
      bannerHeadline: 'Celebrating 100% locally sourced Ghanaian fruits pressed cold in Accra',
      bannerCtaLabel: 'Explore Ghana Harvest',
      bannerCtaHref: '/menu',
      illustrationStyle: 'ghana-star-accent',
    },
  },
  {
    id: 'easter-botanical-bloom',
    name: 'Easter Harvest Bloom',
    themeCategory: 'public_holiday',
    eventName: 'Easter Holiday',
    seasonTag: 'easter',
    description: 'Fresh sunlit lime & botanical leaf glow tailored for Easter brunch bundles.',
    priorityOrder: 130,
    tokens: {
      backgroundColor: '#060a07',
      surfaceColor: '#0d1911',
      surfaceElevated: '#15291c',
      accentColor: '#4ade80',
      accentBright: '#bef264',
      ctaFrom: '#bef264',
      ctaTo: '#65a30d',
      ctaText: '#041106',
      textPrimary: '#ffffff',
      textMuted: '#cbd5e1',
      borderColor: 'rgba(74, 222, 128, 0.28)',
      glowColor: 'rgba(190, 242, 100, 0.24)',
      headingFont: 'cormorant',
      bodyFont: 'inter',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: 'BRIELLE Easter family juice bundles',
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'floral-bloom',
      decorativeEffect: 'easter-botanicals',
      effectIntensity: 'subtle',
      productPresentationStyle: 'botanical-soft',
      ctaShape: 'pill',
      ctaLabelOverride: '',
      bannerEnabled: true,
      bannerEyebrow: 'Easter Family Table',
      bannerHeadline: 'Chilled cold-pressed crates for Easter gatherings across Accra',
      bannerCtaLabel: 'Order Easter Bundles',
      bannerCtaHref: '/menu',
      illustrationStyle: 'easter-blossom',
    },
  },
  {
    id: 'christmas-royal-festive',
    name: 'Christmas Royal Emerald & Gold',
    themeCategory: 'festive_holiday',
    eventName: 'Christmas',
    seasonTag: 'christmas',
    description:
      'Rich holiday emerald obsidian paired with festive berry-red & warm gold rim lighting for gift boxes.',
    priorityOrder: 90,
    tokens: {
      backgroundColor: '#050806',
      surfaceColor: '#0b1810',
      surfaceElevated: '#14261a',
      accentColor: '#f59e0b',
      accentBright: '#a3e635',
      ctaFrom: '#a3e635',
      ctaTo: '#65a30d',
      ctaText: '#041106',
      textPrimary: '#ffffff',
      textMuted: '#d6d3d1',
      borderColor: 'rgba(245, 158, 11, 0.30)',
      glowColor: 'rgba(245, 158, 11, 0.22)',
      headingFont: 'cormorant',
      bodyFont: 'inter',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: 'BRIELLE Christmas festive cold-pressed gift boxes',
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'frost-mist',
      decorativeEffect: 'christmas-glow',
      effectIntensity: 'subtle',
      productPresentationStyle: 'festive-framed',
      ctaShape: 'pill',
      ctaLabelOverride: 'Gift Festive Boxes',
      bannerEnabled: true,
      bannerEyebrow: 'Christmas Collection',
      bannerHeadline: 'Complimentary chilled Accra delivery on Royal, Golden & Festive Gift Boxes',
      bannerCtaLabel: 'Explore Gift Boxes',
      bannerCtaHref: '/menu',
      illustrationStyle: 'holly-botanical',
    },
  },
  {
    id: 'valentines-velvet-rose',
    name: "Valentine's Velvet Botanical",
    themeCategory: 'festive_holiday',
    eventName: "Valentine's Day",
    seasonTag: 'valentines',
    description: 'Deep plum-obsidian & hibiscus watermelon accents designed for couples wellness packs.',
    priorityOrder: 100,
    tokens: {
      backgroundColor: '#090407',
      surfaceColor: '#160910',
      surfaceElevated: '#230e19',
      accentColor: '#fb7185',
      accentBright: '#fda4af',
      ctaFrom: '#a3e635',
      ctaTo: '#65a30d',
      ctaText: '#041106',
      textPrimary: '#ffffff',
      textMuted: '#e2d4dc',
      borderColor: 'rgba(251, 113, 133, 0.30)',
      glowColor: 'rgba(251, 113, 133, 0.22)',
      headingFont: 'cormorant',
      bodyFont: 'inter',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: 'BRIELLE Watermelon Bliss and Valentine cold-pressed duo',
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'radial-halo',
      decorativeEffect: 'valentine-petals',
      effectIntensity: 'subtle',
      productPresentationStyle: 'festive-framed',
      ctaShape: 'pill',
      ctaLabelOverride: 'Gift Pure Wellness',
      bannerEnabled: true,
      bannerEyebrow: "Valentine's Pairing",
      bannerHeadline: 'Share 100% pure cold-pressed watermelon & hibiscus love in Accra',
      bannerCtaLabel: 'Shop Valentine Packs',
      bannerCtaHref: '/menu',
      illustrationStyle: 'hearts-prism',
    },
  },
  {
    id: 'mothers-day-garden',
    name: "Mother's Day Sunlit Wellness",
    themeCategory: 'festive_holiday',
    eventName: "Mother's Day",
    seasonTag: 'mothers-day',
    description: 'Warm emerald & honey-gold floral accents celebrating mothers with pure nutrition.',
    priorityOrder: 140,
    tokens: {
      backgroundColor: '#050806',
      surfaceColor: '#0c1510',
      surfaceElevated: '#132419',
      accentColor: '#f472b6',
      accentBright: '#bef264',
      ctaFrom: '#bef264',
      ctaTo: '#65a30d',
      ctaText: '#041106',
      textPrimary: '#ffffff',
      textMuted: '#d4d4d8',
      borderColor: 'rgba(244, 114, 182, 0.26)',
      glowColor: 'rgba(132, 204, 22, 0.22)',
      headingFont: 'cormorant',
      bodyFont: 'inter',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: "BRIELLE Mother's Day wellness gift box",
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'floral-bloom',
      decorativeEffect: 'easter-botanicals',
      effectIntensity: 'subtle',
      productPresentationStyle: 'botanical-soft',
      ctaShape: 'pill',
      ctaLabelOverride: 'Gift Mum Pure Juice',
      bannerEnabled: true,
      bannerEyebrow: "Mother's Day Edition",
      bannerHeadline: 'Treat Mum to cold-pressed soursop, pineapple ginger & golden wellness boxes',
      bannerCtaLabel: "Explore Mother's Gifts",
      bannerCtaHref: '/menu',
      illustrationStyle: 'easter-blossom',
    },
  },
  {
    id: 'fathers-day-craft',
    name: "Father's Day Bold Ginger Noir",
    themeCategory: 'festive_holiday',
    eventName: "Father's Day",
    seasonTag: 'fathers-day',
    description: 'Architectural charcoal obsidian paired with bold citrus-lime vitality accents.',
    priorityOrder: 145,
    tokens: {
      backgroundColor: '#040607',
      surfaceColor: '#0a0f12',
      surfaceElevated: '#121b20',
      accentColor: '#84cc16',
      accentBright: '#bef264',
      ctaFrom: '#a3e635',
      ctaTo: '#65a30d',
      ctaText: '#041106',
      textPrimary: '#ffffff',
      textMuted: '#cbd5e1',
      borderColor: 'rgba(132, 204, 22, 0.28)',
      glowColor: 'rgba(132, 204, 22, 0.22)',
      headingFont: 'cormorant',
      bodyFont: 'inter',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: "BRIELLE Father's Day ginger & citrus cold-pressed pack",
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'botanical-grid',
      decorativeEffect: 'custom-shimmer',
      effectIntensity: 'subtle',
      productPresentationStyle: 'flagship-dark',
      ctaShape: 'rounded',
      ctaLabelOverride: '',
      bannerEnabled: true,
      bannerEyebrow: "Father's Day Power Pack",
      bannerHeadline: 'Bold cold-pressed ginger & citrus hydration crates pressed for Dads',
      bannerCtaLabel: 'Shop Power Crates',
      bannerCtaHref: '/menu',
      illustrationStyle: 'none',
    },
  },
  {
    id: 'black-friday-drop',
    name: 'Black Friday Electric Lime',
    themeCategory: 'commercial_event',
    eventName: 'Black Friday & Cyber Monday',
    seasonTag: 'black-friday',
    description: 'Ultra-crisp obsidian canvas with high-contrast electric lime conversion banners.',
    priorityOrder: 70,
    tokens: {
      backgroundColor: '#020203',
      surfaceColor: '#09090d',
      surfaceElevated: '#13131b',
      accentColor: '#a3e635',
      accentBright: '#d9f99d',
      ctaFrom: '#bef264',
      ctaTo: '#65a30d',
      ctaText: '#020803',
      textPrimary: '#ffffff',
      textMuted: '#d4d4d8',
      borderColor: 'rgba(163, 230, 53, 0.36)',
      glowColor: 'rgba(163, 230, 53, 0.28)',
      headingFont: 'inter',
      bodyFont: 'inter',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: 'BRIELLE Black Friday multi-pack juice bundles',
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'ribbon-streak',
      decorativeEffect: 'black-friday-stripe',
      effectIntensity: 'subtle',
      productPresentationStyle: 'high-contrast-sale',
      ctaShape: 'sharp',
      ctaLabelOverride: 'Claim Event Bundles',
      bannerEnabled: true,
      bannerEyebrow: 'Black Friday Press Event',
      bannerHeadline: 'Limited-window value crates & free chilled Accra delivery over GH₵ 150',
      bannerCtaLabel: 'Shop Event Crates',
      bannerCtaHref: '/menu',
      illustrationStyle: 'black-friday-seal',
    },
  },
  {
    id: 'cyber-monday-flash',
    name: 'Cyber Monday Digital Drop',
    themeCategory: 'commercial_event',
    eventName: 'Cyber Monday',
    seasonTag: 'cyber-monday',
    description:
      'High-clarity electric lime & cool obsidian aesthetic tailored for online-only Cyber Monday multi-pack deals.',
    priorityOrder: 94,
    tokens: {
      backgroundColor: '#04070a',
      surfaceColor: '#09121a',
      surfaceElevated: '#0f1f2b',
      accentColor: '#38bdf8',
      accentBright: '#bef264',
      ctaFrom: '#bef264',
      ctaTo: '#22c55e',
      ctaText: '#031208',
      textPrimary: '#ffffff',
      textMuted: '#cbd5e1',
      borderColor: 'rgba(56, 189, 248, 0.28)',
      glowColor: 'rgba(190, 242, 100, 0.24)',
      headingFont: 'inter',
      bodyFont: 'plus_jakarta',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: 'BRIELLE Cyber Monday cold-pressed juice packs',
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'ribbon-streak',
      decorativeEffect: 'black-friday-stripe',
      effectIntensity: 'subtle',
      productPresentationStyle: 'high-contrast-sale',
      ctaShape: 'sharp',
      ctaLabelOverride: 'Order Online Drop',
      bannerEnabled: true,
      bannerEyebrow: 'Cyber Monday Online Exclusive',
      bannerHeadline: 'Extended cold-pressed bundle pricing — order online for same-day chilled Accra dispatch',
      bannerCtaLabel: 'Shop Cyber Bundles',
      bannerCtaHref: '/menu',
      illustrationStyle: 'black-friday-seal',
    },
  },
  {
    id: 'farmers-day-heritage',
    name: "Ghana Farmers' Day Harvest",
    themeCategory: 'public_holiday',
    eventName: "Farmers' Day",
    seasonTag: 'farmers-day',
    description:
      'Warm harvest gold and deep rainforest emerald palette honoring Ghanaian orchard & farm partners.',
    priorityOrder: 105,
    tokens: {
      backgroundColor: '#050806',
      surfaceColor: '#0b140d',
      surfaceElevated: '#132116',
      accentColor: '#eab308',
      accentBright: '#a3e635',
      ctaFrom: '#a3e635',
      ctaTo: '#65a30d',
      ctaText: '#041106',
      textPrimary: '#ffffff',
      textMuted: '#d4d4d8',
      borderColor: 'rgba(234, 179, 8, 0.28)',
      glowColor: 'rgba(132, 204, 22, 0.24)',
      headingFont: 'cormorant',
      bodyFont: 'inter',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: 'Fresh Ghanaian pineapples, mangoes, and ginger for BRIELLE Juici Press',
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'botanical-grid',
      decorativeEffect: 'easter-botanicals',
      effectIntensity: 'subtle',
      productPresentationStyle: 'botanical-soft',
      ctaShape: 'pill',
      ctaLabelOverride: 'Taste Local Harvest',
      bannerEnabled: true,
      bannerEyebrow: "Happy Farmers' Day Ghana",
      bannerHeadline: '100% locally sourced Ghanaian tropical produce cold-pressed fresh in Accra',
      bannerCtaLabel: 'Explore Blends',
      bannerCtaHref: '/menu',
      illustrationStyle: 'ghana-star-accent',
    },
  },
  {
    id: 'product-launch-premiere',
    name: 'New Blend Premiere Launch',
    themeCategory: 'brand_event',
    eventName: 'Product Launch',
    seasonTag: 'product-launch',
    description:
      'Focused botanical spotlight theme highlighting a newly cold-pressed seasonal flavor drop.',
    priorityOrder: 86,
    tokens: {
      backgroundColor: '#040907',
      surfaceColor: '#091611',
      surfaceElevated: '#11261c',
      accentColor: '#34d399',
      accentBright: '#bef264',
      ctaFrom: '#bef264',
      ctaTo: '#16a34a',
      ctaText: '#031208',
      textPrimary: '#ffffff',
      textMuted: '#cbd5e1',
      borderColor: 'rgba(52, 211, 153, 0.30)',
      glowColor: 'rgba(52, 211, 153, 0.28)',
      headingFont: 'cormorant',
      bodyFont: 'plus_jakarta',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: 'New BRIELLE cold-pressed juice flavor release',
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'radial-halo',
      decorativeEffect: 'custom-shimmer',
      effectIntensity: 'subtle',
      productPresentationStyle: 'festive-framed',
      ctaShape: 'pill',
      ctaLabelOverride: 'Try New Release',
      bannerEnabled: true,
      bannerEyebrow: 'Limited Small-Batch Release',
      bannerHeadline: 'Discover our newest raw cold-pressed creation — pressed daily with zero added sugar',
      bannerCtaLabel: 'Explore New Flavor',
      bannerCtaHref: '/menu',
      illustrationStyle: 'starburst-gold',
    },
  },
  {
    id: 'brielle-anniversary-edition',
    name: 'BRIELLE Anniversary Reserve',
    themeCategory: 'brand_event',
    eventName: 'BRIELLE Anniversary',
    seasonTag: 'anniversary',
    description:
      'Signature deep emerald & reserve gold celebratory theme for BRIELLE brand milestones & launches.',
    priorityOrder: 80,
    tokens: {
      backgroundColor: '#040805',
      surfaceColor: '#0a140d',
      surfaceElevated: '#112217',
      accentColor: '#fbbf24',
      accentBright: '#a3e635',
      ctaFrom: '#a3e635',
      ctaTo: '#65a30d',
      ctaText: '#041106',
      textPrimary: '#ffffff',
      textMuted: '#cbd5e1',
      borderColor: 'rgba(251, 191, 36, 0.30)',
      glowColor: 'rgba(163, 230, 53, 0.26)',
      headingFont: 'cormorant',
      bodyFont: 'inter',
    },
    seasonalConfig: {
      heroImageUrl: null,
      heroImageAlt: 'BRIELLE Anniversary cold-pressed reserve bottles',
      heroVideoUrl: null,
      heroVideoPosterUrl: null,
      backgroundGraphic: 'gold-shimmer',
      decorativeEffect: 'new-year-sparkles',
      effectIntensity: 'subtle',
      productPresentationStyle: 'luxury-gold-rim',
      ctaShape: 'pill',
      ctaLabelOverride: 'Celebrate With Us',
      bannerEnabled: true,
      bannerEyebrow: 'BRIELLE Anniversary',
      bannerHeadline: 'Celebrating pure small-batch cold-pressed craft across Accra',
      bannerCtaLabel: 'View Signature Collection',
      bannerCtaHref: '/menu',
      illustrationStyle: 'starburst-gold',
    },
  },
];

/**
 * Deterministic 4-Tier Storefront Theme Precedence Resolver:
 *   1. Global brand design system (fallbackDefault / brielle-obsidian-emerald)
 *   2. Active approved seasonal theme (isActive OR highest-priority scheduled/published within window)
 *   3. Active approved campaign theme (campaign.themeId referencing a live approved theme)
 *   4. Page-specific approved overrides (resolvedPage.themeId referencing a live approved theme)
 * Prevents conflicting themes from overlapping simultaneously: strictly returns ONE winner.
 */
export function resolveEffectiveStorefrontTheme(params: {
  validPublishedThemes: ExperienceThemeRecord[];
  pageThemeId: string | null;
  activeCampaigns: ExperienceCampaignRecord[];
  fallbackDefault: ExperienceThemeRecord;
  now?: Date;
}): {
  winningTheme: ExperienceThemeRecord;
  winningTier: ExperienceThemePriorityTier;
  conflictPreventedCount: number;
} {
  const now = params.now ?? new Date();
  const eligible = params.validPublishedThemes.filter((t) =>
    isWithinPublicationWindow(t, now)
  );
  const byId = new Map(eligible.map((t) => [t.id, t]));

  const defaultBrand =
    eligible.find((t) => t.isDefaultBrand || t.slug === 'brielle-obsidian-emerald') ??
    params.fallbackDefault;

  // Priority Tier 4 (Highest): Page-Specific Approved Override
  if (params.pageThemeId && byId.has(params.pageThemeId)) {
    const pageWinner = byId.get(params.pageThemeId)!;
    const tier: ExperienceThemePriorityTier = pageWinner.isDefaultBrand
      ? 'brand_default'
      : 'page_override';
    const others = eligible.filter((t) => t.id !== pageWinner.id && !t.isDefaultBrand).length;
    return {
      winningTheme: pageWinner,
      winningTier: tier,
      conflictPreventedCount: others,
    };
  }

  // Priority Tier 3: Active Approved Campaign Theme
  const campaignWithTheme = params.activeCampaigns.find(
    (c) => Boolean(c.themeId) && byId.has(c.themeId!)
  );
  if (campaignWithTheme && campaignWithTheme.themeId) {
    const campaignWinner = byId.get(campaignWithTheme.themeId)!;
    const tier: ExperienceThemePriorityTier = campaignWinner.isDefaultBrand
      ? 'brand_default'
      : 'campaign';
    const others = eligible.filter((t) => t.id !== campaignWinner.id && !t.isDefaultBrand).length;
    return {
      winningTheme: campaignWinner,
      winningTier: tier,
      conflictPreventedCount: others,
    };
  }

  // Priority Tier 2: Active Approved Seasonal / Event Theme
  const seasonalCandidates = eligible
    .filter((t) => !t.isDefaultBrand && t.themeCategory !== 'brand_default')
    .sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      if (a.priorityOrder !== b.priorityOrder) return a.priorityOrder - b.priorityOrder;
      return Date.parse(b.publishedAt ?? b.updatedAt) - Date.parse(a.publishedAt ?? a.updatedAt);
    });

  const activeFlagWinner = eligible.find((t) => t.isActive);
  if (activeFlagWinner && !activeFlagWinner.isDefaultBrand) {
    return {
      winningTheme: activeFlagWinner,
      winningTier: 'seasonal',
      conflictPreventedCount: Math.max(0, seasonalCandidates.length - 1),
    };
  }

  if (seasonalCandidates.length > 0 && seasonalCandidates[0].isActive) {
    return {
      winningTheme: seasonalCandidates[0],
      winningTier: 'seasonal',
      conflictPreventedCount: Math.max(0, seasonalCandidates.length - 1),
    };
  }

  // Priority Tier 1 (Baseline): Global Brand Design System
  return {
    winningTheme: activeFlagWinner ?? defaultBrand,
    winningTier: 'brand_default',
    conflictPreventedCount: 0,
  };
}

export function formatIsoForTimezoneInput(
  iso: string | null | undefined,
  timezone = 'Africa/Accra'
): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
    return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
  } catch {
    return '';
  }
}
