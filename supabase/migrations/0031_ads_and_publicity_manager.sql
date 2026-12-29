-- 0031_ads_and_publicity_manager.sql
-- Adds Homepage Publicity ON/OFF control + spending limits to experience_brand_settings,
-- extends experience_campaigns with full Campaign Builder metadata + paused/completed lifecycle states,
-- creates experience_ad_metrics for real website & synced external platform telemetry,
-- creates experience_ad_integrations for encrypted Meta/Google/TikTok OAuth tokens & spend ceilings,
-- and expands creative categories inside experience_media_assets.

-- 1. Global Homepage Publicity & Ad Spend Controls
alter table public.experience_brand_settings
  add column if not exists publicity_settings jsonb not null default '{
    "homepagePublicityEnabled": true,
    "showPromoBanners": true,
    "showCampaignHero": true,
    "showCampaignFeaturedProducts": true,
    "showCampaignCtas": true,
    "activeCampaignIds": [],
    "dailySpendLimitGhs": 0,
    "monthlySpendLimitGhs": 0,
    "requireOwnerSpendApproval": true,
    "updatedAt": "2026-01-01T00:00:00.000Z"
  }'::jsonb;

-- 2. Extended Ad Creative Categories on Media Library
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
      'seasonal'
    )
  );

-- 3. Extend experience_campaigns for full Campaign Builder + Paused/Completed lifecycle
alter table public.experience_campaigns
  add column if not exists objective text not null default 'brand_awareness',
  add column if not exists video_url text,
  add column if not exists landing_path text not null default '/menu',
  add column if not exists target_audience jsonb not null default '{}'::jsonb,
  add column if not exists publication_channels jsonb not null default '["website_homepage"]'::jsonb,
  add column if not exists budget_amount numeric(12, 2) not null default 0 check (budget_amount >= 0),
  add column if not exists budget_currency text not null default 'GHS',
  add column if not exists spending_cap_amount numeric(12, 2) not null default 0 check (spending_cap_amount >= 0),
  add column if not exists show_on_homepage boolean not null default true,
  add column if not exists featured_product_slugs jsonb not null default '[]'::jsonb,
  add column if not exists ai_variants jsonb not null default '[]'::jsonb,
  add column if not exists external_campaign_refs jsonb not null default '{}'::jsonb,
  add column if not exists paused_at timestamptz,
  add column if not exists completed_at timestamptz;

alter table public.experience_campaigns
  drop constraint if exists experience_campaigns_status_check;

alter table public.experience_campaigns
  add constraint experience_campaigns_status_check check (
    status in (
      'draft',
      'preview',
      'approved',
      'scheduled',
      'published',
      'paused',
      'completed',
      'archived'
    )
  );

alter table public.experience_versions
  drop constraint if exists experience_versions_workflow_status_check;

alter table public.experience_versions
  add constraint experience_versions_workflow_status_check check (
    workflow_status in (
      'draft',
      'preview',
      'approved',
      'scheduled',
      'published',
      'paused',
      'completed',
      'archived'
    )
  );

alter table public.experience_versions
  drop constraint if exists experience_versions_entity_type_check;

alter table public.experience_versions
  add constraint experience_versions_entity_type_check check (
    entity_type in ('page', 'theme', 'campaign', 'brand', 'motion', 'publicity', 'integration')
  );

alter table public.experience_audit_log
  drop constraint if exists experience_audit_log_entity_type_check;

alter table public.experience_audit_log
  add constraint experience_audit_log_entity_type_check check (
    entity_type in (
      'page',
      'section',
      'theme',
      'campaign',
      'media',
      'brand',
      'template',
      'motion',
      'publicity',
      'integration'
    )
  );

-- 4. Honest Campaign Telemetry & External Synced Metrics (nulls allowed where unavailable)
create table if not exists public.experience_ad_metrics (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.experience_campaigns (id) on delete cascade,
  channel text not null,
  source text not null default 'website_telemetry'
    check (source in ('website_telemetry', 'meta_ads_api', 'google_ads_api', 'tiktok_ads_api')),
  reach integer check (reach is null or reach >= 0),
  impressions integer check (impressions is null or impressions >= 0),
  clicks integer check (clicks is null or clicks >= 0),
  conversions integer check (conversions is null or conversions >= 0),
  spend_amount numeric(12, 2) check (spend_amount is null or spend_amount >= 0),
  spend_currency text not null default 'GHS',
  recorded_date date not null default current_date,
  is_connected_verified boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, channel, source, recorded_date)
);

create index if not exists experience_ad_metrics_campaign_idx
  on public.experience_ad_metrics (campaign_id, recorded_date desc);

drop trigger if exists set_experience_ad_metrics_updated_at on public.experience_ad_metrics;
create trigger set_experience_ad_metrics_updated_at
  before update on public.experience_ad_metrics
  for each row execute function public.set_updated_at();

alter table public.experience_ad_metrics enable row level security;
revoke all on table public.experience_ad_metrics from public, anon, authenticated;
grant select on table public.experience_ad_metrics to authenticated;
grant all on table public.experience_ad_metrics to service_role;

drop policy if exists experience_ad_metrics_staff_read on public.experience_ad_metrics;
create policy experience_ad_metrics_staff_read
  on public.experience_ad_metrics for select to authenticated
  using (public.is_manager() or public.is_admin());

-- 5. Encrypted External Advertising Platform Integrations (Meta Ads, Google Ads, TikTok Ads)
create table if not exists public.experience_ad_integrations (
  platform text primary key check (platform in ('meta_ads', 'google_ads', 'tiktok_ads')),
  display_name text not null,
  connection_status text not null default 'disconnected'
    check (connection_status in ('disconnected', 'oauth_configured', 'connected', 'revoked', 'error')),
  account_id text,
  account_name text,
  oauth_scopes jsonb not null default '[]'::jsonb,
  daily_spend_limit numeric(12, 2) not null default 0 check (daily_spend_limit >= 0),
  monthly_spend_limit numeric(12, 2) not null default 0 check (monthly_spend_limit >= 0),
  require_launch_confirmation boolean not null default true,
  token_ciphertext text,
  refresh_token_ciphertext text,
  token_expires_at timestamptz,
  last_synced_at timestamptz,
  last_error text,
  connected_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_experience_ad_integrations_updated_at on public.experience_ad_integrations;
create trigger set_experience_ad_integrations_updated_at
  before update on public.experience_ad_integrations
  for each row execute function public.set_updated_at();

alter table public.experience_ad_integrations enable row level security;
-- Never expose raw token ciphertexts directly to browser/PostgREST clients; service_role only via hardened API routes.
revoke all on table public.experience_ad_integrations from public, anon, authenticated;
grant all on table public.experience_ad_integrations to service_role;

insert into public.experience_ad_integrations (platform, display_name, connection_status)
values
  ('meta_ads', 'Meta Ads (Instagram & Facebook)', 'disconnected'),
  ('google_ads', 'Google Ads', 'disconnected'),
  ('tiktok_ads', 'TikTok Ads', 'disconnected')
on conflict (platform) do nothing;
