-- Phase: Christmas Festive Packages (Royal Box, Golden Box, Festive Box)
-- Upserts the Packages category, the 3 curated Christmas festive cold-pressed boxes,
-- inventory availability, and 350ml package variant definitions.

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

insert into public.categories (id, name, slug, description, display_order, is_active)
values (
  'c0000000-0000-4000-8000-000000000005',
  'Packages',
  'packages',
  'Curated Christmas festive gift boxes & multi-bottle cold-pressed bundles',
  5,
  true
)
on conflict (id) do update
set
  name = excluded.name,
  slug = excluded.slug,
  description = excluded.description,
  display_order = excluded.display_order,
  is_active = excluded.is_active,
  updated_at = now();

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
values
  (
    'a0000000-0000-4000-8000-000000000201',
    'c0000000-0000-4000-8000-000000000005',
    'THE ROYAL BOX',
    'the-royal-box',
    '60 × 350ml Bottles',
    'Our flagship Christmas festive hamper featuring 60 chilled 350ml bottles of 100% cold-pressed BRIELLE juice across our full signature assortment — pressed fresh in Accra with zero added sugar and zero added water for corporate gifting, family celebrations, and festive hosting.',
    'BJP-PKG-ROYAL-60',
    1499.00,
    'GHS',
    '/products/the-royal-box.png',
    array['Pineapple', 'Mint', 'Passionfruit', 'Watermelon', 'Beetroot', 'Hibiscus', 'Ginger', 'Citrus']::text[],
    '{"calories": 118, "carbs": 27, "protein": 1, "fat": 0}'::jsonb,
    0,
    0,
    true,
    true
  ),
  (
    'a0000000-0000-4000-8000-000000000202',
    'c0000000-0000-4000-8000-000000000005',
    'THE GOLDEN BOX',
    'the-golden-box',
    '40 × 350ml Bottles',
    'An executive Christmas festive collection of 40 chilled 350ml cold-pressed juice bottles spanning Cool Tropics, Golden Passion, Crimson Gold, Ginger Zing, Tropic Mist, and Sweet Melon — pure sun-ripened Ghanaian fruit with zero added sugar or water.',
    'BJP-PKG-GOLDEN-40',
    999.00,
    'GHS',
    '/products/the-golden-box.png',
    array['Pineapple', 'Passionfruit', 'Citrus', 'Fresh Ginger', 'Watermelon', 'Soursop', 'Banana', 'Mint']::text[],
    '{"calories": 115, "carbs": 26, "protein": 1, "fat": 0}'::jsonb,
    0,
    0,
    true,
    true
  ),
  (
    'a0000000-0000-4000-8000-000000000203',
    'c0000000-0000-4000-8000-000000000005',
    'THE FESTIVE BOX',
    'the-festive-box',
    '24 × 350ml Bottles',
    'A curated holiday gift box filled with 24 chilled 350ml cold-pressed bottles across BRIELLE''s six signature blends — ideal for festive dinner tables, wellness gifting, and refreshing Christmas gatherings across Accra.',
    'BJP-PKG-FESTIVE-24',
    599.00,
    'GHS',
    '/products/the-festive-box.png',
    array['Pineapple', 'Watermelon', 'Mint', 'Passionfruit', 'Beetroot', 'Ginger', 'Citrus', 'Soursop']::text[],
    '{"calories": 112, "carbs": 25, "protein": 1, "fat": 0}'::jsonb,
    0,
    0,
    true,
    true
  )
on conflict (id) do update
set
  category_id = excluded.category_id,
  name = excluded.name,
  slug = excluded.slug,
  subtitle = excluded.subtitle,
  description = excluded.description,
  sku = excluded.sku,
  price = excluded.price,
  currency = excluded.currency,
  image_url = excluded.image_url,
  ingredients = excluded.ingredients,
  nutrition = excluded.nutrition,
  is_featured = excluded.is_featured,
  is_active = excluded.is_active,
  updated_at = now();

insert into public.inventory (product_id, available_quantity, reorder_level)
values
  ('a0000000-0000-4000-8000-000000000201', 25, 5),
  ('a0000000-0000-4000-8000-000000000202', 25, 5),
  ('a0000000-0000-4000-8000-000000000203', 30, 5)
on conflict (product_id) do update
set
  available_quantity = greatest(public.inventory.available_quantity, excluded.available_quantity),
  reorder_level = excluded.reorder_level,
  updated_at = now();

delete from public.product_variants
where product_id in (
  'a0000000-0000-4000-8000-000000000201',
  'a0000000-0000-4000-8000-000000000202',
  'a0000000-0000-4000-8000-000000000203'
);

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
values
  (
    'b0000000-0000-4000-8000-000000000201',
    'a0000000-0000-4000-8000-000000000201',
    350,
    '60 × 350ml Bottles',
    'BJP-PKG-ROYAL-60-350ML',
    1499.00,
    'GHS',
    1,
    true
  ),
  (
    'b0000000-0000-4000-8000-000000000202',
    'a0000000-0000-4000-8000-000000000202',
    350,
    '40 × 350ml Bottles',
    'BJP-PKG-GOLDEN-40-350ML',
    999.00,
    'GHS',
    1,
    true
  ),
  (
    'b0000000-0000-4000-8000-000000000203',
    'a0000000-0000-4000-8000-000000000203',
    350,
    '24 × 350ml Bottles',
    'BJP-PKG-FESTIVE-24-350ML',
    599.00,
    'GHS',
    1,
    true
  );
