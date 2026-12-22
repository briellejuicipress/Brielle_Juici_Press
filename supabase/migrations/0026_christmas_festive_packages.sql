-- 0026_christmas_festive_packages.sql
-- Ensure the Christmas festive Packages category and flagship gift boxes are
-- cleanly version-controlled and idempotently synchronized:
--   - THE ROYAL BOX   (GHS 1,499 — 60 x 350ml Bottles)
--   - THE GOLDEN BOX  (GHS   999 — 40 x 350ml Bottles)
--   - THE FESTIVE BOX (GHS   599 — 24 x 350ml Bottles)

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  size_ml integer not null check (size_ml > 0),
  label text not null,
  sku text unique,
  price numeric(10, 2) not null check (price >= 0),
  currency text not null default 'GHS',
  sort_order integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_variants_product_size_key unique (product_id, size_ml)
);

create index if not exists product_variants_product_idx
  on public.product_variants (product_id, sort_order, size_ml);

alter table public.product_variants enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'product_variants' and policyname = 'product_variants_public_read'
  ) then
    create policy product_variants_public_read
      on public.product_variants
      for select
      using (
        is_active
        and exists (
          select 1 from public.products p
          where p.id = product_variants.product_id
            and p.is_active
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'product_variants' and policyname = 'product_variants_staff_read'
  ) then
    create policy product_variants_staff_read
      on public.product_variants
      for select
      using (public.is_staff());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'product_variants' and policyname = 'product_variants_manager_write'
  ) then
    create policy product_variants_manager_write
      on public.product_variants
      for all
      using (public.is_manager())
      with check (public.is_manager());
  end if;
end
$$;

grant select on public.product_variants to anon, authenticated;

insert into public.categories (id, name, slug, description, display_order, is_active)
values (
  'c0000000-0000-4000-8000-000000000005',
  'Packages',
  'packages',
  'Curated Christmas festive gift boxes & multi-bottle cold-pressed bundles',
  5,
  true
)
on conflict (slug) do update
set
  name = excluded.name,
  description = excluded.description,
  display_order = excluded.display_order,
  is_active = true,
  updated_at = now();

with pkg_cat as (
  select id from public.categories where slug = 'packages' limit 1
),
upserted_products as (
  insert into public.products (
    id,
    category_id,
    name,
    slug,
    subtitle,
    description,
    sku,
    price,
    currency,
    image_url,
    ingredients,
    nutrition,
    rating,
    review_count,
    is_featured,
    is_active
  )
  select
    v.id,
    pkg_cat.id,
    v.name,
    v.slug,
    v.subtitle,
    v.description,
    v.sku,
    v.price,
    'GHS',
    v.image_url,
    v.ingredients,
    v.nutrition,
    coalesce(v.rating, 0),
    0,
    true,
    true
  from pkg_cat
  cross join (
    values
      (
        'a0000000-0000-4000-8000-000000000201'::uuid,
        'THE ROYAL BOX',
        'the-royal-box',
        '60 × 350ml Bottles',
        'Our flagship Christmas festive hamper featuring 60 chilled 350ml bottles of 100% cold-pressed BRIELLE juice across our full signature assortment — pressed fresh in Accra with zero added sugar and zero added water for corporate gifting, family celebrations, and festive hosting.',
        'BJP-PKG-ROYAL-60',
        1499.00::numeric(10, 2),
        '/products/the-royal-box.png',
        array['Pineapple', 'Mint', 'Passionfruit', 'Watermelon', 'Beetroot', 'Hibiscus', 'Ginger', 'Citrus']::text[],
        '{"calories":118,"carbs":27,"protein":1,"fat":0}'::jsonb,
        0::numeric(2, 1)
      ),
      (
        'a0000000-0000-4000-8000-000000000202'::uuid,
        'THE GOLDEN BOX',
        'the-golden-box',
        '40 × 350ml Bottles',
        'An executive Christmas festive collection of 40 chilled 350ml cold-pressed juice bottles spanning Cool Tropics, Golden Passion, Crimson Gold, Ginger Zing, Tropic Mist, and Sweet Melon — pure sun-ripened Ghanaian fruit with zero added sugar or water.',
        'BJP-PKG-GOLDEN-40',
        999.00::numeric(10, 2),
        '/products/the-golden-box.png',
        array['Pineapple', 'Passionfruit', 'Citrus', 'Fresh Ginger', 'Watermelon', 'Soursop', 'Banana', 'Mint']::text[],
        '{"calories":115,"carbs":26,"protein":1,"fat":0}'::jsonb,
        0::numeric(2, 1)
      ),
      (
        'a0000000-0000-4000-8000-000000000203'::uuid,
        'THE FESTIVE BOX',
        'the-festive-box',
        '24 × 350ml Bottles',
        'A curated holiday gift box filled with 24 chilled 350ml cold-pressed bottles across BRIELLE''s six signature blends — ideal for festive dinner tables, wellness gifting, and refreshing Christmas gatherings across Accra.',
        'BJP-PKG-FESTIVE-24',
        599.00::numeric(10, 2),
        '/products/the-festive-box.png',
        array['Pineapple', 'Watermelon', 'Mint', 'Passionfruit', 'Beetroot', 'Ginger', 'Citrus', 'Soursop']::text[],
        '{"calories":112,"carbs":25,"protein":1,"fat":0}'::jsonb,
        0::numeric(2, 1)
      )
  ) as v(id, name, slug, subtitle, description, sku, price, image_url, ingredients, nutrition, rating)
  on conflict (slug) do update
  set
    category_id = excluded.category_id,
    name = excluded.name,
    subtitle = excluded.subtitle,
    description = excluded.description,
    sku = excluded.sku,
    price = excluded.price,
    currency = excluded.currency,
    image_url = excluded.image_url,
    ingredients = excluded.ingredients,
    nutrition = excluded.nutrition,
    is_featured = true,
    is_active = true,
    updated_at = now()
  returning id, slug, price
)
insert into public.inventory (product_id, available_quantity, reorder_level)
select
  up.id,
  case up.slug
    when 'the-royal-box' then 25
    when 'the-golden-box' then 25
    when 'the-festive-box' then 30
    else 20
  end,
  5
from upserted_products up
on conflict (product_id) do nothing;

insert into public.product_variants (
  id,
  product_id,
  size_ml,
  label,
  sku,
  price,
  currency,
  sort_order,
  is_active
)
select
  v.variant_id,
  p.id,
  350,
  v.label,
  v.sku,
  v.price,
  'GHS',
  1,
  true
from (
  values
    ('b0000000-0000-4000-8000-000000000201'::uuid, 'the-royal-box', '60 × 350ml Bottles', 'BJP-PKG-ROYAL-60-350ML', 1499.00::numeric(10, 2)),
    ('b0000000-0000-4000-8000-000000000202'::uuid, 'the-golden-box', '40 × 350ml Bottles', 'BJP-PKG-GOLDEN-40-350ML', 999.00::numeric(10, 2)),
    ('b0000000-0000-4000-8000-000000000203'::uuid, 'the-festive-box', '24 × 350ml Bottles', 'BJP-PKG-FESTIVE-24-350ML', 599.00::numeric(10, 2))
) as v(variant_id, product_slug, label, sku, price)
join public.products p on p.slug = v.product_slug
on conflict (product_id, size_ml) do update
set
  label = excluded.label,
  sku = excluded.sku,
  price = excluded.price,
  currency = excluded.currency,
  sort_order = excluded.sort_order,
  is_active = true,
  updated_at = now();
