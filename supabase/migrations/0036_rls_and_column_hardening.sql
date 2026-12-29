-- 0036_rls_and_column_hardening.sql
-- Locks direct anonymous and customer PostgREST access across experience_* tables so
-- internal draft_payload, approval_notes, actor UUIDs (*_by), and budget fields are
-- strictly inaccessible outside verified server APIs and authorized staff RLS policies.
-- Server-side SSR & /api/experience execute safely via service_role and return stripped DTOs.

-- 1. Drop permissive anonymous/customer read policies on experience CMS tables
drop policy if exists experience_pages_public_read on public.experience_pages;
drop policy if exists experience_sections_public_read on public.experience_sections;
drop policy if exists experience_themes_public_read on public.experience_themes;
drop policy if exists experience_campaigns_public_read on public.experience_campaigns;
drop policy if exists experience_brand_public_read on public.experience_brand_settings;
drop policy if exists experience_media_public_read on public.experience_media_assets;

-- 2. Revoke anonymous SELECT grants entirely (public visitors consume SSR & /api/experience)
revoke select on table public.experience_pages from public, anon;
revoke select on table public.experience_sections from public, anon;
revoke select on table public.experience_themes from public, anon;
revoke select on table public.experience_campaigns from public, anon;
revoke select on table public.experience_brand_settings from public, anon;
revoke select on table public.experience_media_assets from public, anon;

-- 3. Tighten authenticated read policies strictly to staff+ roles (customers fail closed)
drop policy if exists experience_pages_staff_read on public.experience_pages;
create policy experience_pages_staff_read
  on public.experience_pages for select to authenticated
  using (public.is_staff());

drop policy if exists experience_sections_staff_read on public.experience_sections;
create policy experience_sections_staff_read
  on public.experience_sections for select to authenticated
  using (public.is_staff());

drop policy if exists experience_themes_staff_read on public.experience_themes;
create policy experience_themes_staff_read
  on public.experience_themes for select to authenticated
  using (public.is_staff());

drop policy if exists experience_campaigns_staff_read on public.experience_campaigns;
create policy experience_campaigns_staff_read
  on public.experience_campaigns for select to authenticated
  using (public.is_staff());

drop policy if exists experience_brand_staff_read on public.experience_brand_settings;
create policy experience_brand_staff_read
  on public.experience_brand_settings for select to authenticated
  using (public.is_staff());

drop policy if exists experience_media_staff_read on public.experience_media_assets;
create policy experience_media_staff_read
  on public.experience_media_assets for select to authenticated
  using (public.is_staff());

-- Preserve service_role full access for Next.js SSR, cron scheduler, and verified admin APIs
grant all on table public.experience_pages to service_role;
grant all on table public.experience_sections to service_role;
grant all on table public.experience_themes to service_role;
grant all on table public.experience_campaigns to service_role;
grant all on table public.experience_brand_settings to service_role;
grant all on table public.experience_media_assets to service_role;
