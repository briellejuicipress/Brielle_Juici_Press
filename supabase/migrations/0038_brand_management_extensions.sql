-- 0038_brand_management_extensions.sql
-- Brand Management extensions:
-- 1. Brand documents (PDF) support in Asset Library and Supabase Storage bucket
-- 2. Template Library archiving and expanded category taxonomy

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
      'seasonal',
      'logo',
      'icon',
      'illustration',
      'background',
      'favicon',
      'document'
    )
  );

alter table public.experience_media_assets
  drop constraint if exists experience_media_assets_media_kind_check;

alter table public.experience_media_assets
  add constraint experience_media_assets_media_kind_check check (
    media_kind in ('image', 'video', 'lottie', 'vector', 'document')
  );

alter table public.experience_templates
  add column if not exists is_archived boolean not null default false;

create index if not exists experience_templates_archived_idx
  on public.experience_templates (is_archived, is_system desc, updated_at desc);

alter table public.experience_templates
  drop constraint if exists experience_templates_category_check;

alter table public.experience_templates
  add constraint experience_templates_category_check check (
    category in (
      'landing',
      'homepage',
      'campaign',
      'seasonal',
      'promo',
      'hero',
      'product_showcase',
      'product_card',
      'featured_collections',
      'announcements',
      'social',
      'banner'
    )
  );

update storage.buckets
set allowed_mime_types = array[
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'video/mp4',
  'video/webm',
  'application/pdf'
]::text[]
where id = 'experience-media';
