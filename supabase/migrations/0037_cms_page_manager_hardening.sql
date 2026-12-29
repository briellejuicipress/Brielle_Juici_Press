-- 0037_cms_page_manager_hardening.sql
-- Adds database-level protection preventing CMS experience_pages overrides on
-- checkout, authentication, admin, payment, legal compliance, and API routes.

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'experience_pages_no_protected_routes_check'
  ) then
    alter table public.experience_pages
      add constraint experience_pages_no_protected_routes_check check (
        lower(route_path) !~ '^/(admin|api|auth|login|account|checkout|orders|payment|payments|privacy|privacy-policy|terms|terms-of-service|robots\.txt|sitemap\.xml|llms\.txt|manifest\.webmanifest|opengraph-image|logo\.png|favicon\.ico)(/|$)'
      );
  end if;
end $$;
