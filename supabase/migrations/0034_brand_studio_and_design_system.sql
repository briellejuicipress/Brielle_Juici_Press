-- 0034_brand_studio_and_design_system.sql
-- Central Brand Studio & Design System Management:
--   1. Structured logo_system, iconography_manifest, color_tokens, typography_tokens, and component_guidelines on experience_brand_settings
--   2. Expanded media categories (logo, icon, illustration, background, favicon) in experience_media_assets
--   3. Expanded template categories in experience_templates

alter table public.experience_brand_settings
  add column if not exists logo_system jsonb not null default '{
    "primaryLogoUrl": "/logo.png",
    "secondaryLogoUrl": "/images/hero-bottles.png",
    "wordmarkLogoUrl": "/logo.png",
    "symbolLogoUrl": "/logo.png",
    "lightLogoUrl": "/logo.png",
    "darkLogoUrl": "/logo.png",
    "monochromeLogoUrl": "/logo.png",
    "promotionalLogoUrl": "/images/hero-bottles.png",
    "preserveAspectRatio": true,
    "leafTone": "lime",
    "wordmarkTone": "editorial"
  }'::jsonb,
  add column if not exists iconography_manifest jsonb not null default '{
    "faviconUrl": "/favicon.ico",
    "browserTabIconUrl": "/favicon.ico",
    "appleTouchIconUrl": "/logo.png",
    "pwaIcon192Url": "/logo.png",
    "pwaIcon512Url": "/logo.png",
    "socialShareImageUrl": "/opengraph-image",
    "defaultOgImageUrl": "/opengraph-image",
    "cacheVersion": 1
  }'::jsonb,
  add column if not exists color_tokens jsonb not null default '{
    "primaryBrand": "#84cc16",
    "secondaryBrand": "#09120b",
    "accent": "#a3e635",
    "backgroundPrimary": "#040805",
    "backgroundSecondary": "#050508",
    "surface": "#0b0b0d",
    "surfaceElevated": "#111c14",
    "textPrimary": "#ffffff",
    "textSecondary": "#d4d4d8",
    "textMuted": "#a3a3a3",
    "border": "#262626",
    "borderAccent": "#84cc16",
    "interactiveHover": "#65a30d",
    "interactiveFocusRing": "#a3e635",
    "ctaText": "#041106",
    "success": "#22c55e",
    "warning": "#f59e0b",
    "error": "#ef4444",
    "info": "#38bdf8"
  }'::jsonb,
  add column if not exists typography_tokens jsonb not null default '{
    "primaryFont": "inter",
    "secondaryFont": "cormorant",
    "displayFont": "cormorant",
    "monoFont": "jetbrains_mono",
    "customFontUrl": null,
    "customFontName": "",
    "headingWeight": 700,
    "bodyWeight": 400,
    "buttonWeight": 800,
    "headingLetterSpacing": "-0.02em",
    "bodyLetterSpacing": "0em",
    "buttonLetterSpacing": "0.14em",
    "headingLineHeight": 1.1,
    "bodyLineHeight": 1.6,
    "responsiveScale": "editorial"
  }'::jsonb,
  add column if not exists component_guidelines jsonb not null default '{
    "buttonRadius": "pill",
    "inputRadius": "xl",
    "cardRadius": "2xl",
    "badgeStyle": "pill",
    "navStyle": "glass-dark",
    "modalSurface": "#101014",
    "drawerPosition": "right",
    "productCardStyle": "flagship-dark",
    "promoBannerStyle": "emerald-bar",
    "sectionLayoutRhythm": "airy",
    "footerLayout": "single-row",
    "authPresentation": "collapsed-social-dock",
    "iconographyStyle": "lucide-crisp",
    "photographyDirection": "Chilled condensation bottles framed by fresh tropical produce in obsidian lighting.",
    "illustrationStyle": "Botanical dual-leaf vector silhouettes in lime-emerald gradient.",
    "motionLanguage": "Fluid organic ease-out with zero bounce glare and full reduced-motion compliance."
  }'::jsonb;

alter table public.experience_media_assets
  drop constraint if exists experience_media_assets_category_check;

alter table public.experience_media_assets
  add constraint experience_media_assets_category_check check (
    category in (
      'hero',
      'banner',
      'product',
      'lifestyle',
      'brand',
      'social',
      'motion',
      'general',
      'ad_banner',
      'promo_card',
      'video_ad',
      'seasonal',
      'logo',
      'icon',
      'illustration',
      'background',
      'favicon'
    )
  );

alter table public.experience_templates
  drop constraint if exists experience_templates_category_check;

alter table public.experience_templates
  add constraint experience_templates_category_check check (
    category in (
      'landing',
      'homepage',
      'campaign',
      'seasonal',
      'promo',
      'hero',
      'product_showcase',
      'product_card',
      'social',
      'banner'
    )
  );
