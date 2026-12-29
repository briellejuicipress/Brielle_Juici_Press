-- 0032_social_media_center.sql
-- Unified Social Media Management Center:
--   1. Brand voice guidelines on experience_brand_settings for Brand Studio <-> Social consistency
--   2. experience_social_accounts (server-only encrypted OAuth tokens & permission monitoring across 6 platforms)
--   3. experience_social_posts (rich multi-format social composer, approval workflow, timezone scheduling, failure tracking)
--   4. experience_social_publish_attempts (per-platform attempt ledger, HTTP error tracking, retry history)
--   5. experience_social_metrics (verified platform & post analytics, null when disconnected/unsupported)
--   6. Audit/version entity constraint updates

-- ---------------------------------------------------------------------------
-- 1. Brand Voice & Cross-Channel Identity Guidelines
-- ---------------------------------------------------------------------------
alter table public.experience_brand_settings
  add column if not exists brand_voice_guidelines jsonb not null default '{
    "tone": "Warm, confident, fresh, and grounded in pure Ghanaian harvest vitality.",
    "pillars": [
      "100% Cold-Pressed Purity (zero added sugar, zero added water)",
      "Daily Small-Batch Craft in Accra",
      "Fruit-Forward Rituals & Festive Gifting",
      "Real Customer Nourishment Stories"
    ],
    "dos": [
      "Lead with sensory fruit vibrancy and clear hydration or wellness value",
      "Keep CTAs clean and direct (Shop Now, Order Chilled, Explore Blends)",
      "Use signature palette overlays (obsidian black, deep emerald, luminous lime)"
    ],
    "donts": [
      "Never claim medical cures or unverified health guarantees",
      "Never fabricate discounts, stock scarcity, or engagement claims"
    ],
    "signatureHashtags": [
      "#BrielleJuiciPress",
      "#PureFreshPowerful",
      "#ColdPressedAccra",
      "#ZeroAddedSugar",
      "#AccraWellness"
    ],
    "approvedColors": ["#040805", "#09120b", "#84cc16", "#a3e635", "#ffffff"]
  }'::jsonb;

-- ---------------------------------------------------------------------------
-- 2. Connected Social Media Accounts (OAuth 2.0 + Server-Only Encryption)
-- ---------------------------------------------------------------------------
create table if not exists public.experience_social_accounts (
  platform text primary key check (
    platform in ('instagram', 'facebook', 'tiktok', 'youtube', 'x', 'pinterest')
  ),
  display_name text not null,
  connection_status text not null default 'disconnected'
    check (
      connection_status in (
        'disconnected',
        'oauth_configured',
        'connected',
        'expiring_soon',
        'expired',
        'revoked',
        'error'
      )
    ),
  external_account_id text,
  handle text,
  account_name text,
  profile_url text,
  account_type text not null default 'standard',
  default_board_id text,
  granted_scopes jsonb not null default '[]'::jsonb,
  required_scopes jsonb not null default '[]'::jsonb,
  token_ciphertext text,
  refresh_token_ciphertext text,
  token_expires_at timestamptz,
  refresh_expires_at timestamptz,
  last_verified_at timestamptz,
  last_synced_at timestamptz,
  last_error text,
  connected_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_experience_social_accounts_updated_at on public.experience_social_accounts;
create trigger set_experience_social_accounts_updated_at
  before update on public.experience_social_accounts
  for each row execute function public.set_updated_at();

alter table public.experience_social_accounts enable row level security;
-- Strict defense in depth: OAuth tokens remain inaccessible to anon/authenticated clients.
revoke all on table public.experience_social_accounts from public, anon, authenticated;
grant all on table public.experience_social_accounts to service_role;

insert into public.experience_social_accounts (platform, display_name, connection_status)
values
  ('instagram', 'Instagram Professional', 'disconnected'),
  ('facebook', 'Facebook Page', 'disconnected'),
  ('tiktok', 'TikTok Business / Creator', 'disconnected'),
  ('youtube', 'YouTube Channel & Shorts', 'disconnected'),
  ('x', 'X (Twitter)', 'disconnected'),
  ('pinterest', 'Pinterest Business', 'disconnected')
on conflict (platform) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Unified Social Content Studio Posts & Calendar Schedule
-- ---------------------------------------------------------------------------
create table if not exists public.experience_social_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  content_format text not null default 'image_post' check (
    content_format in (
      'image_post',
      'video_post',
      'reel',
      'story',
      'short_video',
      'product_announcement',
      'promotional_campaign',
      'educational_content',
      'seasonal_content'
    )
  ),
  caption text not null default '',
  video_title text not null default '',
  video_description text not null default '',
  hashtags jsonb not null default '[]'::jsonb,
  cta_label text not null default '',
  cta_url text not null default '/menu',
  target_platforms jsonb not null default '["instagram"]'::jsonb,
  media_asset_id uuid references public.experience_media_assets (id) on delete set null,
  media_urls jsonb not null default '[]'::jsonb,
  cover_image_url text,
  media_kind text not null default 'image' check (media_kind in ('image', 'video', 'carousel')),
  campaign_id uuid references public.experience_campaigns (id) on delete set null,
  product_slug text,
  brand_template_slug text,
  platform_overrides jsonb not null default '{}'::jsonb,
  ai_suggestions_used boolean not null default false,
  status text not null default 'draft' check (
    status in (
      'draft',
      'in_review',
      'approved',
      'scheduled',
      'publishing',
      'published',
      'partially_published',
      'failed',
      'archived'
    )
  ),
  scheduled_at timestamptz,
  timezone text not null default 'Africa/Accra',
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  published_at timestamptz,
  failed_at timestamptz,
  failure_reason text,
  retry_count integer not null default 0 check (retry_count >= 0),
  current_version integer not null default 1 check (current_version >= 1),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experience_social_posts_publish_requires_approval check (
    status not in ('scheduled', 'published', 'partially_published') or approved_at is not null
  )
);

create index if not exists experience_social_posts_status_sched_idx
  on public.experience_social_posts (status, scheduled_at asc nulls last, updated_at desc);

create index if not exists experience_social_posts_campaign_idx
  on public.experience_social_posts (campaign_id, updated_at desc);

drop trigger if exists set_experience_social_posts_updated_at on public.experience_social_posts;
create trigger set_experience_social_posts_updated_at
  before update on public.experience_social_posts
  for each row execute function public.set_updated_at();

alter table public.experience_social_posts enable row level security;
revoke all on table public.experience_social_posts from public, anon, authenticated;
grant select, insert, update, delete on table public.experience_social_posts to authenticated;
grant all on table public.experience_social_posts to service_role;

drop policy if exists experience_social_posts_staff_read on public.experience_social_posts;
create policy experience_social_posts_staff_read
  on public.experience_social_posts for select to authenticated
  using (public.is_staff());

drop policy if exists experience_social_posts_manager_write on public.experience_social_posts;
create policy experience_social_posts_manager_write
  on public.experience_social_posts for all to authenticated
  using (public.is_manager())
  with check (public.is_manager());

-- ---------------------------------------------------------------------------
-- 4. Per-Platform Publishing Attempts & Retry History
-- ---------------------------------------------------------------------------
create table if not exists public.experience_social_publish_attempts (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.experience_social_posts (id) on delete cascade,
  platform text not null check (
    platform in ('instagram', 'facebook', 'tiktok', 'youtube', 'x', 'pinterest')
  ),
  attempt_number integer not null default 1 check (attempt_number >= 1),
  status text not null check (
    status in ('queued', 'publishing', 'published', 'failed', 'blocked', 'retry_scheduled')
  ),
  external_post_id text,
  external_post_url text,
  error_code text,
  error_message text,
  http_status integer,
  triggered_by uuid references auth.users (id) on delete set null,
  attempted_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists experience_social_attempts_post_idx
  on public.experience_social_publish_attempts (post_id, attempted_at desc);

alter table public.experience_social_publish_attempts enable row level security;
revoke all on table public.experience_social_publish_attempts from public, anon, authenticated;
grant select on table public.experience_social_publish_attempts to authenticated;
grant all on table public.experience_social_publish_attempts to service_role;

drop policy if exists experience_social_attempts_staff_read on public.experience_social_publish_attempts;
create policy experience_social_attempts_staff_read
  on public.experience_social_publish_attempts for select to authenticated
  using (public.is_staff());

-- ---------------------------------------------------------------------------
-- 5. Verified Social Engagement Metrics (Strict Nullability — Never Fabricated)
-- ---------------------------------------------------------------------------
create table if not exists public.experience_social_metrics (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (
    platform in ('instagram', 'facebook', 'tiktok', 'youtube', 'x', 'pinterest')
  ),
  post_id uuid references public.experience_social_posts (id) on delete cascade,
  campaign_id uuid references public.experience_campaigns (id) on delete set null,
  recorded_date date not null default current_date,
  impressions integer check (impressions is null or impressions >= 0),
  reach integer check (reach is null or reach >= 0),
  likes integer check (likes is null or likes >= 0),
  comments integer check (comments is null or comments >= 0),
  shares integer check (shares is null or shares >= 0),
  saves integer check (saves is null or saves >= 0),
  views integer check (views is null or views >= 0),
  clicks integer check (clicks is null or clicks >= 0),
  followers_count integer check (followers_count is null or followers_count >= 0),
  source text not null check (
    source in (
      'instagram_graph_api',
      'facebook_graph_api',
      'tiktok_api',
      'youtube_analytics_api',
      'x_api_v2',
      'pinterest_api_v5'
    )
  ),
  is_connected_verified boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists experience_social_metrics_post_uidx
  on public.experience_social_metrics (platform, post_id, recorded_date)
  where post_id is not null;

create unique index if not exists experience_social_metrics_account_uidx
  on public.experience_social_metrics (platform, recorded_date)
  where post_id is null;

create index if not exists experience_social_metrics_date_idx
  on public.experience_social_metrics (recorded_date desc, platform);

drop trigger if exists set_experience_social_metrics_updated_at on public.experience_social_metrics;
create trigger set_experience_social_metrics_updated_at
  before update on public.experience_social_metrics
  for each row execute function public.set_updated_at();

alter table public.experience_social_metrics enable row level security;
revoke all on table public.experience_social_metrics from public, anon, authenticated;
grant select on table public.experience_social_metrics to authenticated;
grant all on table public.experience_social_metrics to service_role;

drop policy if exists experience_social_metrics_staff_read on public.experience_social_metrics;
create policy experience_social_metrics_staff_read
  on public.experience_social_metrics for select to authenticated
  using (public.is_staff());

-- ---------------------------------------------------------------------------
-- 6. Extend Versions & Audit Log Entity/Status Checks for Social Content
-- ---------------------------------------------------------------------------
alter table public.experience_versions
  drop constraint if exists experience_versions_entity_type_check;

alter table public.experience_versions
  add constraint experience_versions_entity_type_check check (
    entity_type in (
      'page',
      'theme',
      'campaign',
      'brand',
      'motion',
      'publicity',
      'integration',
      'social_post',
      'social_account'
    )
  );

alter table public.experience_versions
  drop constraint if exists experience_versions_workflow_status_check;

alter table public.experience_versions
  add constraint experience_versions_workflow_status_check check (
    workflow_status in (
      'draft',
      'preview',
      'in_review',
      'approved',
      'scheduled',
      'publishing',
      'published',
      'partially_published',
      'paused',
      'completed',
      'failed',
      'archived'
    )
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
      'integration',
      'social_post',
      'social_account'
    )
  );
