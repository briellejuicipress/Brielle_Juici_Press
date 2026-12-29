-- 0030_motion_media_engine.sql
-- Adds global Motion & Effects Engine configuration to experience_brand_settings,
-- extends experience_media_assets for responsive video delivery (mobile fallback,
-- WebM source, poster image, compression metadata, and campaign scheduling windows),
-- and widens version/audit constraints to record 'motion' history safely.

alter table public.experience_brand_settings
  add column if not exists motion_settings jsonb not null default '{
    "presetId": "brielle-signature",
    "speed": "normal",
    "intensity": "balanced",
    "respectReducedMotion": true,
    "respectLowBandwidthAndBattery": true,
    "mobileFallback": {
      "strategy": "poster-only",
      "disable3dOnMobile": true,
      "disableParallaxOnMobile": true,
      "disableFloatingFruitOnMobile": false
    },
    "mediaBindings": {
      "heroDesktopVideoUrl": null,
      "heroMobileVideoUrl": null,
      "heroWebmVideoUrl": null,
      "heroPosterUrl": "/images/hero-bottles.png",
      "showcaseDesktopVideoUrl": null,
      "showcaseMobileVideoUrl": null,
      "showcaseWebmVideoUrl": null,
      "showcasePosterUrl": "/images/hero-bottles.png"
    },
    "effects": {
      "cinematicHeroTransitions": true,
      "heroBottleEntrance": true,
      "smoothImageReveals": true,
      "scrollReveals": true,
      "parallaxDepth": true,
      "floatingFruitElements": true,
      "animatedGradients": true,
      "ambient3dHero": true,
      "interactive3dBottle": true,
      "ctaMicrointeractions": true,
      "smoothDesktopScroll": true,
      "heroBackgroundVideo": true,
      "showcaseVideos": true
    },
    "currentVersion": 1,
    "updatedAt": "2026-01-01T00:00:00.000Z"
  }'::jsonb;

alter table public.experience_media_assets
  add column if not exists poster_url text,
  add column if not exists mobile_video_url text,
  add column if not exists webm_url text,
  add column if not exists duration_sec numeric check (duration_sec is null or duration_sec >= 0),
  add column if not exists scheduled_start_at timestamptz,
  add column if not exists scheduled_end_at timestamptz,
  add column if not exists compression_notes text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'experience_media_assets_schedule_window_check'
  ) then
    alter table public.experience_media_assets
      add constraint experience_media_assets_schedule_window_check check (
        scheduled_end_at is null or scheduled_start_at is null or scheduled_end_at > scheduled_start_at
      );
  end if;
end $$;

alter table public.experience_versions
  drop constraint if exists experience_versions_entity_type_check;

alter table public.experience_versions
  add constraint experience_versions_entity_type_check check (
    entity_type in ('page', 'theme', 'campaign', 'brand', 'motion')
  );

alter table public.experience_audit_log
  drop constraint if exists experience_audit_log_entity_type_check;

alter table public.experience_audit_log
  add constraint experience_audit_log_entity_type_check check (
    entity_type in ('page', 'section', 'theme', 'campaign', 'media', 'brand', 'template', 'motion')
  );

drop policy if exists experience_media_public_read on public.experience_media_assets;
create policy experience_media_public_read
  on public.experience_media_assets for select to anon, authenticated
  using (
    is_archived = false
    and (scheduled_start_at is null or scheduled_start_at <= now())
    and (scheduled_end_at is null or scheduled_end_at > now())
  );
