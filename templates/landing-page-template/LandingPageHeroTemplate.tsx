'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import { BrielleLogo } from '@/components/brand/BrielleLogo';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { EmailAuthDialog } from '@/components/auth/EmailAuthDialog';
import { useAuth } from '@/lib/auth/auth-context';
import {
  ArrowRight,
  Leaf,
  Droplets,
  Ban,
  ShieldCheck,
  Heart,
  Sparkles,
  Star,
  Mail,
  UserCheck,
  Box,
} from 'lucide-react';
import type { CatalogProduct } from '@/lib/commerce/types';
import { useCartStore } from '@/hooks/store';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Reveal } from '@/components/motion/Reveal';
import { CountUp } from '@/components/motion/CountUp';
import { Marquee } from '@/components/motion/Marquee';
import { SplitText } from '@/components/motion/SplitText';
import { BlurText } from '@/components/motion/BlurText';
import { ShinyText } from '@/components/motion/ShinyText';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { GsapHeroSequence } from '@/components/motion/GsapHero';
import { GsapStagger } from '@/components/motion/GsapStagger';
import { HeroAtmosphereLoader } from '@/components/motion/HeroAtmosphereLoader';
import { Bottle3DStageLoader } from '@/components/motion/Bottle3DStageLoader';
import { DepthParallax } from '@/components/motion/DepthParallax';
import { FloatingBotanicals } from '@/components/motion/FloatingBotanicals';
import { ImageReveal } from '@/components/motion/ImageReveal';
import { MotionSection } from '@/components/motion/MotionSection';
import { ResponsiveVideo } from '@/components/motion/ResponsiveVideo';
import { SeasonalAtmosphereOverlay } from '@/components/experience/SeasonalAtmosphereOverlay';
import { useMotionEngine } from '@/components/motion/MotionEngineContext';
import { AddToCartButton, NavigationCtaLink } from '@/components/motion/CtaButtons';
import { OPEN_CONSENT_BANNER_EVENT } from '@/components/analytics/GoogleAnalyticsConsent';
import { resolveGaMeasurementId, trackSelectItem, trackViewItemList } from '@/lib/analytics/ga4';
import { getDefaultStorefrontExperience } from '@/lib/experience/defaults';
import {
  LANDING_LAYOUT_PRESETS,
  resolveTransitionDurationMs,
} from '@/lib/experience/presets';
import type {
  ExperienceSectionRecord,
  StorefrontExperiencePayload,
} from '@/lib/experience/types';
import {
  isSafeExperienceMediaUrl,
  sanitizeExperienceHref,
} from '@/lib/experience/workflow';

function text(val: unknown, fallback = ''): string {
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
}

export default function HomeView({
  initialProducts,
  initialExperience,
  isMotionDraftPreview = false,
}: {
  initialProducts?: CatalogProduct[];
  initialExperience?: StorefrontExperiencePayload;
  isMotionDraftPreview?: boolean;
}) {
  const { user, isAuthenticated, isLoading: authLoading, isConfigured: authConfigured } = useAuth();
  const addItem = useCartStore((s) => s.addItem);
  const [products, setProducts] = React.useState<CatalogProduct[]>(initialProducts ?? []);
  const [isLoadingProducts, setIsLoadingProducts] = React.useState(initialProducts === undefined);
  const [productsError, setProductsError] = React.useState<string | null>(null);
  const [emailAuthOpen, setEmailAuthOpen] = React.useState(false);
  const [bottle3dProduct, setBottle3dProduct] = React.useState<CatalogProduct | null>(null);
  const initialCountRef = React.useRef((initialProducts ?? []).length);
  const trackedListKeyRef = React.useRef<string>('');

  const experience = React.useMemo(
    () => initialExperience ?? getDefaultStorefrontExperience('/'),
    [initialExperience]
  );

  const motionEngine = useMotionEngine();
  const { setLiveSettings: syncMotionSettings } = motionEngine;

  React.useEffect(() => {
    if (experience.motionSettings) {
      syncMotionSettings(experience.motionSettings);
    }
  }, [experience.motionSettings, syncMotionSettings]);

  const {
    page,
    theme,
    brand,
    publicitySettings,
    activeCampaigns,
    activeScheduledMedia,
    orchestration,
  } = experience;
  const publicityEnabled = publicitySettings?.homepagePublicityEnabled !== false;
  const presetDef =
    LANDING_LAYOUT_PRESETS[page.layoutPreset] ??
    LANDING_LAYOUT_PRESETS['cinematic-showcase'];

  const visibleSections = React.useMemo(
    () =>
      page.sections
        .filter((s) => s.isVisible && s.status !== 'archived' && s.status !== 'draft')
        .filter((s) => {
          if (!publicityEnabled) {
            return (
              s.sectionType !== 'promo_banner' &&
              s.sectionType !== 'campaign_spotlight' &&
              s.sectionType !== 'seasonal_spotlight' &&
              s.sectionType !== 'announcement_bar'
            );
          }
          if (
            !publicitySettings.showPromoBanners &&
            (s.sectionType === 'promo_banner' || s.sectionType === 'announcement_bar')
          ) {
            return false;
          }
          return true;
        })
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [page.sections, publicityEnabled, publicitySettings.showPromoBanners]
  );

  const footerSection =
    visibleSections.find((s) => s.sectionType === 'footer') ?? null;
  const mainSections = visibleSections.filter((s) => s.sectionType !== 'footer');

  const topBarCampaign =
    publicityEnabled && publicitySettings.showPromoBanners
      ? activeCampaigns.find((c) => c.placement === 'top_bar') ?? null
      : null;
  const heroCampaign =
    publicityEnabled && publicitySettings.showCampaignHero
      ? activeCampaigns.find((c) => c.id === orchestration?.winningCampaignId) ??
        activeCampaigns.find(
          (c) => c.placement === 'home_hero' && c.kind !== 'social_post'
        ) ??
        null
      : null;
  const landingPromo =
    publicityEnabled && orchestration?.landingPromo?.enabled
      ? orchestration.landingPromo
      : null;
  const midCampaign =
    publicityEnabled && publicitySettings.showPromoBanners
      ? activeCampaigns.find(
          (c) => c.placement === 'home_mid' && c.kind !== 'social_post'
        ) ?? null
      : null;
  const featuredCampaign =
    publicityEnabled && publicitySettings.showCampaignFeaturedProducts
      ? activeCampaigns.find(
          (c) => c.featuredProductSlugs && c.featuredProductSlugs.length > 0
        ) ?? null
      : null;

  const trackCampaignClick = React.useCallback((campaignId?: string | null, placement = 'website_homepage') => {
    if (!campaignId) return;
    void fetch('/api/experience/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaignId, eventType: 'click', placement }),
    }).catch(() => undefined);
  }, []);

  React.useEffect(() => {
    if (isLoadingProducts || products.length === 0) return;
    const listItems = products.slice(0, 4);
    const listKey = listItems.map((p) => p.id).join(',');
    if (trackedListKeyRef.current === listKey) return;
    trackedListKeyRef.current = listKey;
    trackViewItemList(
      'home_featured',
      'Featured Cold-Pressed Blends',
      listItems.map((p, index) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        variant: p.subtitle,
        price: p.price,
        quantity: 1,
        index,
      }))
    );
  }, [isLoadingProducts, products]);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/products', { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Unable to load products');
        return response.json() as Promise<{ products?: CatalogProduct[] }>;
      })
      .then((data) => {
        if (cancelled) return;
        setProducts(Array.isArray(data.products) ? data.products : []);
        setProductsError(null);
      })
      .catch(() => {
        if (cancelled) return;
        if (initialCountRef.current === 0) {
          setProductsError('Featured products are unavailable right now.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProducts(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleQuickAdd = (product: CatalogProduct) => {
    if (product.stock <= 0) return false;
    addItem({
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      price: product.price,
      images: [
        {
          id: '1',
          productId: product.id,
          url: product.image,
          alt: product.name,
          order: 0,
          isPrimary: true,
        },
      ],
      categoryId: product.category,
      ingredients: product.ingredients,
      nutritionInfo: {
        servingSize:
          product.category.toLowerCase() === 'packages' ? product.subtitle || '350ml Bottles' : '250ml',
        calories: product.nutrition.calories,
        totalFat: product.nutrition.fat,
        saturatedFat: 0,
        transFat: 0,
        cholesterol: 0,
        sodium: 10,
        totalCarbohydrate: product.nutrition.carbs,
        dietaryFiber: 1,
        totalSugars: 15,
        addedSugars: 0,
        protein: product.nutrition.protein,
        vitaminD: 0,
        calcium: 20,
        iron: 0,
        potassium: 200,
      },
      tags: [product.category],
      isActive: true,
      isFeatured: true,
      trackInventory: true,
      stockQuantity: product.stock,
      lowStockThreshold: 10,
      rating: product.rating,
      reviewCount: product.reviews,
      createdAt: '2025-01-01',
      updatedAt: '2025-01-01',
    });
    return true;
  };

  const renderSection = (section: ExperienceSectionRecord) => {
    const c = section.content;
    const motion = section.motionConfig;
    const durationMs = resolveTransitionDurationMs(
      motion.transitionSpeed ?? 'normal',
      motion.intensity ?? 'balanced',
      motion.respectReducedMotion !== false
    );

    const motionDataAttrs = {
      'data-section-key': section.sectionKey,
      'data-layout-preset': page.layoutPreset,
      'data-motion-entrance': motion.entranceAnimation ?? 'fade-up',
      'data-motion-scroll': motion.scrollAnimation ?? 'reveal-once',
      'data-motion-hover': motion.hoverEffect ?? 'spotlight-glow',
      'data-motion-intensity': motion.intensity ?? 'balanced',
      style: { transitionDuration: `${durationMs}ms` } as React.CSSProperties,
    };

    if (section.sectionType === 'hero') {
      const heroEyebrow = text(
        heroCampaign?.eyebrow || c.eyebrow,
        brand.tagline || 'PURE. FRESH. POWERFUL.'
      );
      const headingLine1 = text(c.headingLine1, '100% Cold-Pressed');
      const headingHighlight = text(c.headingHighlight, 'Fresh Juices');
      const heroSubtitle = text(
        heroCampaign?.subheadline || c.subtitle,
        'Real Ghanaian fruits pressed daily with zero added sugar, zero added water, and chilled Accra delivery.'
      );
      const seasonalHeroImage =
        !theme.isDefaultBrand && theme.seasonalConfig?.heroImageUrl
          ? theme.seasonalConfig.heroImageUrl
          : '';
      const seasonalCtaLabel =
        !theme.isDefaultBrand && theme.seasonalConfig?.ctaLabelOverride
          ? theme.seasonalConfig.ctaLabelOverride
          : '';
      const primaryCtaLabel = text(
        publicityEnabled && publicitySettings.showCampaignCtas && heroCampaign?.ctaLabel
          ? heroCampaign.ctaLabel
          : seasonalCtaLabel || c.primaryCtaLabel,
        'GET STARTED'
      );
      const primaryCtaHref = sanitizeExperienceHref(
        publicityEnabled && publicitySettings.showCampaignCtas && heroCampaign?.landingPath
          ? heroCampaign.landingPath
          : c.primaryCtaHref,
        '/menu'
      );
      const secondaryCtaLabel = text(c.secondaryCtaLabel);
      const secondaryCtaHref = sanitizeExperienceHref(c.secondaryCtaHref, '/order');
      const brandLogoAssetUrl =
        typeof c.brandLogoAssetUrl === 'string' && isSafeExperienceMediaUrl(c.brandLogoAssetUrl)
          ? c.brandLogoAssetUrl.trim()
          : '';
      const primaryMediaUrl = text(
        heroCampaign?.imageUrl || seasonalHeroImage || c.primaryMediaUrl,
        '/images/hero-bottles.png'
      );
      const primaryMediaAlt = text(
        (!theme.isDefaultBrand && theme.seasonalConfig?.heroImageAlt) || c.primaryMediaAlt,
        'BRIELLE JUICI PRESS 100% cold-pressed fresh fruit juices surrounded by watermelon, soursop, pineapple, and mint'
      );
      const heroVideoUrl = text(
        (!theme.isDefaultBrand && theme.seasonalConfig?.heroVideoUrl) || c.backgroundVideoUrl
      );
      const scheduledHeroVideo =
        activeScheduledMedia.find((m) => m.category === 'hero' && m.mediaKind === 'video') ?? null;
      const resolvedHeroVideo =
        heroVideoUrl ||
        scheduledHeroVideo?.publicUrl ||
        motionEngine.settings.mediaBindings.heroDesktopVideoUrl ||
        '';
      const resolvedHeroMobileVideo =
        text(c.mobileVideoUrl) ||
        scheduledHeroVideo?.mobileVideoUrl ||
        motionEngine.settings.mediaBindings.heroMobileVideoUrl ||
        '';
      const resolvedHeroWebm =
        text(c.webmUrl) ||
        scheduledHeroVideo?.webmUrl ||
        motionEngine.settings.mediaBindings.heroWebmVideoUrl ||
        '';
      const resolvedHeroPoster =
        (!theme.isDefaultBrand && theme.seasonalConfig?.heroVideoPosterUrl) ||
        scheduledHeroVideo?.posterUrl ||
        motionEngine.settings.mediaBindings.heroPosterUrl ||
        primaryMediaUrl;
      const hasValidVideo = Boolean(resolvedHeroVideo && isSafeExperienceMediaUrl(resolvedHeroVideo));
      const heroAlign = text(c.heroAlign, presetDef.heroAlign);
      const isCenteredHero = heroAlign === 'centered';
      const bgFrom = text(
        theme.isDefaultBrand ? c.heroCustomBgFrom : theme.tokens.backgroundColor,
        presetDef.heroCustomBgFrom
      );
      const bgTo = text(
        theme.isDefaultBrand ? c.heroCustomBgTo : theme.tokens.surfaceElevated,
        presetDef.heroCustomBgTo
      );
      const bgEffect = text(c.backgroundEffect, presetDef.backgroundEffect);
      const decorative = text(c.decorativeGraphics, presetDef.decorativeGraphics);
      const logoVariant = text(c.brandLogoVariant, 'lime') === 'neutral' ? 'neutral' : 'lime';
      const wordmarkTone = text(c.brandWordmarkTone, 'editorial') === 'sans' ? 'sans' : 'editorial';
      const ctaVariant = text(c.ctaVariant, presetDef.ctaVariant);
      const socialPresentation = (
        ['compact-grid', 'stacked', 'pill-row'].includes(text(c.socialPresentation))
          ? text(c.socialPresentation)
          : presetDef.socialPresentation
      ) as 'compact-grid' | 'stacked' | 'pill-row';
      const socialDividerLabel = text(c.socialDividerLabel, 'or sign in quickly');
      const socialButtonsEnabled = c.socialButtonsEnabled !== false;
      // Enforce auth requirement: never let both email and social auth disappear together
      const emailAuthEnabled = c.emailAuthEnabled !== false || !socialButtonsEnabled;
      const emailButtonLabel = text(c.emailButtonLabel, 'Continue with Email');
      const emailPresentation = text(c.emailPresentation, presetDef.emailPresentation);
      const privacyLinkLabel = text(c.privacyLinkLabel, 'Privacy Policy');
      const termsLinkLabel = text(c.termsLinkLabel, 'Terms of Service');
      const showCornerBadges = c.showCornerBadges !== false && presetDef.showCornerBadges;
      const showAtmosphere =
        motionEngine.canPlayHero3D &&
        theme.motionPreset.enableAtmosphere !== false &&
        motion.heroAtmosphere !== false &&
        (motion.intensity ?? 'balanced') !== 'off';
      const featuredMedia = Array.isArray(c.featuredMedia)
        ? (c.featuredMedia as Array<{ url?: string; caption?: string }>).filter(
            (m) => m.url && isSafeExperienceMediaUrl(m.url)
          )
        : [];

      const trustItems =
        Array.isArray(c.trustItems) && c.trustItems.length > 0
          ? (c.trustItems as Array<{ icon?: string; title?: string; subtitle?: string }>)
          : [
              { icon: 'leaf', title: '100%', subtitle: 'Cold-Pressed' },
              { icon: 'ban', title: 'No Added', subtitle: 'Sugar' },
              { icon: 'droplets', title: 'No Added', subtitle: 'Water' },
            ];

      const ctaClasses =
        ctaVariant === 'high-contrast'
          ? 'bg-white text-[#050508] hover:bg-neutral-100 shadow-[0_14px_32px_rgba(255,255,255,0.16)]'
          : ctaVariant === 'emerald-outline'
            ? 'border border-[#84cc16]/60 bg-[#0d2213] text-[#d9f99d] hover:bg-[#14331d]'
            : 'brielle-cta-green';

      const emailBtnClasses =
        emailPresentation === 'ghost-minimal'
          ? 'border border-white/15 bg-transparent hover:bg-white/10 text-neutral-100'
          : emailPresentation === 'solid-dark'
            ? 'border border-white/20 bg-[#101410] hover:bg-[#171d17] text-white'
            : 'border border-[#84cc16]/30 bg-[#07140b]/85 hover:border-[#84cc16]/60 hover:bg-[#0d2113] text-white';

      return (
        <section
          key={section.id}
          {...motionDataAttrs}
          className={`bg-noise brielle-welcome-bg relative overflow-hidden pb-14 pt-6 sm:pt-8 lg:pb-20 lg:pt-12 ${
            motionEngine.canAnimateGradients && motion.backgroundMovement !== 'static'
              ? 'bg-brielle-gradient-animated'
              : ''
          }`}
          style={{
            background: `radial-gradient(ellipse at 50% 0%, ${bgTo}, ${bgFrom} 72%)`,
          }}
        >
          {hasValidVideo && (
            <ResponsiveVideo
              mode="background"
              desktopSrc={resolvedHeroVideo}
              desktopWebmSrc={resolvedHeroWebm || null}
              mobileSrc={resolvedHeroMobileVideo || null}
              posterUrl={resolvedHeroPoster}
              alt={primaryMediaAlt}
              className="pointer-events-none !absolute inset-0 h-full w-full opacity-25"
            />
          )}

          {showAtmosphere && (
            <HeroAtmosphereLoader
              accentColor={theme.tokens.accentBright}
              intensity={motionEngine.settings.intensity}
            />
          )}

          <FloatingBotanicals variant="hero" accentHex={theme.tokens.accentBright} />

          {bgEffect === 'aurora-botanical' && (
            <>
              <div
                className="aurora-blob -right-24 top-[-160px] h-[480px] w-[480px] bg-[radial-gradient(circle,rgba(132,204,22,0.28),transparent_65%)]"
                style={{ animationDelay: '-4s' }}
              />
              <div
                className="aurora-blob -left-32 bottom-[-200px] h-[460px] w-[460px] bg-[radial-gradient(circle,rgba(22,101,52,0.34),transparent_65%)]"
                style={{ animationDelay: '-11s' }}
              />
            </>
          )}

          {(bgEffect === 'subtle-grid' || decorative === 'botanical-grid-and-halo') && (
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.04]"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(163,230,53,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(163,230,53,0.4) 1px, transparent 1px)',
                backgroundSize: '64px 64px',
                maskImage: 'radial-gradient(ellipse at 50% 15%, #000 15%, transparent 72%)',
                WebkitMaskImage: 'radial-gradient(ellipse at 50% 15%, #000 15%, transparent 72%)',
              }}
            />
          )}

          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <GsapHeroSequence
              className={
                isCenteredHero
                  ? 'mx-auto flex max-w-3xl flex-col items-center space-y-6 text-center'
                  : 'grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-x-10 lg:gap-y-6'
              }
            >
              {/* Brand Lockup & Positioning */}
              <div
                className={
                  isCenteredHero
                    ? 'z-10 flex flex-col items-center space-y-3 text-center'
                    : 'z-10 flex flex-col items-center space-y-3 text-center lg:col-span-6 lg:col-start-1 lg:row-start-1 lg:items-start lg:text-left'
                }
              >
                <div
                  data-hero-eyebrow
                  className={`flex flex-col items-center ${isCenteredHero ? '' : 'lg:items-start'}`}
                >
                  {brandLogoAssetUrl ? (
                    <div className="mb-1 flex items-center gap-3">
                      <Image
                        src={brandLogoAssetUrl}
                        alt={brand.brandName}
                        width={42}
                        height={42}
                        className="h-10 w-10 rounded-full border border-[#84cc16]/35 object-contain"
                      />
                      <BrielleLogo
                        size="xl"
                        href=""
                        leafTone={logoVariant}
                        wordmarkTone={wordmarkTone}
                      />
                    </div>
                  ) : (
                    <BrielleLogo
                      size="xl"
                      href=""
                      leafTone={logoVariant}
                      wordmarkTone={wordmarkTone}
                    />
                  )}
                  <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.28em] text-neutral-100 sm:text-xs">
                    {heroEyebrow}
                  </p>
                </div>

                <div>
                  <h1 className="font-serif text-3xl font-bold leading-[1.08] tracking-tight text-white sm:text-4xl lg:text-5xl xl:text-6xl">
                    <SplitText text={headingLine1} delay={0.05} />
                    <span className="text-gradient-brielle mt-0.5 block">
                      {headingHighlight}
                    </span>
                  </h1>
                </div>

                <div data-hero-copy>
                  <p className="max-w-md text-xs leading-relaxed text-neutral-300 sm:text-sm lg:text-base">
                    {heroSubtitle}
                  </p>
                </div>
              </div>

              {/* Centerpiece Product Imagery */}
              <div
                className={
                  isCenteredHero
                    ? 'relative flex w-full items-center justify-center'
                    : 'relative flex items-center justify-center lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:row-span-2'
                }
                data-tour="hero-showcase"
              >
                <div className="relative mx-auto w-full max-w-[300px] sm:max-w-[460px] lg:max-w-[580px]">
                  {decorative !== 'none' && decorative !== 'minimal-lines' && (
                    <>
                      <div className="pointer-events-none absolute inset-x-8 inset-y-6 rounded-full bg-[radial-gradient(circle,rgba(132,204,22,0.22)_0%,rgba(21,128,61,0.18)_45%,transparent_72%)] blur-2xl" />
                      <div className="pointer-events-none absolute -bottom-2 left-1/2 h-12 w-4/5 -translate-x-1/2 rounded-full bg-black/80 blur-xl" />
                    </>
                  )}

                  <DepthParallax depth={12}>
                    <div
                      data-hero-bottle
                      className="relative aspect-[1478/1154] drop-shadow-[0_32px_54px_rgba(0,0,0,0.9)]"
                    >
                      <Image
                        src={primaryMediaUrl}
                        alt={primaryMediaAlt}
                        fill
                        priority
                        fetchPriority="high"
                        sizes="(max-width: 640px) 92vw, (max-width: 1024px) 540px, 620px"
                        className="object-contain"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#040805]/85 via-[#040805]/25 to-transparent lg:hidden" />
                    </div>
                  </DepthParallax>

                  {showCornerBadges && (
                    <>
                      <div className="absolute -left-2 bottom-6 hidden items-center gap-2 rounded-2xl border border-[#84cc16]/20 bg-[#061109]/85 px-4 py-2.5 shadow-xl backdrop-blur-md sm:flex">
                        <ShieldCheck className="h-4 w-4 text-[#a3e635]" aria-hidden="true" />
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-white">
                            {text(c.leftBadgeTitle, 'Freshness')}
                          </p>
                          <p className="text-[10px] text-neutral-300">
                            {text(c.leftBadgeSubtitle, 'Pressed daily')}
                          </p>
                        </div>
                      </div>

                      <div className="absolute -right-1 top-8 hidden items-center gap-2 rounded-2xl border border-[#84cc16]/20 bg-[#061109]/85 px-4 py-2.5 shadow-xl backdrop-blur-md sm:flex">
                        <Star className="h-4 w-4 fill-[#a3e635] text-[#a3e635]" aria-hidden="true" />
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-white">
                            {text(c.rightBadgeTitle, '4.9 / 5')}
                          </p>
                          <p className="text-[10px] text-neutral-300">
                            {text(c.rightBadgeSubtitle, '2,400+ reviews')}
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {featuredMedia.length > 0 && (
                <div className="col-span-full flex flex-wrap items-center justify-center gap-3">
                  {featuredMedia.slice(0, 4).map((item, idx) => (
                    <div
                      key={`${item.url}-${idx}`}
                      className="relative h-16 w-20 overflow-hidden rounded-xl border border-white/15 bg-black/50"
                    >
                      <Image
                        src={item.url!}
                        alt={item.caption || 'BRIELLE featured showcase'}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Action Stack */}
              <div
                className={
                  isCenteredHero
                    ? 'z-10 mx-auto w-full max-w-md space-y-5'
                    : 'z-10 mx-auto w-full max-w-sm space-y-5 lg:col-span-6 lg:col-start-1 lg:row-start-2 lg:mx-0 lg:max-w-md'
                }
              >
                {landingPromo && landingPromo.headline && (
                  <Link
                    href={sanitizeExperienceHref(landingPromo.ctaHref, '/menu')}
                    onClick={() => trackCampaignClick(heroCampaign?.id, 'landing_promo')}
                    className="block rounded-2xl border border-[#84cc16]/35 bg-[#09180d]/90 px-4 py-3 text-left transition hover:border-[#84cc16]/65"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {landingPromo.badgeText && (
                        <span className="rounded-full bg-[#84cc16] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#041106]">
                          {landingPromo.badgeText}
                        </span>
                      )}
                      {landingPromo.ctaLabel && (
                        <span className="text-[11px] font-bold text-[#a3e635]">
                          {landingPromo.ctaLabel} →
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-white">{landingPromo.headline}</p>
                    {landingPromo.supportingText && (
                      <p className="mt-0.5 text-xs text-neutral-300">
                        {landingPromo.supportingText}
                      </p>
                    )}
                  </Link>
                )}

                <div data-hero-cta data-tour="hero-cta" className="space-y-4">
                  <Link
                    href={primaryCtaHref}
                    className={`${ctaClasses} cta-base shine group flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-extrabold uppercase tracking-[0.08em] transition-all duration-300 hover:-translate-y-0.5`}
                  >
                    <span>{primaryCtaLabel}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>

                  {secondaryCtaLabel && (
                    <Link
                      href={secondaryCtaHref}
                      className="cta-base flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.04] px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-white transition-all duration-200 hover:border-[#84cc16]/50 hover:bg-white/[0.08]"
                    >
                      <span>{secondaryCtaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#a3e635]" aria-hidden="true" />
                    </Link>
                  )}

                  {authConfigured && !authLoading && isAuthenticated && user ? (
                    <div className="rounded-2xl border border-[#84cc16]/25 bg-[#08150c]/85 p-3.5 text-center lg:text-left">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                          <UserCheck className="h-4 w-4 text-[#a3e635]" aria-hidden="true" />
                          <span>Welcome back, {user.name}</span>
                        </span>
                        <div className="flex items-center gap-3 text-xs">
                          <Link
                            href="/orders"
                            className="inline-flex min-h-[44px] items-center font-semibold text-[#a3e635] underline-offset-4 hover:underline"
                          >
                            My Orders
                          </Link>
                          <Link
                            href="/account"
                            className="inline-flex min-h-[44px] items-center font-medium text-neutral-200 underline-offset-4 hover:text-white hover:underline"
                          >
                            Account
                          </Link>
                        </div>
                      </div>
                    </div>
                  ) : authConfigured ? (
                    <div className="space-y-3" aria-label="Customer sign-in options">
                      {socialButtonsEnabled && (
                        <>
                          <div className="flex items-center gap-3">
                            <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
                            <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-400">
                              {socialDividerLabel}
                            </span>
                            <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
                          </div>

                          <SocialAuthButtons
                            redirectTo="/account"
                            presentation={socialPresentation}
                            compact
                          />
                        </>
                      )}

                      {emailAuthEnabled && (
                        <button
                          type="button"
                          onClick={() => setEmailAuthOpen(true)}
                          className={`${emailBtnClasses} cta-base flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition-all duration-200`}
                        >
                          <Mail className="h-4 w-4 text-[#a3e635]" aria-hidden="true" />
                          <span>{emailButtonLabel}</span>
                        </button>
                      )}
                    </div>
                  ) : null}

                  <div
                    className={`flex flex-wrap items-center justify-center gap-1.5 text-xs text-neutral-400 ${
                      isCenteredHero ? '' : 'lg:justify-start'
                    }`}
                  >
                    <Link
                      href="/privacy-policy"
                      className="inline-flex min-h-[44px] items-center px-1.5 text-neutral-300 underline decoration-white/25 underline-offset-4 transition-colors hover:text-[#a3e635] hover:decoration-[#a3e635]"
                    >
                      {privacyLinkLabel}
                    </Link>
                    <span aria-hidden="true" className="text-neutral-600">
                      |
                    </span>
                    <Link
                      href="/terms-of-service"
                      className="inline-flex min-h-[44px] items-center px-1.5 text-neutral-300 underline decoration-white/25 underline-offset-4 transition-colors hover:text-[#a3e635] hover:decoration-[#a3e635]"
                    >
                      {termsLinkLabel}
                    </Link>
                  </div>
                </div>

                <div data-hero-trust>
                  <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-5 sm:gap-4">
                    {trustItems.map((item, index) => {
                      const iconKey = String(item.icon ?? 'leaf');
                      const Icon =
                        iconKey === 'ban'
                          ? Ban
                          : iconKey === 'droplets'
                            ? Droplets
                            : Leaf;
                      return (
                        <div
                          key={`${item.subtitle ?? index}-${index}`}
                          className={`group flex min-w-0 items-center justify-center gap-2 ${
                            isCenteredHero ? '' : 'lg:justify-start'
                          }`}
                          style={{ animationDelay: `${index * 90}ms` }}
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#84cc16]/25 bg-[#0a190f] text-[#a3e635] transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-[#84cc16]/50">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 text-left">
                            <p className="text-[11px] font-bold leading-tight text-white">
                              {item.title}
                            </p>
                            <p className="text-[10px] leading-tight text-neutral-400">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </GsapHeroSequence>
          </div>
        </section>
      );
    }

    if (section.sectionType === 'marquee') {
      const items =
        Array.isArray(c.items) && c.items.length > 0
          ? c.items.map(String)
          : [
              'Cold-pressed daily in Accra',
              'No added sugar',
              'No added water',
              '100% real fruit',
              'Free delivery over GH₵ 150',
              'Bottled within 24 hours',
            ];
      const duration = Number(
        c.durationSec ?? theme.motionPreset.marqueeDurationSec ?? 34
      );
      return (
        <div
          key={section.id}
          {...motionDataAttrs}
          className="border-y border-white/8 bg-[#060d08] py-4"
        >
          <Marquee
            duration={duration}
            items={items}
            className="text-[11px] font-semibold uppercase tracking-[0.28em] text-neutral-300"
          />
        </div>
      );
    }

    if (section.sectionType === 'featured_products') {
      const maxItems = Math.min(8, Math.max(1, Number(c.maxItems ?? 4)));
      const orchestratedSlugs =
        publicityEnabled && publicitySettings.showCampaignFeaturedProducts
          ? orchestration?.featuredProductSlugs ?? []
          : [];
      const selectionMode =
        featuredCampaign || orchestratedSlugs.length > 0
          ? 'custom_selection'
          : text(c.selectionMode, 'all');
      const selectedSlugs =
        orchestratedSlugs.length > 0
          ? orchestratedSlugs
          : featuredCampaign?.featuredProductSlugs?.length
            ? featuredCampaign.featuredProductSlugs
            : Array.isArray(c.productSlugs)
              ? c.productSlugs.map(String)
              : [];

      const curatedProducts =
        selectionMode === 'custom_selection' && selectedSlugs.length > 0
          ? products.filter((p) => selectedSlugs.includes(p.slug))
          : selectionMode === 'packages'
            ? products.filter((p) => p.category.toLowerCase() === 'packages')
            : products;
      const displayProducts =
        curatedProducts.length > 0 ? curatedProducts.slice(0, maxItems) : products.slice(0, maxItems);

      const festiveOnly =
        !isLoadingProducts &&
        !productsError &&
        displayProducts.length > 0 &&
        displayProducts.every((p) => p.category.toLowerCase() === 'packages');

      const sectionEyebrow = festiveOnly
        ? text(c.festiveEyebrow, 'Christmas Festive Collection')
        : text(c.eyebrow, 'Natural Craft');
      const sectionHeading = festiveOnly
        ? text(c.festiveHeading, 'Christmas Festive Packages')
        : text(c.heading, 'Our Most Loved Creations');
      const ctaLabel = text(c.ctaLabel, 'View Full Menu');
      const ctaHref = sanitizeExperienceHref(c.ctaHref, '/menu');

      return (
        <MotionSection
          key={section.id}
          motion={motion}
          {...motionDataAttrs}
          className="relative overflow-hidden border-t border-white/5 bg-[#050906] py-16"
        >
          <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[700px] -translate-x-1/2 rounded-full bg-[#84cc16]/10 blur-[110px]" />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Reveal className="mb-10 flex flex-col justify-between md:flex-row md:items-end">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#a3e635]">
                  {sectionEyebrow}
                </p>
                <BlurText
                  text={sectionHeading}
                  as="h2"
                  className="mt-1 font-serif text-3xl font-bold text-white sm:text-4xl"
                />
              </div>
              <Link
                href={ctaHref}
                className="group mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-neutral-200 transition-colors hover:text-[#a3e635] md:mt-0"
              >
                <span>
                  {!isLoadingProducts && !productsError && products.length > 0
                    ? festiveOnly
                      ? `View Festive Packages (${displayProducts.length})`
                      : `${ctaLabel} (${products.length})`
                    : ctaLabel}
                </span>
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </Reveal>

            {isLoadingProducts && (
              <div aria-busy="true" className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                <span className="sr-only">Loading featured products...</span>
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="skeleton-shimmer h-[340px] rounded-2xl border border-white/8 bg-[#09120b] p-4"
                  />
                ))}
              </div>
            )}

            {productsError && (
              <div
                role="alert"
                className="rounded-2xl border border-white/8 bg-[#09120b] p-6 text-center text-sm text-neutral-400"
              >
                {productsError}
              </div>
            )}

            {!isLoadingProducts && !productsError && (
              <GsapStagger
                data-tour="featured-juices"
                className={`grid grid-cols-1 gap-6 sm:grid-cols-2 ${
                  displayProducts.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
                }`}
              >
                {displayProducts.map((juice) => (
                  <div key={juice.id} data-gsap-item className="h-full">
                    <article className="h-full">
                      <SpotlightCard className="group flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-[#09120b] p-4 transition-all duration-500 hover:border-[#84cc16]/45 hover:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.9)]">
                        <div className="flex h-full flex-col justify-between">
                          <div className="relative z-[4]">
                            {juice.isBestSeller && (
                              <span className="absolute left-0 top-0 z-10 rounded-full bg-[#84cc16] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#041106] shadow-[0_0_16px_rgba(132,204,22,0.4)]">
                                {juice.category.toLowerCase() === 'packages'
                                  ? 'Festive Box'
                                  : 'Best Seller'}
                              </span>
                            )}

                            <Link
                              href={`/catalog/${juice.slug}`}
                              onClick={() =>
                                trackSelectItem('home_featured', 'Featured Cold-Pressed Blends', {
                                  id: juice.id,
                                  name: juice.name,
                                  category: juice.category,
                                  variant: juice.subtitle,
                                  price: juice.price,
                                  quantity: 1,
                                })
                              }
                              className="group/link block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84cc16]/60"
                            >
                              <ImageReveal
                                variant="emerald-curtain"
                                className="relative mb-4 flex h-52 w-full items-center justify-center rounded-xl bg-black/40"
                              >
                                {juice.image ? (
                                  <Image
                                    src={juice.image}
                                    alt={`${juice.name}${juice.subtitle ? ` (${juice.subtitle})` : ''} — 100% cold-pressed fruit beverage by BRIELLE JUICI PRESS`}
                                    fill
                                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center bg-white/[0.03] text-neutral-600">
                                    <Leaf className="h-9 w-9" />
                                  </div>
                                )}
                                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                                <span className="pointer-events-none absolute bottom-2 right-2 translate-y-2 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-semibold text-white opacity-0 backdrop-blur-sm transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                                  {juice.category.toLowerCase() === 'packages'
                                    ? 'View Box'
                                    : 'View Blend'}
                                </span>
                              </ImageReveal>

                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                                    {juice.category}
                                  </span>
                                  {juice.stock > 0 && juice.stock <= 5 && (
                                    <span className="rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2 py-0.5 text-[9px] font-semibold text-[#a3e635]">
                                      {juice.stock} left
                                    </span>
                                  )}
                                </div>
                                <h3 className="mt-0.5 text-lg font-bold text-white transition-colors duration-300 group-hover/link:text-[#d9f99d]">
                                  {juice.name}
                                </h3>
                                <p className="mb-3 mt-0.5 text-xs text-neutral-400">{juice.subtitle}</p>
                              </div>
                            </Link>
                          </div>

                          <div className="relative z-[4] flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3">
                            <span className="text-base font-extrabold text-white">
                              GH₵{' '}
                              {juice.price.toLocaleString('en-US', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {motionEngine.canPlayBottle3D && (
                                <button
                                  type="button"
                                  onClick={() => setBottle3dProduct(juice)}
                                  aria-label={`Inspect ${juice.name} in 3D`}
                                  className="cta-touch-square inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-neutral-300 transition hover:border-[#84cc16]/50 hover:text-[#a3e635]"
                                >
                                  <Box className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                              <AddToCartButton
                                productId={juice.id}
                                productName={juice.name}
                                stock={juice.stock}
                                label="+ Add to Cart"
                                size="sm"
                                onAdd={() => handleQuickAdd(juice)}
                              />
                            </div>
                          </div>
                        </div>
                      </SpotlightCard>
                    </article>
                  </div>
                ))}
              </GsapStagger>
            )}

            {midCampaign && (
              <Reveal className="mt-10">
                <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#84cc16]/25 bg-gradient-to-r from-[#0a180d] via-[#07110a] to-[#0d1f12] p-6 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    {midCampaign.eyebrow && (
                      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#a3e635]">
                        {midCampaign.eyebrow}
                      </p>
                    )}
                    <h3 className="font-serif text-xl font-bold text-white sm:text-2xl">
                      {midCampaign.headline}
                    </h3>
                    {midCampaign.subheadline && (
                      <p className="text-xs text-neutral-300 sm:text-sm">
                        {midCampaign.subheadline}
                      </p>
                    )}
                  </div>
                  {publicitySettings.showCampaignCtas && midCampaign.ctaLabel && (
                    <Link
                      href={sanitizeExperienceHref(midCampaign.landingPath || midCampaign.ctaHref, '/menu')}
                      onClick={() => trackCampaignClick(midCampaign.id, midCampaign.placement)}
                      className="brielle-cta-green cta-base inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider"
                    >
                      <span>{midCampaign.ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </Reveal>
            )}
          </div>
        </MotionSection>
      );
    }

    if (section.sectionType === 'product_collections') {
      const collections = Array.isArray(c.collections)
        ? (c.collections as Array<{
            title?: string;
            subtitle?: string;
            href?: string;
            badge?: string;
          }>)
        : [];
      return (
        <MotionSection
          key={section.id}
          motion={motion}
          {...motionDataAttrs}
          className="border-t border-white/5 bg-[#050906] py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Reveal className="mb-8">
              <p className="text-xs font-bold uppercase tracking-widest text-[#a3e635]">
                {text(c.eyebrow, 'Collections')}
              </p>
              <h2 className="mt-1 font-serif text-3xl font-bold text-white">
                {text(c.heading, 'Explore Signature Collections')}
              </h2>
            </Reveal>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {collections.map((col, idx) => (
                <Link
                  key={`${col.title ?? idx}-${idx}`}
                  href={sanitizeExperienceHref(col.href, '/menu')}
                  className="group rounded-2xl border border-white/10 bg-[#08120b] p-6 transition hover:-translate-y-0.5 hover:border-[#84cc16]/45"
                >
                  {col.badge && (
                    <span className="inline-block rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#a3e635]">
                      {col.badge}
                    </span>
                  )}
                  <h3 className="mt-3 font-serif text-xl font-bold text-white group-hover:text-[#d9f99d]">
                    {col.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-400">
                    {col.subtitle}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </MotionSection>
      );
    }

    if (section.sectionType === 'video_showcase') {
      const scheduledMediaVideo =
        activeScheduledMedia.find((m) => m.category !== 'hero' && m.mediaKind === 'video') ?? null;
      const videoUrl =
        text(c.videoUrl) ||
        scheduledMediaVideo?.publicUrl ||
        motionEngine.settings.mediaBindings.showcaseDesktopVideoUrl ||
        '';
      const mobileVideoUrl =
        text(c.mobileVideoUrl) ||
        scheduledMediaVideo?.mobileVideoUrl ||
        motionEngine.settings.mediaBindings.showcaseMobileVideoUrl ||
        '';
      const webmUrl =
        text(c.webmUrl) ||
        scheduledMediaVideo?.webmUrl ||
        motionEngine.settings.mediaBindings.showcaseWebmVideoUrl ||
        '';
      const posterUrl =
        text(c.posterUrl) ||
        scheduledMediaVideo?.posterUrl ||
        motionEngine.settings.mediaBindings.showcasePosterUrl ||
        '/images/hero-bottles.png';
      const ctaLabel = text(c.primaryCtaLabel, 'Explore the Press');
      const ctaHref = sanitizeExperienceHref(c.primaryCtaHref, '/menu');

      return (
        <MotionSection
          key={section.id}
          motion={motion}
          {...motionDataAttrs}
          className="relative overflow-hidden border-y border-white/10 bg-[#040805] py-20"
        >
          <ResponsiveVideo
            mode="showcase"
            desktopSrc={videoUrl || null}
            desktopWebmSrc={webmUrl || null}
            mobileSrc={mobileVideoUrl || null}
            posterUrl={posterUrl}
            showControls={c.showControls !== false}
            alt={text(c.heading, 'Pressed Daily Without Dilution')}
            className="!absolute inset-0 h-full w-full opacity-35"
          />
          <FloatingBotanicals variant="showcase" accentHex={theme.tokens.accentBright} />
          <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#a3e635]">
              {text(c.eyebrow, 'Hydraulic Press Craft')}
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold text-white sm:text-4xl">
              {text(c.heading, 'Pressed Daily Without Dilution')}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-neutral-300">
              {text(c.subtitle)}
            </p>
            {ctaLabel && (
              <div className="mt-6">
                <Link
                  href={ctaHref}
                  className="brielle-cta-green cta-base inline-flex min-h-[46px] items-center gap-2 rounded-full px-7 py-3 text-xs font-extrabold uppercase tracking-wider"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        </MotionSection>
      );
    }

    if (section.sectionType === 'brand_values') {
      const items =
        Array.isArray(c.items) && c.items.length > 0
          ? (c.items as Array<{
              value?: number;
              prefix?: string;
              suffix?: string;
              title?: string;
              copy?: string;
            }>)
          : [
              {
                value: 100,
                prefix: '',
                suffix: '%',
                title: 'Raw Cold-Pressed',
                copy: 'Hydraulic extraction preserves all enzymes',
              },
              {
                value: 0,
                prefix: '',
                suffix: '%',
                title: 'Added Sugar or Water',
                copy: 'Pure natural sweetness from Ghanaian farms',
              },
              {
                value: 24,
                prefix: '',
                suffix: 'H',
                title: 'Freshly Pressed',
                copy: 'Bottled daily in chilled small batches',
              },
              {
                value: 150,
                prefix: 'GH₵ ',
                suffix: '',
                title: 'Free Delivery',
                copy: 'Across Greater Accra & surrounding areas',
              },
            ];

      return (
        <MotionSection
          key={section.id}
          motion={motion}
          {...motionDataAttrs}
          className="border-y border-white/5 bg-[#040705] py-12"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 text-center sm:px-6 md:grid-cols-4 lg:px-8">
            {items.map((stat, index) => (
              <Reveal key={`${stat.title ?? index}-${index}`} delay={index * 80} className="h-full">
                <SpotlightCard className="group h-full rounded-xl border border-white/8 bg-[#09120b]/80 p-4 transition-all duration-500 hover:-translate-y-1 hover:border-[#84cc16]/35 hover:bg-[#0c180f]">
                  <p className="text-2xl font-black text-[#a3e635]">
                    <CountUp
                      value={Number(stat.value ?? 0)}
                      prefix={String(stat.prefix ?? '')}
                      suffix={String(stat.suffix ?? '')}
                    />
                  </p>
                  <p className="mt-1 text-xs font-semibold text-white">{stat.title}</p>
                  <p className="text-[11px] text-neutral-400">{stat.copy}</p>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        </MotionSection>
      );
    }

    if (section.sectionType === 'closing_cta') {
      const eyebrow = text(c.eyebrow, 'Pressed for you, today');
      const heading = text(c.heading, 'Your daily dose of');
      const headingHighlight = text(c.headingHighlight, 'pure goodness');
      const subtitle = text(
        c.subtitle,
        'Christmas festive packages and pure cold-pressed blends. Zero shortcuts. Delivered chilled to your door across Greater Accra.'
      );
      const primaryLabel = text(c.primaryCtaLabel, 'Start Your Order');
      const primaryHref = sanitizeExperienceHref(c.primaryCtaHref, '/menu');
      const secondaryLabel = text(c.secondaryCtaLabel, 'Read Reviews');
      const secondaryHref = sanitizeExperienceHref(c.secondaryCtaHref, '/reviews');

      return (
        <MotionSection
          key={section.id}
          motion={motion}
          {...motionDataAttrs}
          className="relative overflow-hidden py-20"
        >
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute left-1/2 top-1/2 h-[420px] w-[820px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(101,163,13,0.25),transparent_70%)] blur-2xl" />
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#84cc16]/40 to-transparent" />
          </div>
          <Reveal className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#84cc16]/25 bg-[#84cc16]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a3e635]">
              <Sparkles className="h-3.5 w-3.5 text-[#a3e635]" aria-hidden="true" />
              {eyebrow}
            </div>
            <h2 className="font-serif text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              {heading}{' '}
              {headingHighlight && <ShinyText>{headingHighlight}</ShinyText>}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-neutral-300 sm:text-base">
              {subtitle}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                href={primaryHref}
                className="brielle-cta-green cta-base cta-touch-always shine group rounded-full px-8 py-3.5 text-sm font-extrabold uppercase tracking-[0.06em] transition-all duration-300 hover:-translate-y-0.5"
              >
                <span>{primaryLabel}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
              {secondaryLabel && (
                <NavigationCtaLink href={secondaryHref} variant="outline" size="lg" showArrow={false}>
                  <span className="inline-flex items-center gap-2">
                    <Heart className="h-4 w-4 text-[#a3e635]" aria-hidden="true" />
                    <span>{secondaryLabel}</span>
                  </span>
                </NavigationCtaLink>
              )}
            </div>
          </Reveal>
        </MotionSection>
      );
    }

    // Dynamic Promo Banner, Announcement Bar, Campaign Spotlight, Seasonal Content, Product Highlights, or Brand Introduction
    const highlights = Array.isArray(c.highlights)
      ? (c.highlights as Array<{ title?: string; detail?: string; tag?: string }>)
      : [];
    const layoutVariant = text(c.layoutVariant);
    const primaryMediaUrl =
      typeof c.primaryMediaUrl === 'string' && isSafeExperienceMediaUrl(c.primaryMediaUrl)
        ? c.primaryMediaUrl.trim()
        : '';

    if (highlights.length > 0 || layoutVariant === 'brand_intro' || layoutVariant === 'product_highlights') {
      return (
        <MotionSection
          key={section.id}
          motion={motion}
          {...motionDataAttrs}
          className="border-y border-white/8 bg-[#050b07] py-14"
        >
          <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className={primaryMediaUrl ? 'space-y-3 lg:col-span-7' : 'space-y-3 lg:col-span-12'}>
                {text(c.eyebrow) && (
                  <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#a3e635]">
                    {text(c.eyebrow)}
                  </p>
                )}
                <h2 className="font-serif text-3xl font-bold text-white sm:text-4xl">
                  {text(c.heading, section.title)}
                </h2>
                {text(c.subtitle || c.body) && (
                  <p className="max-w-2xl text-sm leading-relaxed text-neutral-300">
                    {text(c.subtitle || c.body)}
                  </p>
                )}
                <div className="flex flex-wrap gap-3 pt-2">
                  {text(c.primaryCtaLabel || c.ctaLabel) && (
                    <Link
                      href={sanitizeExperienceHref(c.primaryCtaHref || c.ctaHref, '/menu')}
                      className="brielle-cta-green cta-base inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider"
                    >
                      <span>{text(c.primaryCtaLabel || c.ctaLabel)}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                  {text(c.secondaryCtaLabel) && (
                    <Link
                      href={sanitizeExperienceHref(c.secondaryCtaHref, '/about')}
                      className="cta-base inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:border-[#84cc16]/50"
                    >
                      <span>{text(c.secondaryCtaLabel)}</span>
                    </Link>
                  )}
                </div>
              </div>
              {primaryMediaUrl && (
                <div className="relative h-64 overflow-hidden rounded-2xl border border-white/10 bg-black/40 lg:col-span-5">
                  <Image
                    src={primaryMediaUrl}
                    alt={text(c.primaryMediaAlt, text(c.heading, section.title))}
                    fill
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className="object-cover"
                  />
                </div>
              )}
            </div>
            {highlights.length > 0 && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {highlights.map((item, idx) => (
                  <div
                    key={`${item.title ?? idx}-${idx}`}
                    className="rounded-2xl border border-white/10 bg-[#08120b] p-5"
                  >
                    {item.tag && (
                      <span className="inline-block rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#a3e635]">
                        {item.tag}
                      </span>
                    )}
                    <h3 className="mt-2 font-serif text-lg font-bold text-white">
                      {item.title}
                    </h3>
                    {item.detail && (
                      <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                        {item.detail}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </MotionSection>
      );
    }

    return (
      <MotionSection
        key={section.id}
        motion={motion}
        {...motionDataAttrs}
        className="border-y border-white/8 bg-[#060f09] py-8"
      >
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="space-y-1">
            {text(c.eyebrow) && (
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#a3e635]">
                {text(c.eyebrow)}
              </p>
            )}
            <h2 className="font-serif text-xl font-bold text-white sm:text-2xl">
              {text(c.heading, section.title)}
            </h2>
            {text(c.subtitle || c.body) && (
              <p className="max-w-2xl text-xs text-neutral-300 sm:text-sm">
                {text(c.subtitle || c.body)}
              </p>
            )}
          </div>
          {text(c.primaryCtaLabel || c.ctaLabel) && (
            <Link
              href={sanitizeExperienceHref(c.primaryCtaHref || c.ctaHref, '/menu')}
              className="brielle-cta-green cta-base inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider"
            >
              <span>{text(c.primaryCtaLabel || c.ctaLabel)}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </MotionSection>
    );
  };

  const fc = footerSection?.content ?? {};
  const footerPrefix = text(fc.wordmarkPrefix, brand.wordmarkPrefix);
  const footerSub = text(fc.wordmarkSub, brand.wordmarkSub);
  const footerLocation = text(fc.locationText, 'Accra, Ghana. All rights reserved.');
  const showFooterNav = fc.showNavigation !== false;
  const showFooterLegal = fc.showLegalLinks !== false;

  const showSeasonalThemeBanner =
    !theme.isDefaultBrand &&
    theme.seasonalConfig?.bannerEnabled &&
    Boolean(theme.seasonalConfig.bannerHeadline);

  return (
    <div
      data-theme-slug={theme.slug}
      data-theme-category={theme.themeCategory}
      data-theme-tier={experience.themeResolution?.winningTier ?? theme.priorityTier}
      data-product-style={theme.seasonalConfig?.productPresentationStyle ?? 'flagship-dark'}
      className="relative min-h-screen text-white selection:bg-[#84cc16] selection:text-black"
      style={
        {
          backgroundColor: theme.tokens.backgroundColor,
          color: theme.tokens.textPrimary,
          '--bjp-accent': theme.tokens.accentColor,
          '--bjp-accent-bright': theme.tokens.accentBright,
          '--bjp-surface': theme.tokens.surfaceColor,
          '--bjp-cta-from': theme.tokens.ctaFrom,
          '--bjp-cta-to': theme.tokens.ctaTo,
          '--bjp-cta-text': theme.tokens.ctaText,
          '--bjp-border': theme.tokens.borderColor,
          '--bjp-glow': theme.tokens.glowColor,
        } as React.CSSProperties
      }
    >
      <SeasonalAtmosphereOverlay theme={theme} />

      {topBarCampaign ? (
        <div className="relative z-10 border-b border-[#84cc16]/25 bg-[#0a1b0f] px-4 py-2 text-center text-xs text-neutral-100">
          <span className="font-semibold text-[#a3e635]">
            {topBarCampaign.eyebrow ? `${topBarCampaign.eyebrow}: ` : ''}
          </span>
          <span>{topBarCampaign.headline}</span>
          {publicitySettings.showCampaignCtas && topBarCampaign.ctaLabel && (
            <Link
              href={sanitizeExperienceHref(topBarCampaign.landingPath || topBarCampaign.ctaHref, '/menu')}
              onClick={() => trackCampaignClick(topBarCampaign.id, topBarCampaign.placement)}
              className="ml-2 font-bold text-[#d9f99d] underline underline-offset-4"
            >
              {topBarCampaign.ctaLabel}
            </Link>
          )}
        </div>
      ) : showSeasonalThemeBanner ? (
        <div
          className="relative z-10 border-b px-4 py-2 text-center text-xs"
          style={{
            backgroundColor: theme.tokens.surfaceColor,
            borderColor: theme.tokens.borderColor,
            color: theme.tokens.textPrimary,
          }}
        >
          {theme.seasonalConfig.bannerEyebrow && (
            <span className="font-bold uppercase tracking-wider" style={{ color: theme.tokens.accentBright }}>
              {theme.seasonalConfig.bannerEyebrow}:{' '}
            </span>
          )}
          <span>{theme.seasonalConfig.bannerHeadline}</span>
          {theme.seasonalConfig.bannerCtaLabel && (
            <Link
              href={sanitizeExperienceHref(theme.seasonalConfig.bannerCtaHref, '/menu')}
              className="ml-2 font-bold underline underline-offset-4"
              style={{ color: theme.tokens.accentBright }}
            >
              {theme.seasonalConfig.bannerCtaLabel}
            </Link>
          )}
        </div>
      ) : null}

      {isMotionDraftPreview && (
        <div
          className="border-b border-[#84cc16]/40 bg-[#081a0d] px-4 py-2 text-center text-xs text-[#d9f99d]"
          role="status"
        >
          <span className="font-bold uppercase tracking-wider">Admin Motion Draft Preview</span>
          <span className="mx-2 text-neutral-300">
            Preset: <strong>{motionEngine.settings.presetId}</strong> ({motionEngine.settings.speed} · {motionEngine.settings.intensity}). Live visitors remain unaffected until published.
          </span>
          <Link
            href="/admin/experience/media"
            className="font-bold underline underline-offset-4 hover:text-white"
          >
            Return to Motion Studio
          </Link>
        </div>
      )}

      <Navbar />

      <main>{mainSections.map(renderSection)}</main>

      {/* Dynamic Studio-Managed Footer */}
      <footer className="border-t border-white/5 bg-[#040805] py-12 pb-[calc(6.75rem+env(safe-area-inset-bottom))] text-sm text-neutral-400 md:pb-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 text-center sm:px-6 md:flex-row md:text-left lg:px-8">
          <div className="flex items-center gap-3">
            <span className="font-serif text-base font-bold tracking-widest text-white">
              {footerPrefix}
            </span>
            <span className="text-xs font-bold tracking-wider text-[#a3e635]">
              — {footerSub}
            </span>
          </div>
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-4 text-xs text-neutral-400 sm:gap-5"
          >
            {showFooterNav && (
              <>
                <Link href="/" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
                  Home
                </Link>
                <Link href="/menu" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
                  Menu
                </Link>
                <Link href="/order" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
                  Bulk Orders
                </Link>
                <Link href="/reviews" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
                  Reviews
                </Link>
                <Link href="/about" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
                  About Us
                </Link>
                <Link href="/journal" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
                  Journal
                </Link>
                <Link href="/contact" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white">
                  Contact
                </Link>
              </>
            )}
            {(showFooterLegal || !showFooterLegal) && (
              <>
                <Link href="/privacy-policy" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-[#a3e635]">
                  Privacy Policy
                </Link>
                <Link href="/terms-of-service" className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-[#a3e635]">
                  Terms of Service
                </Link>
              </>
            )}
            {resolveGaMeasurementId() && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_BANNER_EVENT))}
                className="inline-flex min-h-[44px] items-center px-1 transition-colors hover:text-white"
              >
                Analytics Preferences
              </button>
            )}
          </nav>
          <p className="text-xs text-neutral-400">
            &copy;{' '}
            {brand.brandName === 'BRIELLE JUICI PRESS'
              ? '2026 BRIELLE JUICI PRESS'
              : `2026 ${brand.brandName}`}
            . {footerLocation}
          </p>
        </div>
      </footer>

      <EmailAuthDialog
        open={emailAuthOpen}
        onOpenChange={setEmailAuthOpen}
        defaultRedirect="/account"
      />

      <Dialog
        open={Boolean(bottle3dProduct)}
        onOpenChange={(open) => {
          if (!open) setBottle3dProduct(null);
        }}
      >
        <DialogContent className="border-white/15 bg-[#0a0d0b] text-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg font-bold text-white">
              Interactive 3D Bottle Showcase
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Explore {bottle3dProduct?.name ?? 'our cold-pressed bottle'} in interactive 3D without delaying checkout.
            </DialogDescription>
          </DialogHeader>
          {bottle3dProduct && (
            <Bottle3DStageLoader
              productName={bottle3dProduct.name}
              subtitle={bottle3dProduct.subtitle}
              category={bottle3dProduct.category}
              accentHex={theme.tokens.accentBright}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
