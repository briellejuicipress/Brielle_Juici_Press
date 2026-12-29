-- 0029_section_scheduling_and_studio.sql
-- Adds Landing/Homepage layout presets, isolated page draft staging (draft_payload),
-- section-level lifecycle status (published/scheduled/archived), expanded Homepage Studio
-- section types (product_collections, campaign_spotlight, video_showcase, seasonal_spotlight, footer),
-- and strict public RLS filtering for scheduled/archived sections.

alter table public.experience_pages
  add column if not exists layout_preset text not null default 'cinematic-showcase',
  add column if not exists draft_payload jsonb,
  add column if not exists draft_status text not null default 'none',
  add column if not exists draft_approved_by uuid references auth.users (id) on delete set null,
  add column if not exists draft_approved_at timestamptz,
  add column if not exists draft_scheduled_publish_at timestamptz,
  add column if not exists draft_expires_at timestamptz,
  add column if not exists draft_updated_at timestamptz,
  add column if not exists has_unpublished_draft boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'experience_pages_layout_preset_check'
  ) then
    alter table public.experience_pages
      add constraint experience_pages_layout_preset_check check (
        layout_preset in (
          'premium-minimal',
          'cinematic-showcase',
          'fresh-natural',
          'editorial-luxury',
          'seasonal-campaign'
        )
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'experience_pages_draft_status_check'
  ) then
    alter table public.experience_pages
      add constraint experience_pages_draft_status_check check (
        draft_status in ('none', 'draft', 'preview', 'approved', 'scheduled')
      );
  end if;
end $$;

alter table public.experience_sections
  add column if not exists status text not null default 'published',
  add column if not exists scheduled_publish_at timestamptz,
  add column if not exists expires_at timestamptz,
  add column if not exists archived_at timestamptz;

alter table public.experience_sections
  drop constraint if exists experience_sections_section_type_check;

alter table public.experience_sections
  add constraint experience_sections_section_type_check check (
    section_type in (
      'hero',
      'announcement_bar',
      'marquee',
      'featured_products',
      'product_collections',
      'promo_banner',
      'campaign_spotlight',
      'video_showcase',
      'seasonal_spotlight',
      'brand_values',
      'closing_cta',
      'social_proof',
      'rich_content',
      'footer'
    )
  );

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'experience_sections_status_check'
  ) then
    alter table public.experience_sections
      add constraint experience_sections_status_check check (
        status in ('draft', 'preview', 'published', 'scheduled', 'archived')
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'experience_sections_schedule_window_check'
  ) then
    alter table public.experience_sections
      add constraint experience_sections_schedule_window_check check (
        expires_at is null or scheduled_publish_at is null or expires_at > scheduled_publish_at
      );
  end if;
end $$;

drop policy if exists experience_sections_public_read on public.experience_sections;
create policy experience_sections_public_read
  on public.experience_sections for select to anon, authenticated
  using (
    is_visible = true
    and status = 'published'
    and (scheduled_publish_at is null or scheduled_publish_at <= now())
    and (expires_at is null or expires_at > now())
    and exists (
      select 1
      from public.experience_pages p
      where p.id = experience_sections.page_id
        and p.status = 'published'
        and p.approved_at is not null
        and p.published_at is not null
        and (p.scheduled_publish_at is null or p.scheduled_publish_at <= now())
        and (p.expires_at is null or p.expires_at > now())
    )
  );

-- Seed editable footer section on the flagship landing/homepage ('/')
insert into public.experience_sections (
  page_id,
  section_key,
  section_type,
  title,
  sort_order,
  is_visible,
  status,
  content,
  motion_config
)
select
  p.id,
  'footer',
  'footer',
  'Storefront Footer & Legal Links',
  6,
  true,
  'published',
  '{
    "wordmarkPrefix":"BRIELLE",
    "wordmarkSub":"JUICI PRESS",
    "locationText":"Accra, Ghana. All rights reserved.",
    "showNavigation":true,
    "showLegalLinks":true,
    "showSocialLinks":true,
    "legalLinks":[
      {"label":"Privacy Policy","href":"/privacy-policy"},
      {"label":"Terms of Service","href":"/terms-of-service"}
    ]
  }'::jsonb,
  '{
    "entrancePreset":"subtle",
    "entranceAnimation":"fade-up",
    "scrollAnimation":"none",
    "hoverEffect":"none",
    "transitionSpeed":"normal",
    "backgroundMovement":"static",
    "mediaBehavior":"static",
    "intensity":"subtle",
    "respectReducedMotion":true
  }'::jsonb
from public.experience_pages p
where p.slug = 'landing'
on conflict (page_id, section_key) do nothing;

-- Upgrade existing seeded hero section content cleanly if default social/hero customization fields are absent
update public.experience_sections
set content = content || '{
  "heroBackgroundPreset":"obsidian-emerald",
  "heroCustomBgFrom":"#040805",
  "heroCustomBgTo":"#0a1a0f",
  "backgroundEffect":"aurora-botanical",
  "decorativeGraphics":"botanical-grid-and-halo",
  "showCornerBadges":true,
  "brandLogoVariant":"lime",
  "brandWordmarkTone":"editorial",
  "socialPresentation":"compact-grid",
  "socialDividerLabel":"or sign in quickly",
  "emailPresentation":"outline-emerald",
  "ctaVariant":"green-gradient",
  "showLegalLinksInHero":true,
  "featuredMedia":[]
}'::jsonb
where section_key = 'hero'
  and not (content ? 'heroBackgroundPreset');
