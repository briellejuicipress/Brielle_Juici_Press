-- 0028_experience_management.sql
-- Unified Experience Management Center schema:
-- Structured pages, reorderable page sections, themes, media/motion library,
-- visual campaigns, advertisements, social content drafts, brand settings,
-- reusable templates, immutable version snapshots, and audit trail.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Media & Motion Asset Library
-- ---------------------------------------------------------------------------
create table if not exists public.experience_media_assets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  alt_text text not null default '',
  category text not null default 'general'
    check (category in ('hero', 'banner', 'product', 'lifestyle', 'brand', 'social', 'motion', 'general')),
  media_kind text not null default 'image'
    check (media_kind in ('image', 'video', 'lottie', 'vector')),
  storage_bucket text,
  storage_path text,
  public_url text not null,
  mime_type text not null default 'image/png',
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  size_bytes integer check (size_bytes is null or size_bytes >= 0),
  motion_preset text,
  tags jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  is_archived boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists experience_media_assets_category_idx
  on public.experience_media_assets (category, is_archived, updated_at desc);

drop trigger if exists set_experience_media_assets_updated_at on public.experience_media_assets;
create trigger set_experience_media_assets_updated_at
  before update on public.experience_media_assets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Theme & Seasonal Experience Manager
-- ---------------------------------------------------------------------------
create table if not exists public.experience_themes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  is_seasonal boolean not null default false,
  season_tag text,
  tokens jsonb not null default '{}'::jsonb,
  motion_preset jsonb not null default '{}'::jsonb,
  is_active boolean not null default false,
  status text not null default 'draft'
    check (status in ('draft', 'preview', 'approved', 'scheduled', 'published', 'archived')),
  requires_high_impact_approval boolean not null default true,
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  scheduled_publish_at timestamptz,
  expires_at timestamptz,
  published_at timestamptz,
  current_version integer not null default 1 check (current_version >= 1),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experience_themes_publish_requires_approval check (
    status <> 'published' or (approved_at is not null and published_at is not null)
  ),
  constraint experience_themes_approved_requires_ts check (
    status <> 'approved' or approved_at is not null
  ),
  constraint experience_themes_schedule_window check (
    expires_at is null or scheduled_publish_at is null or expires_at > scheduled_publish_at
  ),
  constraint experience_themes_active_must_be_published check (
    not is_active or status = 'published'
  )
);

create unique index if not exists experience_themes_single_active_idx
  on public.experience_themes (is_active)
  where is_active = true;

create index if not exists experience_themes_status_idx
  on public.experience_themes (status, is_seasonal, updated_at desc);

drop trigger if exists set_experience_themes_updated_at on public.experience_themes;
create trigger set_experience_themes_updated_at
  before update on public.experience_themes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Template Library
-- ---------------------------------------------------------------------------
create table if not exists public.experience_templates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null
    check (category in ('landing', 'homepage', 'campaign', 'seasonal', 'promo')),
  description text not null default '',
  thumbnail_url text,
  sections_blueprint jsonb not null default '[]'::jsonb,
  recommended_theme_slug text,
  is_system boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_experience_templates_updated_at on public.experience_templates;
create trigger set_experience_templates_updated_at
  before update on public.experience_templates
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Structured Pages & Sections
-- ---------------------------------------------------------------------------
create table if not exists public.experience_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  route_path text not null,
  page_type text not null check (page_type in ('landing', 'home', 'custom')),
  summary text not null default '',
  seo_title text not null default '',
  seo_description text not null default '',
  og_image_url text,
  canonical_url text,
  keywords jsonb not null default '[]'::jsonb,
  template_id uuid references public.experience_templates (id) on delete set null,
  theme_id uuid references public.experience_themes (id) on delete set null,
  status text not null default 'draft'
    check (status in ('draft', 'preview', 'approved', 'scheduled', 'published', 'archived')),
  requires_high_impact_approval boolean not null default false,
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  scheduled_publish_at timestamptz,
  expires_at timestamptz,
  published_at timestamptz,
  current_version integer not null default 1 check (current_version >= 1),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experience_pages_publish_requires_approval check (
    status <> 'published' or (approved_at is not null and published_at is not null)
  ),
  constraint experience_pages_approved_requires_ts check (
    status <> 'approved' or approved_at is not null
  ),
  constraint experience_pages_schedule_window check (
    expires_at is null or scheduled_publish_at is null or expires_at > scheduled_publish_at
  )
);

create index if not exists experience_pages_route_status_idx
  on public.experience_pages (route_path, status, published_at desc);

create unique index if not exists experience_pages_published_route_uidx
  on public.experience_pages (route_path)
  where status = 'published';

drop trigger if exists set_experience_pages_updated_at on public.experience_pages;
create trigger set_experience_pages_updated_at
  before update on public.experience_pages
  for each row execute function public.set_updated_at();

create table if not exists public.experience_sections (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.experience_pages (id) on delete cascade,
  section_key text not null,
  section_type text not null
    check (
      section_type in (
        'hero',
        'announcement_bar',
        'marquee',
        'featured_products',
        'promo_banner',
        'brand_values',
        'closing_cta',
        'social_proof',
        'rich_content'
      )
    ),
  title text not null,
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  content jsonb not null default '{}'::jsonb,
  motion_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (page_id, section_key)
);

create index if not exists experience_sections_page_order_idx
  on public.experience_sections (page_id, sort_order asc);

drop trigger if exists set_experience_sections_updated_at on public.experience_sections;
create trigger set_experience_sections_updated_at
  before update on public.experience_sections
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Visual Campaigns, Promo Banners, Website Ads & Social Content
-- ---------------------------------------------------------------------------
create table if not exists public.experience_campaigns (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  kind text not null check (kind in ('visual_campaign', 'promo_banner', 'advertisement', 'social_post')),
  title text not null,
  placement text not null default 'home_mid',
  eyebrow text not null default '',
  headline text not null,
  subheadline text not null default '',
  body text not null default '',
  cta_label text not null default '',
  cta_href text not null default '/menu',
  media_asset_id uuid references public.experience_media_assets (id) on delete set null,
  image_url text,
  image_alt text not null default '',
  social_channels jsonb not null default '[]'::jsonb,
  hashtags jsonb not null default '[]'::jsonb,
  theme_id uuid references public.experience_themes (id) on delete set null,
  priority integer not null default 10,
  is_high_impact boolean not null default false,
  status text not null default 'draft'
    check (status in ('draft', 'preview', 'approved', 'scheduled', 'published', 'archived')),
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  scheduled_publish_at timestamptz,
  expires_at timestamptz,
  published_at timestamptz,
  current_version integer not null default 1 check (current_version >= 1),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experience_campaigns_publish_requires_approval check (
    status <> 'published' or (approved_at is not null and published_at is not null)
  ),
  constraint experience_campaigns_approved_requires_ts check (
    status <> 'approved' or approved_at is not null
  ),
  constraint experience_campaigns_schedule_window check (
    expires_at is null or scheduled_publish_at is null or expires_at > scheduled_publish_at
  )
);

create index if not exists experience_campaigns_kind_status_idx
  on public.experience_campaigns (kind, status, priority asc, updated_at desc);

drop trigger if exists set_experience_campaigns_updated_at on public.experience_campaigns;
create trigger set_experience_campaigns_updated_at
  before update on public.experience_campaigns
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. Singleton Global Brand Studio Settings (High-Impact Approval Protected)
-- ---------------------------------------------------------------------------
create table if not exists public.experience_brand_settings (
  id boolean primary key default true check (id),
  brand_name text not null,
  wordmark_prefix text not null,
  wordmark_sub text not null,
  tagline text not null,
  description text not null,
  logo_light_url text,
  logo_dark_url text,
  favicon_url text,
  social_links jsonb not null default '{}'::jsonb,
  legal_links jsonb not null default '[]'::jsonb,
  default_seo_title text not null,
  default_seo_description text not null,
  default_og_image_url text,
  draft_payload jsonb,
  status text not null default 'published'
    check (status in ('draft', 'preview', 'approved', 'published')),
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  published_at timestamptz,
  current_version integer not null default 1 check (current_version >= 1),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint experience_brand_publish_requires_approval check (
    status <> 'published' or (approved_at is not null and published_at is not null)
  )
);

drop trigger if exists set_experience_brand_settings_updated_at on public.experience_brand_settings;
create trigger set_experience_brand_settings_updated_at
  before update on public.experience_brand_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. Immutable Version History & Experience Audit Logs
-- ---------------------------------------------------------------------------
create table if not exists public.experience_versions (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('page', 'theme', 'campaign', 'brand')),
  entity_id text not null,
  version_number integer not null check (version_number >= 1),
  workflow_status text not null
    check (workflow_status in ('draft', 'preview', 'approved', 'scheduled', 'published', 'archived')),
  snapshot jsonb not null,
  change_summary text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (entity_type, entity_id, version_number)
);

create index if not exists experience_versions_lookup_idx
  on public.experience_versions (entity_type, entity_id, version_number desc);

create table if not exists public.experience_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  entity_type text not null
    check (entity_type in ('page', 'section', 'theme', 'campaign', 'media', 'brand', 'template')),
  entity_id text not null,
  action text not null,
  from_status text,
  to_status text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists experience_audit_log_recent_idx
  on public.experience_audit_log (created_at desc);

-- ---------------------------------------------------------------------------
-- 8. Row Level Security & Least-Privilege Grants
-- ---------------------------------------------------------------------------
alter table public.experience_media_assets enable row level security;
alter table public.experience_themes enable row level security;
alter table public.experience_templates enable row level security;
alter table public.experience_pages enable row level security;
alter table public.experience_sections enable row level security;
alter table public.experience_campaigns enable row level security;
alter table public.experience_brand_settings enable row level security;
alter table public.experience_versions enable row level security;
alter table public.experience_audit_log enable row level security;

revoke all on table public.experience_media_assets from public, anon, authenticated;
revoke all on table public.experience_themes from public, anon, authenticated;
revoke all on table public.experience_templates from public, anon, authenticated;
revoke all on table public.experience_pages from public, anon, authenticated;
revoke all on table public.experience_sections from public, anon, authenticated;
revoke all on table public.experience_campaigns from public, anon, authenticated;
revoke all on table public.experience_brand_settings from public, anon, authenticated;
revoke all on table public.experience_versions from public, anon, authenticated;
revoke all on table public.experience_audit_log from public, anon, authenticated;

grant select on table public.experience_media_assets to anon, authenticated;
grant insert, update, delete on table public.experience_media_assets to authenticated;

grant select on table public.experience_themes to anon, authenticated;
grant insert, update, delete on table public.experience_themes to authenticated;

grant select, insert, update, delete on table public.experience_templates to authenticated;

grant select on table public.experience_pages to anon, authenticated;
grant insert, update, delete on table public.experience_pages to authenticated;

grant select on table public.experience_sections to anon, authenticated;
grant insert, update, delete on table public.experience_sections to authenticated;

grant select on table public.experience_campaigns to anon, authenticated;
grant insert, update, delete on table public.experience_campaigns to authenticated;

grant select on table public.experience_brand_settings to anon, authenticated;
grant update on table public.experience_brand_settings to authenticated;

grant select on table public.experience_versions to authenticated;
grant select on table public.experience_audit_log to authenticated;

grant all on table public.experience_media_assets to service_role;
grant all on table public.experience_themes to service_role;
grant all on table public.experience_templates to service_role;
grant all on table public.experience_pages to service_role;
grant all on table public.experience_sections to service_role;
grant all on table public.experience_campaigns to service_role;
grant all on table public.experience_brand_settings to service_role;
grant all on table public.experience_versions to service_role;
grant all on table public.experience_audit_log to service_role;

-- Public read policies (only published, approved, and inside active schedule window)
drop policy if exists experience_media_public_read on public.experience_media_assets;
create policy experience_media_public_read
  on public.experience_media_assets for select to anon, authenticated
  using (is_archived = false);

drop policy if exists experience_media_staff_read on public.experience_media_assets;
create policy experience_media_staff_read
  on public.experience_media_assets for select to authenticated
  using (public.is_staff());

drop policy if exists experience_media_manager_write on public.experience_media_assets;
create policy experience_media_manager_write
  on public.experience_media_assets for all to authenticated
  using (public.is_manager())
  with check (public.is_manager());

drop policy if exists experience_themes_public_read on public.experience_themes;
create policy experience_themes_public_read
  on public.experience_themes for select to anon, authenticated
  using (
    is_active = true
    and status = 'published'
    and approved_at is not null
    and published_at is not null
    and (scheduled_publish_at is null or scheduled_publish_at <= now())
    and (expires_at is null or expires_at > now())
  );

drop policy if exists experience_themes_staff_read on public.experience_themes;
create policy experience_themes_staff_read
  on public.experience_themes for select to authenticated
  using (public.is_staff());

drop policy if exists experience_themes_admin_write on public.experience_themes;
create policy experience_themes_admin_write
  on public.experience_themes for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists experience_templates_staff_read on public.experience_templates;
create policy experience_templates_staff_read
  on public.experience_templates for select to authenticated
  using (public.is_staff());

drop policy if exists experience_templates_admin_write on public.experience_templates;
create policy experience_templates_admin_write
  on public.experience_templates for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists experience_pages_public_read on public.experience_pages;
create policy experience_pages_public_read
  on public.experience_pages for select to anon, authenticated
  using (
    status = 'published'
    and approved_at is not null
    and published_at is not null
    and (scheduled_publish_at is null or scheduled_publish_at <= now())
    and (expires_at is null or expires_at > now())
  );

drop policy if exists experience_pages_staff_read on public.experience_pages;
create policy experience_pages_staff_read
  on public.experience_pages for select to authenticated
  using (public.is_staff());

drop policy if exists experience_pages_manager_insert on public.experience_pages;
create policy experience_pages_manager_insert
  on public.experience_pages for insert to authenticated
  with check (public.is_manager() and status in ('draft', 'preview'));

drop policy if exists experience_pages_admin_update_delete on public.experience_pages;
create policy experience_pages_admin_update_delete
  on public.experience_pages for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists experience_sections_public_read on public.experience_sections;
create policy experience_sections_public_read
  on public.experience_sections for select to anon, authenticated
  using (
    is_visible = true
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

drop policy if exists experience_sections_staff_read on public.experience_sections;
create policy experience_sections_staff_read
  on public.experience_sections for select to authenticated
  using (public.is_staff());

drop policy if exists experience_sections_manager_write on public.experience_sections;
create policy experience_sections_manager_write
  on public.experience_sections for all to authenticated
  using (public.is_manager())
  with check (public.is_manager());

drop policy if exists experience_campaigns_public_read on public.experience_campaigns;
create policy experience_campaigns_public_read
  on public.experience_campaigns for select to anon, authenticated
  using (
    status = 'published'
    and approved_at is not null
    and published_at is not null
    and (scheduled_publish_at is null or scheduled_publish_at <= now())
    and (expires_at is null or expires_at > now())
  );

drop policy if exists experience_campaigns_staff_read on public.experience_campaigns;
create policy experience_campaigns_staff_read
  on public.experience_campaigns for select to authenticated
  using (public.is_staff());

drop policy if exists experience_campaigns_manager_write on public.experience_campaigns;
create policy experience_campaigns_manager_write
  on public.experience_campaigns for all to authenticated
  using (public.is_manager())
  with check (public.is_manager());

drop policy if exists experience_brand_public_read on public.experience_brand_settings;
create policy experience_brand_public_read
  on public.experience_brand_settings for select to anon, authenticated
  using (
    id = true
    and status = 'published'
    and approved_at is not null
    and published_at is not null
  );

drop policy if exists experience_brand_staff_read on public.experience_brand_settings;
create policy experience_brand_staff_read
  on public.experience_brand_settings for select to authenticated
  using (public.is_staff());

drop policy if exists experience_brand_admin_write on public.experience_brand_settings;
create policy experience_brand_admin_write
  on public.experience_brand_settings for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists experience_versions_staff_read on public.experience_versions;
create policy experience_versions_staff_read
  on public.experience_versions for select to authenticated
  using (public.is_staff());

drop policy if exists experience_audit_log_admin_read on public.experience_audit_log;
create policy experience_audit_log_admin_read
  on public.experience_audit_log for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 9. Storage Bucket for Experience Media & Motion Assets
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'experience-media',
  'experience-media',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm']::text[]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists experience_media_bucket_public_read on storage.objects;
create policy experience_media_bucket_public_read
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'experience-media' and (storage.foldername(name))[1] = 'published');

drop policy if exists experience_media_bucket_manager_write on storage.objects;
create policy experience_media_bucket_manager_write
  on storage.objects for all to authenticated
  using (bucket_id = 'experience-media' and public.is_manager())
  with check (bucket_id = 'experience-media' and public.is_manager());

-- ---------------------------------------------------------------------------
-- 10. Idempotent Starter Seed Data
-- ---------------------------------------------------------------------------
insert into public.experience_brand_settings (
  id,
  brand_name,
  wordmark_prefix,
  wordmark_sub,
  tagline,
  description,
  logo_light_url,
  logo_dark_url,
  favicon_url,
  social_links,
  legal_links,
  default_seo_title,
  default_seo_description,
  default_og_image_url,
  status,
  approved_at,
  published_at
)
values (
  true,
  'BRIELLE JUICI PRESS',
  'BRIELLE',
  'JUICI PRESS',
  'PURE. FRESH. POWERFUL.',
  '100% cold-pressed fresh fruit juice, natural fruit beverages, and festive gift boxes in Accra, Ghana. Zero added sugar, zero added water, chilled juice delivery.',
  '/logo.png',
  '/images/hero-bottles.png',
  '/favicon.ico',
  '{"instagram":"https://instagram.com/briellejuicipress","whatsapp":"https://wa.me/233593953835","facebook":"","tiktok":""}'::jsonb,
  '[{"label":"Privacy Policy","href":"/privacy-policy"},{"label":"Terms of Service","href":"/terms-of-service"}]'::jsonb,
  'BRIELLE JUICI PRESS — 100% Cold-Pressed Fresh Juices in Accra, Ghana',
  '100% cold-pressed fresh fruit juice, natural fruit beverages, and festive gift boxes in Accra, Ghana. Zero added sugar, zero added water, chilled juice delivery.',
  '/opengraph-image',
  'published',
  now(),
  now()
)
on conflict (id) do nothing;

insert into public.experience_themes (
  slug,
  name,
  description,
  is_seasonal,
  season_tag,
  tokens,
  motion_preset,
  is_active,
  status,
  requires_high_impact_approval,
  approved_at,
  published_at
)
values
  (
    'brielle-obsidian-emerald',
    'Brielle Obsidian & Emerald',
    'Flagship deep black and dark-emerald atmosphere with vibrant fresh green conversion CTAs.',
    false,
    null,
    '{
      "backgroundColor":"#040805",
      "surfaceColor":"#09120b",
      "surfaceElevated":"#0d1f12",
      "accentColor":"#84cc16",
      "accentBright":"#a3e635",
      "ctaFrom":"#a3e635",
      "ctaTo":"#65a30d",
      "ctaText":"#041106",
      "textPrimary":"#ffffff",
      "textMuted":"#a3a3a3",
      "borderColor":"rgba(132, 204, 22, 0.25)",
      "glowColor":"rgba(132, 204, 22, 0.28)",
      "headingFont":"cormorant",
      "bodyFont":"inter"
    }'::jsonb,
    '{
      "mode":"full",
      "enableAtmosphere":true,
      "parallaxIntensity":1,
      "marqueeDurationSec":34,
      "respectReducedMotion":true
    }'::jsonb,
    true,
    'published',
    true,
    now(),
    now()
  ),
  (
    'harvest-citrus-gold',
    'Festive Citrus & Gold',
    'Warm celebratory palette combining deep forest emerald with rich festive citrus highlights.',
    true,
    'festive',
    '{
      "backgroundColor":"#050705",
      "surfaceColor":"#10130a",
      "surfaceElevated":"#1a1f0e",
      "accentColor":"#eab308",
      "accentBright":"#fde047",
      "ctaFrom":"#bef264",
      "ctaTo":"#84cc16",
      "ctaText":"#041106",
      "textPrimary":"#ffffff",
      "textMuted":"#cbd5e1",
      "borderColor":"rgba(234, 179, 8, 0.28)",
      "glowColor":"rgba(234, 179, 8, 0.24)",
      "headingFont":"cormorant",
      "bodyFont":"inter"
    }'::jsonb,
    '{
      "mode":"full",
      "enableAtmosphere":true,
      "parallaxIntensity":0.85,
      "marqueeDurationSec":30,
      "respectReducedMotion":true
    }'::jsonb,
    false,
    'approved',
    true,
    now(),
    null
  ),
  (
    'minimal-luxury-noir',
    'Minimal Luxury Noir',
    'Quiet high-contrast editorial look tuned for wellness launches and calm storytelling.',
    true,
    'wellness',
    '{
      "backgroundColor":"#050508",
      "surfaceColor":"#0b0b0f",
      "surfaceElevated":"#121218",
      "accentColor":"#84cc16",
      "accentBright":"#d9f99d",
      "ctaFrom":"#d9f99d",
      "ctaTo":"#84cc16",
      "ctaText":"#050a05",
      "textPrimary":"#ffffff",
      "textMuted":"#a3a3a3",
      "borderColor":"rgba(255, 255, 255, 0.14)",
      "glowColor":"rgba(163, 230, 53, 0.16)",
      "headingFont":"cormorant",
      "bodyFont":"inter"
    }'::jsonb,
    '{
      "mode":"refined",
      "enableAtmosphere":false,
      "parallaxIntensity":0.5,
      "marqueeDurationSec":40,
      "respectReducedMotion":true
    }'::jsonb,
    false,
    'draft',
    true,
    null,
    null
  )
on conflict (slug) do nothing;

insert into public.experience_media_assets (
  title,
  alt_text,
  category,
  media_kind,
  public_url,
  mime_type,
  width,
  height,
  motion_preset,
  tags
)
select v.title, v.alt_text, v.category, v.media_kind, v.public_url, v.mime_type, v.width, v.height, v.motion_preset, v.tags
from (
  values
    (
      'BRIELLE Trio Bottles & Tropical Fruits',
      'BRIELLE JUICI PRESS 100% cold-pressed fresh fruit juices surrounded by watermelon, soursop, pineapple, and mint',
      'hero',
      'image',
      '/images/hero-bottles.png',
      'image/png',
      1478,
      1154,
      'soft-float',
      '["hero","bottles","flagship"]'::jsonb
    ),
    (
      'BRIELLE Leaf Wordmark Emblem',
      'BRIELLE JUICI PRESS official brand mark',
      'brand',
      'image',
      '/logo.png',
      'image/png',
      512,
      512,
      null,
      '["brand","logo"]'::jsonb
    ),
    (
      'BRIELLE Social OpenGraph Showcase',
      'BRIELLE JUICI PRESS social sharing preview image',
      'social',
      'image',
      '/opengraph-image',
      'image/png',
      1200,
      630,
      null,
      '["og","social"]'::jsonb
    )
) as v(title, alt_text, category, media_kind, public_url, mime_type, width, height, motion_preset, tags)
where not exists (
  select 1 from public.experience_media_assets m where m.public_url = v.public_url
);

insert into public.experience_templates (
  slug,
  name,
  category,
  description,
  thumbnail_url,
  sections_blueprint,
  recommended_theme_slug,
  is_system
)
values
  (
    'flagship-welcome-landing',
    'Flagship Welcome Landing',
    'landing',
    'Editorial welcome hero with BRIELLE lockup, juice trio photography, GET STARTED CTA, social/email dock, marquee, featured blends, and value promise strip.',
    '/images/hero-bottles.png',
    '[
      {"sectionKey":"hero","sectionType":"hero","title":"Welcome Hero & Auth Lockup","isVisible":true},
      {"sectionKey":"marquee","sectionType":"marquee","title":"Trust Marquee Ribbon","isVisible":true},
      {"sectionKey":"featured_products","sectionType":"featured_products","title":"Featured Creations Grid","isVisible":true},
      {"sectionKey":"brand_values","sectionType":"brand_values","title":"Brand Promise Strip","isVisible":true},
      {"sectionKey":"closing_cta","sectionType":"closing_cta","title":"Closing Conversion Band","isVisible":true}
    ]'::jsonb,
    'brielle-obsidian-emerald',
    true
  ),
  (
    'festive-collection-showcase',
    'Festive Collection Showcase',
    'seasonal',
    'Promotional top announcement bar paired with seasonal campaign banner, featured festive boxes, and gift-ready closing CTA.',
    '/images/hero-bottles.png',
    '[
      {"sectionKey":"announcement_bar","sectionType":"announcement_bar","title":"Top Promotional Announcement","isVisible":true},
      {"sectionKey":"hero","sectionType":"hero","title":"Seasonal Hero Spotlight","isVisible":true},
      {"sectionKey":"promo_banner","sectionType":"promo_banner","title":"Mid-Page Campaign Offer","isVisible":true},
      {"sectionKey":"featured_products","sectionType":"featured_products","title":"Festive Boxes Showcase","isVisible":true},
      {"sectionKey":"closing_cta","sectionType":"closing_cta","title":"Festive Order CTA","isVisible":true}
    ]'::jsonb,
    'harvest-citrus-gold',
    true
  ),
  (
    'cleanse-campaign-page',
    'Cleanse Campaign Microsite',
    'campaign',
    'Focused campaign page for wellness challenges, bulk office drops, or limited-edition pressings.',
    '/images/hero-bottles.png',
    '[
      {"sectionKey":"hero","sectionType":"hero","title":"Campaign Hero","isVisible":true},
      {"sectionKey":"rich_content","sectionType":"rich_content","title":"Campaign Story & Nutrition","isVisible":true},
      {"sectionKey":"brand_values","sectionType":"brand_values","title":"Cold-Pressed Standards","isVisible":true},
      {"sectionKey":"closing_cta","sectionType":"closing_cta","title":"Start Your Pack","isVisible":true}
    ]'::jsonb,
    'minimal-luxury-noir',
    true
  )
on conflict (slug) do nothing;

insert into public.experience_pages (
  slug,
  title,
  route_path,
  page_type,
  summary,
  seo_title,
  seo_description,
  og_image_url,
  template_id,
  theme_id,
  status,
  requires_high_impact_approval,
  approved_at,
  published_at
)
values
  (
    'landing',
    'Flagship Landing Experience',
    '/',
    'landing',
    'Primary mobile-first BRIELLE JUICI PRESS welcome experience, product photography, social sign-in dock, and flagship storefront sections.',
    'BRIELLE JUICI PRESS — 100% Cold-Pressed Fresh Juices in Accra, Ghana',
    '100% cold-pressed fresh fruit juice, natural fruit beverages, and festive gift boxes in Accra, Ghana. Zero added sugar, zero added water, chilled juice delivery.',
    '/opengraph-image',
    (select id from public.experience_templates where slug = 'flagship-welcome-landing' limit 1),
    (select id from public.experience_themes where slug = 'brielle-obsidian-emerald' limit 1),
    'published',
    true,
    now(),
    now()
  ),
  (
    'homepage-menu',
    'Storefront Menu Showcase',
    '/menu',
    'home',
    'Storefront catalog hero header, seasonal merchandising spotlight, and chilled delivery callouts.',
    'Menu & Festive Boxes — BRIELLE JUICI PRESS',
    'Browse 100% cold-pressed juices and festive gift boxes pressed daily in Accra, Ghana.',
    '/opengraph-image',
    (select id from public.experience_templates where slug = 'festive-collection-showcase' limit 1),
    (select id from public.experience_themes where slug = 'brielle-obsidian-emerald' limit 1),
    'published',
    false,
    now(),
    now()
  )
on conflict (slug) do nothing;

-- Seed ordered sections for Landing Page ('/')
insert into public.experience_sections (
  page_id,
  section_key,
  section_type,
  title,
  sort_order,
  is_visible,
  content,
  motion_config
)
select
  p.id,
  s.section_key,
  s.section_type,
  s.title,
  s.sort_order,
  s.is_visible,
  s.content,
  s.motion_config
from public.experience_pages p
cross join (
  values
    (
      'hero',
      'hero',
      'Welcome Hero & Auth Lockup',
      1,
      true,
      '{
        "eyebrow":"PURE. FRESH. POWERFUL.",
        "headingLine1":"100% Cold-Pressed",
        "headingHighlight":"Fresh Juices",
        "subtitle":"Real Ghanaian fruits pressed daily with zero added sugar, zero added water, and chilled Accra delivery.",
        "primaryCtaLabel":"GET STARTED",
        "primaryCtaHref":"/menu",
        "primaryMediaUrl":"/images/hero-bottles.png",
        "primaryMediaAlt":"BRIELLE JUICI PRESS 100% cold-pressed fresh fruit juices surrounded by watermelon, soursop, pineapple, and mint",
        "emailButtonLabel":"Continue with Email",
        "socialButtonsEnabled":true,
        "leftBadgeTitle":"Freshness",
        "leftBadgeSubtitle":"Pressed daily",
        "rightBadgeTitle":"4.9 / 5",
        "rightBadgeSubtitle":"2,400+ reviews",
        "trustItems":[
          {"icon":"leaf","title":"100%","subtitle":"Cold-Pressed"},
          {"icon":"ban","title":"No Added","subtitle":"Sugar"},
          {"icon":"droplets","title":"No Added","subtitle":"Water"}
        ]
      }'::jsonb,
      '{"entrancePreset":"cinematic","heroAtmosphere":true,"respectReducedMotion":true}'::jsonb
    ),
    (
      'marquee',
      'marquee',
      'Trust Marquee Ribbon',
      2,
      true,
      '{
        "items":[
          "Cold-pressed daily in Accra",
          "No added sugar",
          "No added water",
          "100% real fruit",
          "Free delivery over GH₵ 150",
          "Bottled within 24 hours"
        ],
        "durationSec":34
      }'::jsonb,
      '{"entrancePreset":"subtle","marqueeDurationSec":34,"respectReducedMotion":true}'::jsonb
    ),
    (
      'featured_products',
      'featured_products',
      'Featured Creations Grid',
      3,
      true,
      '{
        "eyebrow":"Natural Craft",
        "heading":"Our Most Loved Creations",
        "festiveEyebrow":"Christmas Festive Collection",
        "festiveHeading":"Christmas Festive Packages",
        "ctaLabel":"View Full Menu",
        "ctaHref":"/menu",
        "maxItems":4
      }'::jsonb,
      '{"entrancePreset":"cinematic","respectReducedMotion":true}'::jsonb
    ),
    (
      'brand_values',
      'brand_values',
      'Brand Promise Strip',
      4,
      true,
      '{
        "items":[
          {"value":100,"prefix":"","suffix":"%","title":"Raw Cold-Pressed","copy":"Hydraulic extraction preserves all enzymes"},
          {"value":0,"prefix":"","suffix":"%","title":"Added Sugar or Water","copy":"Pure natural sweetness from Ghanaian farms"},
          {"value":24,"prefix":"","suffix":"H","title":"Freshly Pressed","copy":"Bottled daily in chilled small batches"},
          {"value":150,"prefix":"GH₵ ","suffix":"","title":"Free Delivery","copy":"Across Greater Accra & surrounding areas"}
        ]
      }'::jsonb,
      '{"entrancePreset":"subtle","respectReducedMotion":true}'::jsonb
    ),
    (
      'closing_cta',
      'closing_cta',
      'Closing Conversion Band',
      5,
      true,
      '{
        "eyebrow":"Pressed for you, today",
        "heading":"Your daily dose of",
        "headingHighlight":"pure goodness",
        "subtitle":"Christmas festive packages and pure cold-pressed blends. Zero shortcuts. Delivered chilled to your door across Greater Accra.",
        "primaryCtaLabel":"Start Your Order",
        "primaryCtaHref":"/menu",
        "secondaryCtaLabel":"Read Reviews",
        "secondaryCtaHref":"/reviews"
      }'::jsonb,
      '{"entrancePreset":"cinematic","respectReducedMotion":true}'::jsonb
    )
) as s(section_key, section_type, title, sort_order, is_visible, content, motion_config)
where p.slug = 'landing'
on conflict (page_id, section_key) do nothing;

-- Seed ordered sections for Homepage Menu Showcase ('/menu')
insert into public.experience_sections (
  page_id,
  section_key,
  section_type,
  title,
  sort_order,
  is_visible,
  content,
  motion_config
)
select
  p.id,
  s.section_key,
  s.section_type,
  s.title,
  s.sort_order,
  s.is_visible,
  s.content,
  s.motion_config
from public.experience_pages p
cross join (
  values
    (
      'promo_banner',
      'promo_banner',
      'Storefront Top Banner',
      1,
      true,
      '{
        "eyebrow":"Daily Cold-Pressed Drop",
        "heading":"Pressed fresh every morning in Accra",
        "subtitle":"Order 350ml bottles or build a chilled bundle for home & office delivery.",
        "ctaLabel":"Build Your Bundle",
        "ctaHref":"/order"
      }'::jsonb,
      '{"entrancePreset":"subtle","respectReducedMotion":true}'::jsonb
    )
) as s(section_key, section_type, title, sort_order, is_visible, content, motion_config)
where p.slug = 'homepage-menu'
on conflict (page_id, section_key) do nothing;

-- Seed starter Visual Campaigns, Banners, Website Ads & Social Media Drafts
insert into public.experience_campaigns (
  slug,
  kind,
  title,
  placement,
  eyebrow,
  headline,
  subheadline,
  body,
  cta_label,
  cta_href,
  image_url,
  image_alt,
  social_channels,
  hashtags,
  priority,
  is_high_impact,
  status,
  approved_at,
  published_at
)
values
  (
    'chilled-accra-delivery-banner',
    'promo_banner',
    'Free Chilled Accra Delivery Over GH₵ 150',
    'home_mid',
    'Same-Day Cold Chain',
    'Complimentary chilled delivery across Accra on orders over GH₵ 150',
    'Bottled within 24 hours with zero added sugar or water.',
    'Highlight chilled delivery threshold cleanly below featured creations without crowding the above-the-fold welcome lockup.',
    'Order Now',
    '/menu',
    '/images/hero-bottles.png',
    'Chilled BRIELLE cold-pressed bottles ready for Accra delivery',
    '[]'::jsonb,
    '[]'::jsonb,
    10,
    false,
    'published',
    now(),
    now()
  ),
  (
    'festive-gifting-visual-campaign',
    'visual_campaign',
    'Festive Cold-Pressed Gift Boxes',
    'home_hero',
    'Limited Seasonal Edition',
    'Curated Festive Boxes Pressed for Celebrations',
    'THE ROYAL BOX, THE GOLDEN BOX, and THE FESTIVE BOX crafted in small batches.',
    'Major seasonal visual campaign showcasing festive box bundles across homepage and catalog banners.',
    'Explore Festive Boxes',
    '/menu',
    '/images/hero-bottles.png',
    'BRIELLE JUICI PRESS Festive Gift Box Trio',
    '["instagram","facebook"]'::jsonb,
    '["#BrielleJuiciPress","#ColdPressedAccra","#PureFreshPowerful"]'::jsonb,
    20,
    true,
    'draft',
    null,
    null
  ),
  (
    'corporate-wellness-office-ad',
    'advertisement',
    'Executive Office Weekly Juice Drop',
    'menu_banner',
    'Corporate Wellness',
    'Keep Your Accra Team Hydrated & Sharp Every Monday',
    'Weekly recurring chilled crate deliveries for studios, banks, and creative offices.',
    'Promotional website placement encouraging bulk & corporate box inquiries.',
    'Request Office Drop',
    '/order',
    '/images/hero-bottles.png',
    'BRIELLE JUICI PRESS corporate juice bottles',
    '[]'::jsonb,
    '[]'::jsonb,
    30,
    false,
    'draft',
    null,
    null
  ),
  (
    'morning-press-social-reel',
    'social_post',
    'Morning Cold-Press Bottling Story',
    'social_story',
    'Social Campaign Draft',
    'From Ghanaian Farm to Chilled Glass Bottle Before Dawn',
    'No added sugar. No added water. Just pineapple, soursop, watermelon & mint.',
    'Caption & visual brief prepared for Instagram & Facebook Stories.',
    'Shop Today''s Press',
    '/menu',
    '/images/hero-bottles.png',
    'Fresh fruits and BRIELLE JUICI PRESS cold-pressed bottles',
    '["instagram","facebook","tiktok"]'::jsonb,
    '["#BrielleJuiciPress","#ColdPressedJuice","#AccraWellness"]'::jsonb,
    40,
    false,
    'draft',
    null,
    null
  )
on conflict (slug) do nothing;
