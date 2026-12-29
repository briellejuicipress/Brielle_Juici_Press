-- 0035_unified_experience_automation.sql
-- Unified Experience Automation & Publishing Engine:
--   1. Unified Campaign Orchestration & Recurrence (hero overrides, landing promo, video, product spotlights, banners, linked pages/themes, timezone/recurrence, priority conflict mode)
--   2. Explicit 6-Stage Governance Provenance (DRAFT -> SUBMITTED -> REVIEWED -> APPROVED -> SCHEDULED -> PUBLISHED) across pages, themes, campaigns, brand, and social posts
--   3. Rich Version State Tracking (previous_snapshot, approved_by, approved_at, published_at)
--   4. Reliable Background Automation Jobs, Run Ledger, and Failed Task / Conflict Notifications
--   5. Owner-Governed Experience Role & Persona Assignments (adapted safely onto existing AppRole + single-owner invariants)

-- ---------------------------------------------------------------------------
-- 1. Campaign Orchestration, Recurrence, Timezone, Conflict Rules & Review Stage
-- ---------------------------------------------------------------------------
alter table public.experience_campaigns
  add column if not exists timezone text not null default 'Africa/Accra',
  add column if not exists recurrence_rule text not null default 'none'
    check (recurrence_rule in ('none', 'daily', 'weekly', 'monthly', 'annual')),
  add column if not exists recurrence_interval integer not null default 1
    check (recurrence_interval >= 1 and recurrence_interval <= 365),
  add column if not exists recurrence_days jsonb not null default '[]'::jsonb,
  add column if not exists recurrence_end_at timestamptz,
  add column if not exists auto_activate boolean not null default true,
  add column if not exists conflict_resolution text not null default 'priority_wins'
    check (conflict_resolution in ('priority_wins', 'exclusive_lock', 'stackable')),
  add column if not exists coordinated_placements jsonb not null default '{
    "heroOverride": {
      "enabled": false,
      "eyebrow": "",
      "headlineLine1": "",
      "headlineHighlight": "",
      "subtitle": "",
      "ctaLabel": "",
      "ctaHref": "/menu",
      "imageUrl": null,
      "videoUrl": null
    },
    "landingPromo": {
      "enabled": false,
      "badgeText": "",
      "headline": "",
      "supportingText": "",
      "ctaLabel": "",
      "ctaHref": "/menu"
    },
    "videoConfig": {
      "enabled": false,
      "heroDesktopVideoUrl": null,
      "heroMobileVideoUrl": null,
      "heroPosterUrl": null,
      "motionPresetId": null
    },
    "linkedPageIds": [],
    "linkedBannerIds": [],
    "autoActivateTheme": true
  }'::jsonb,
  add column if not exists review_stage text not null default 'none'
    check (review_stage in ('none', 'submitted', 'reviewed', 'approved', 'changes_requested')),
  add column if not exists submitted_by uuid references auth.users (id) on delete set null,
  add column if not exists submitted_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users (id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists published_by uuid references auth.users (id) on delete set null,
  add column if not exists approval_notes text not null default '';

create index if not exists experience_campaigns_schedule_recurrence_idx
  on public.experience_campaigns (status, auto_activate, priority asc, scheduled_publish_at, expires_at);

-- ---------------------------------------------------------------------------
-- 2. Approval & Review Provenance across Pages, Themes, Brand & Social Posts
-- ---------------------------------------------------------------------------
alter table public.experience_pages
  add column if not exists review_stage text not null default 'none'
    check (review_stage in ('none', 'submitted', 'reviewed', 'approved', 'changes_requested')),
  add column if not exists submitted_by uuid references auth.users (id) on delete set null,
  add column if not exists submitted_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users (id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists published_by uuid references auth.users (id) on delete set null,
  add column if not exists approval_notes text not null default '';

alter table public.experience_themes
  add column if not exists review_stage text not null default 'none'
    check (review_stage in ('none', 'submitted', 'reviewed', 'approved', 'changes_requested')),
  add column if not exists submitted_by uuid references auth.users (id) on delete set null,
  add column if not exists submitted_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users (id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists published_by uuid references auth.users (id) on delete set null,
  add column if not exists approval_notes text not null default '';

alter table public.experience_brand_settings
  add column if not exists review_stage text not null default 'approved'
    check (review_stage in ('none', 'submitted', 'reviewed', 'approved', 'changes_requested')),
  add column if not exists submitted_by uuid references auth.users (id) on delete set null,
  add column if not exists submitted_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users (id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists published_by uuid references auth.users (id) on delete set null,
  add column if not exists approval_notes text not null default '';

alter table public.experience_social_posts
  add column if not exists review_stage text not null default 'none'
    check (review_stage in ('none', 'submitted', 'reviewed', 'approved', 'changes_requested')),
  add column if not exists submitted_by uuid references auth.users (id) on delete set null,
  add column if not exists submitted_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users (id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists published_by uuid references auth.users (id) on delete set null,
  add column if not exists approval_notes text not null default '';

-- ---------------------------------------------------------------------------
-- 3. Enhanced Immutable Version History (Previous State + Approval Info)
-- ---------------------------------------------------------------------------
alter table public.experience_versions
  add column if not exists previous_snapshot jsonb,
  add column if not exists approved_by uuid references auth.users (id) on delete set null,
  add column if not exists approved_at timestamptz,
  add column if not exists published_at timestamptz;

-- ---------------------------------------------------------------------------
-- 4. Server-Side Automation Jobs, Execution Runs & Failure Notifications
-- ---------------------------------------------------------------------------
create table if not exists public.experience_automation_jobs (
  job_key text primary key check (
    job_key in (
      'scheduled_content_publish',
      'seasonal_theme_sync',
      'campaign_expiration_sweep',
      'banner_placement_sync',
      'recurring_campaign_rollover',
      'social_post_dispatch',
      'performance_metrics_sync'
    )
  ),
  display_name text not null,
  description text not null default '',
  is_enabled boolean not null default true,
  cadence_cron text not null default '*/5 * * * *',
  timezone text not null default 'Africa/Accra',
  last_run_at timestamptz,
  last_status text not null default 'idle'
    check (last_status in ('idle', 'running', 'succeeded', 'partial', 'failed')),
  last_summary text not null default '',
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_experience_automation_jobs_updated_at on public.experience_automation_jobs;
create trigger set_experience_automation_jobs_updated_at
  before update on public.experience_automation_jobs
  for each row execute function public.set_updated_at();

alter table public.experience_automation_jobs enable row level security;
revoke all on table public.experience_automation_jobs from public, anon, authenticated;
grant select on table public.experience_automation_jobs to authenticated;
grant all on table public.experience_automation_jobs to service_role;

drop policy if exists experience_automation_jobs_staff_read on public.experience_automation_jobs;
create policy experience_automation_jobs_staff_read
  on public.experience_automation_jobs for select to authenticated
  using (public.is_staff());

insert into public.experience_automation_jobs (job_key, display_name, description, cadence_cron, timezone)
values
  ('scheduled_content_publish', 'Scheduled Content Publishing', 'Promotes approved scheduled pages, sections, and isolated drafts when their Accra launch time arrives.', '*/5 * * * *', 'Africa/Accra'),
  ('seasonal_theme_sync', 'Seasonal Theme Activation & Expiry', 'Activates scheduled seasonal themes cleanly and restores BRIELLE flagship identity upon expiration.', '*/5 * * * *', 'Africa/Accra'),
  ('campaign_expiration_sweep', 'Campaign & Banner Expiration Sweep', 'Archives expired campaigns and promotional banners automatically without relying on an open admin tab.', '*/5 * * * *', 'Africa/Accra'),
  ('banner_placement_sync', 'Promotional Banner Activation', 'Activates scheduled approved promotional banners and syncs placement priority cleanly.', '*/5 * * * *', 'Africa/Accra'),
  ('recurring_campaign_rollover', 'Recurring Campaign Scheduler', 'Advances approved recurring weekly/monthly/annual campaigns to their next active occurrence window.', '0 * * * *', 'Africa/Accra'),
  ('social_post_dispatch', 'Scheduled Social Post Publisher', 'Dispatches due approved social media posts to OAuth-connected accounts and logs delivery receipts.', '*/5 * * * *', 'Africa/Accra'),
  ('performance_metrics_sync', 'Campaign Performance Sync', 'Refreshes verified website telemetry and connected social/ad integration metrics when OAuth tokens exist.', '*/30 * * * *', 'Africa/Accra')
on conflict (job_key) do nothing;

create table if not exists public.experience_automation_runs (
  id uuid primary key default gen_random_uuid(),
  trigger_source text not null check (trigger_source in ('cron', 'manual_owner', 'lazy_sync')),
  actor_id uuid references auth.users (id) on delete set null,
  status text not null default 'running' check (status in ('running', 'succeeded', 'partial', 'failed')),
  tasks_executed jsonb not null default '[]'::jsonb,
  items_published integer not null default 0 check (items_published >= 0),
  items_expired integer not null default 0 check (items_expired >= 0),
  themes_switched integer not null default 0 check (themes_switched >= 0),
  social_dispatched integer not null default 0 check (social_dispatched >= 0),
  metrics_synced integer not null default 0 check (metrics_synced >= 0),
  failures_count integer not null default 0 check (failures_count >= 0),
  details jsonb not null default '{}'::jsonb,
  error_summary text,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists experience_automation_runs_recent_idx
  on public.experience_automation_runs (started_at desc);

alter table public.experience_automation_runs enable row level security;
revoke all on table public.experience_automation_runs from public, anon, authenticated;
grant select on table public.experience_automation_runs to authenticated;
grant all on table public.experience_automation_runs to service_role;

drop policy if exists experience_automation_runs_staff_read on public.experience_automation_runs;
create policy experience_automation_runs_staff_read
  on public.experience_automation_runs for select to authenticated
  using (public.is_staff());

create table if not exists public.experience_automation_alerts (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.experience_automation_runs (id) on delete set null,
  severity text not null default 'warning' check (severity in ('info', 'warning', 'error', 'critical')),
  category text not null check (
    category in (
      'social_publish_failure',
      'ad_sync_failure',
      'theme_conflict',
      'campaign_conflict',
      'cron_failure',
      'missing_oauth'
    )
  ),
  entity_type text not null default 'automation',
  entity_id text not null default 'system',
  title text not null,
  message text not null,
  is_resolved boolean not null default false,
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists experience_automation_alerts_open_idx
  on public.experience_automation_alerts (is_resolved, created_at desc);

alter table public.experience_automation_alerts enable row level security;
revoke all on table public.experience_automation_alerts from public, anon, authenticated;
grant select on table public.experience_automation_alerts to authenticated;
grant all on table public.experience_automation_alerts to service_role;

drop policy if exists experience_automation_alerts_staff_read on public.experience_automation_alerts;
create policy experience_automation_alerts_staff_read
  on public.experience_automation_alerts for select to authenticated
  using (public.is_staff());

-- ---------------------------------------------------------------------------
-- 5. Experience Team Governance Persona Mapping (Adapted to AppRole)
-- ---------------------------------------------------------------------------
create table if not exists public.experience_role_assignments (
  user_id uuid primary key references auth.users (id) on delete cascade,
  persona text not null check (
    persona in ('owner', 'marketing_manager', 'content_editor', 'designer', 'viewer')
  ),
  assigned_by uuid references auth.users (id) on delete set null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_experience_role_assignments_updated_at on public.experience_role_assignments;
create trigger set_experience_role_assignments_updated_at
  before update on public.experience_role_assignments
  for each row execute function public.set_updated_at();

alter table public.experience_role_assignments enable row level security;
revoke all on table public.experience_role_assignments from public, anon, authenticated;
grant select on table public.experience_role_assignments to authenticated;
grant all on table public.experience_role_assignments to service_role;

drop policy if exists experience_role_assignments_read on public.experience_role_assignments;
create policy experience_role_assignments_read
  on public.experience_role_assignments for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists experience_role_assignments_owner_write on public.experience_role_assignments;
create policy experience_role_assignments_owner_write
  on public.experience_role_assignments for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- 6. Extend Audit Log Entity Type Check
-- ---------------------------------------------------------------------------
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
      'social_account',
      'automation',
      'role_assignment',
      'workflow'
    )
  );
