-- 0033_dynamic_themes_and_events.sql
-- Extends experience_themes for full Dynamic Themes, Festive Experiences & Special Event Manager:
--   - Open theme_category ('brand_default', 'public_holiday', 'festive_holiday', 'commercial_event', 'brand_event', 'custom_event')
--   - Explicit 4-tier priority_tier ('brand_default', 'seasonal', 'campaign', 'page_override')
--   - Default-brand protection (is_default_brand) so Brielle's flagship identity is never permanently overwritten
--   - Isolated draft_payload so draft edits never leak to public visitors before approval & publish
--   - Seasonal visual effects, banners, hero media/video overrides & product presentation inside seasonal_config
--   - Africa/Accra timezone default & auto_activate flag for automatic scheduling & expiration

alter table public.experience_themes
  add column if not exists theme_category text not null default 'custom_event'
    check (
      theme_category in (
        'brand_default',
        'public_holiday',
        'festive_holiday',
        'commercial_event',
        'brand_event',
        'custom_event'
      )
    ),
  add column if not exists event_name text not null default '',
  add column if not exists priority_tier text not null default 'seasonal'
    check (priority_tier in ('brand_default', 'seasonal', 'campaign', 'page_override')),
  add column if not exists priority_order integer not null default 100 check (priority_order >= 0),
  add column if not exists timezone text not null default 'Africa/Accra',
  add column if not exists is_default_brand boolean not null default false,
  add column if not exists auto_activate boolean not null default true,
  add column if not exists seasonal_config jsonb not null default '{
    "heroImageUrl": null,
    "heroImageAlt": "",
    "heroVideoUrl": null,
    "heroVideoPosterUrl": null,
    "backgroundGraphic": "botanical-grid",
    "decorativeEffect": "none",
    "effectIntensity": "subtle",
    "productPresentationStyle": "flagship-dark",
    "ctaShape": "pill",
    "ctaLabelOverride": "",
    "bannerEnabled": false,
    "bannerEyebrow": "",
    "bannerHeadline": "",
    "bannerCtaLabel": "",
    "bannerCtaHref": "/menu",
    "illustrationStyle": "none"
  }'::jsonb,
  add column if not exists draft_payload jsonb,
  add column if not exists has_unpublished_draft boolean not null default false,
  add column if not exists draft_updated_at timestamptz;

alter table public.experience_brand_settings
  add column if not exists default_timezone text not null default 'Africa/Accra';

create index if not exists experience_themes_schedule_idx
  on public.experience_themes (status, auto_activate, scheduled_publish_at, expires_at);

-- Protect flagship default brand theme cleanly
update public.experience_themes
set
  theme_category = 'brand_default',
  event_name = 'BRIELLE Core Brand Identity',
  priority_tier = 'brand_default',
  priority_order = 1000,
  is_default_brand = true,
  timezone = 'Africa/Accra'
where slug = 'brielle-obsidian-emerald';

update public.experience_themes
set
  theme_category = 'commercial_event',
  event_name = 'Seasonal Citrus & Harvest Edition',
  priority_tier = 'seasonal',
  priority_order = 200,
  timezone = 'Africa/Accra',
  seasonal_config = jsonb_build_object(
    'heroImageUrl', null,
    'heroImageAlt', 'Seasonal Citrus & Harvest bottles',
    'heroVideoUrl', null,
    'heroVideoPosterUrl', null,
    'backgroundGraphic', 'radial-halo',
    'decorativeEffect', 'custom-shimmer',
    'effectIntensity', 'subtle',
    'productPresentationStyle', 'festive-framed',
    'ctaShape', 'pill',
    'ctaLabelOverride', '',
    'bannerEnabled', true,
    'bannerEyebrow', 'Limited Harvest Pour',
    'bannerHeadline', 'Bright tropical citrus pressings chilled across Accra',
    'bannerCtaLabel', 'Explore Seasonal Blends',
    'bannerCtaHref', '/menu',
    'illustrationStyle', 'starburst-gold'
  )
where slug = 'harvest-citrus-gold';

update public.experience_themes
set
  theme_category = 'brand_event',
  event_name = 'Minimal Wellness Collection Launch',
  priority_tier = 'seasonal',
  priority_order = 300,
  timezone = 'Africa/Accra',
  seasonal_config = jsonb_build_object(
    'heroImageUrl', null,
    'heroImageAlt', '',
    'heroVideoUrl', null,
    'heroVideoPosterUrl', null,
    'backgroundGraphic', 'none',
    'decorativeEffect', 'none',
    'effectIntensity', 'off',
    'productPresentationStyle', 'flagship-dark',
    'ctaShape', 'pill',
    'ctaLabelOverride', '',
    'bannerEnabled', false,
    'bannerEyebrow', '',
    'bannerHeadline', '',
    'bannerCtaLabel', '',
    'bannerCtaHref', '/menu',
    'illustrationStyle', 'none'
  )
where slug = 'minimal-luxury-noir';
