-- 0027_editorial_articles.sql
-- Versioned SEO editorial & educational publishing table with mandatory approval gating.
-- Articles default to 'draft' and cannot enter 'published' without explicit approval.

create table if not exists public.editorial_articles (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 5 and 200),
  seo_title text not null check (char_length(trim(seo_title)) between 5 and 160),
  meta_description text not null check (char_length(trim(meta_description)) between 20 and 320),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 140),
  category text not null check (category in ('brand', 'product-education', 'customer-info', 'informational')),
  excerpt text not null default '',
  content_markdown text not null default '',
  featured_image_url text,
  featured_image_alt text not null default '',
  author_name text not null default 'BRIELLE JUICI PRESS Editorial',
  publisher_name text not null default 'BRIELLE JUICI PRESS',
  canonical_url text,
  target_keyword text not null default '',
  search_intent text not null default 'informational'
    check (search_intent in ('informational', 'commercial', 'transactional', 'navigational')),
  internal_links jsonb not null default '[]'::jsonb,
  related_product_slugs text[] not null default '{}'::text[],
  sources jsonb not null default '[]'::jsonb,
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'approved', 'published', 'archived')),
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint editorial_articles_publish_requires_approval check (
    status <> 'published'
    or (approved_at is not null and published_at is not null)
  )
);

create index if not exists editorial_articles_status_published_idx
  on public.editorial_articles (status, published_at desc);

create index if not exists editorial_articles_category_idx
  on public.editorial_articles (category, updated_at desc);

drop trigger if exists editorial_articles_set_updated_at on public.editorial_articles;
create trigger editorial_articles_set_updated_at
  before update on public.editorial_articles
  for each row
  execute function public.set_updated_at();

alter table public.editorial_articles enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'editorial_articles'
      and policyname = 'editorial_articles_public_read'
  ) then
    create policy editorial_articles_public_read
      on public.editorial_articles
      for select
      using (
        status = 'published'
        and approved_at is not null
        and published_at is not null
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'editorial_articles'
      and policyname = 'editorial_articles_staff_read'
  ) then
    create policy editorial_articles_staff_read
      on public.editorial_articles
      for select
      using (public.is_staff());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'editorial_articles'
      and policyname = 'editorial_articles_manager_write'
  ) then
    create policy editorial_articles_manager_write
      on public.editorial_articles
      for all
      using (public.is_manager())
      with check (public.is_manager());
  end if;
end
$$;

grant select on public.editorial_articles to anon, authenticated;
