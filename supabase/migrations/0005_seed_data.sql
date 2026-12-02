-- 0005_seed_data.sql
-- Catalogue, storefront settings, campaigns/coupons and the 12 legacy orders.

insert into public.categories (id, name, slug, description, display_order, is_active) values
  ('c0000000-0000-4000-8000-000000000001', 'Classic', 'classic', 'Everyday cold-pressed favourites', 1, true),
  ('c0000000-0000-4000-8000-000000000002', 'Tropical', 'tropical', 'Bright, sun-ripened tropical blends', 2, true),
  ('c0000000-0000-4000-8000-000000000003', 'Detox', 'detox', 'Clean green juices for reset days', 3, true),
  ('c0000000-0000-4000-8000-000000000004', 'Wellness', 'wellness', 'Functional juices for daily balance', 4, true)
on conflict (slug) do nothing;

insert into public.products (
  id, category_id, name, slug, subtitle, description, price, currency, image_url,
  ingredients, nutrition, rating, review_count, is_featured, is_active
) values
  (
    'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
    'Watermelon Bliss', 'watermelon-bliss', 'Fresh watermelon & mint',
    'Fresh watermelon & mint. 100% natural, no added sugar.', 35, 'GHS', '/products/watermelon-bliss.png',
    array['Watermelon', 'Mint', 'Natural Flavour'],
    '{"calories": 48, "carbs": 12, "protein": 1, "fat": 0}'::jsonb, 4.9, 124, true, true
  ),
  (
    'a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002',
    'Pineapple Glow', 'pineapple-glow', 'Pineapple & ginger',
    'Sweet pineapple blended with fresh ginger for tropical immunity.', 40, 'GHS', '/products/pineapple-glow.png',
    array['Pineapple', 'Ginger', 'Natural Flavour'],
    '{"calories": 62, "carbs": 16, "protein": 1, "fat": 0}'::jsonb, 4.8, 98, false, true
  ),
  (
    'a0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000003',
    'Green Detox', 'green-detox', 'Kale, cucumber & lime',
    'Kale, cucumber & lime. Clean, crisp and packed with nutrients.', 42, 'GHS', '/products/green-detox.png',
    array['Kale', 'Cucumber', 'Lime', 'Ginger'],
    '{"calories": 38, "carbs": 9, "protein": 2, "fat": 0}'::jsonb, 4.7, 87, false, true
  ),
  (
    'a0000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000002',
    'Tropical Sunset', 'tropical-sunset', 'Mango, orange & passion fruit',
    'Mango, orange & passion fruit. A vibrant tropical blend.', 42, 'GHS', '/products/tropical-sunset.png',
    array['Mango', 'Orange', 'Passion Fruit'],
    '{"calories": 72, "carbs": 18, "protein": 1, "fat": 0}'::jsonb, 4.9, 156, false, true
  ),
  (
    'a0000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-000000000001',
    'Strawberry Boost', 'strawberry-boost', 'Strawberry & apple',
    'Fresh strawberries blended with crisp apple juice.', 38, 'GHS', '/products/strawberry-boost.png',
    array['Strawberry', 'Apple', 'Natural Flavour'],
    '{"calories": 55, "carbs": 14, "protein": 1, "fat": 0}'::jsonb, 4.6, 72, false, true
  ),
  (
    'a0000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000004',
    'Citrus Cleanse', 'citrus-cleanse', 'Orange, lemon & pineapple',
    'Orange, lemon & pineapple for a zesty immune boost.', 40, 'GHS', '/products/citrus-cleanse.png',
    array['Orange', 'Lemon', 'Pineapple'],
    '{"calories": 65, "carbs": 16, "protein": 1, "fat": 0}'::jsonb, 4.7, 63, false, true
  ),
  (
    'a0000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000004',
    'Beet Balance', 'beet-balance', 'Beetroot, apple & berries',
    'Beetroot, apple & mixed berries for energy and vitality.', 40, 'GHS', '/products/beet-balance.png',
    array['Beetroot', 'Apple', 'Mixed Berries'],
    '{"calories": 58, "carbs": 14, "protein": 1, "fat": 0}'::jsonb, 4.5, 48, false, true
  ),
  (
    'a0000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000003',
    'Herbal Refresh', 'herbal-refresh', 'Cucumber, mint & apple',
    'Cucumber, mint & apple. Calming, hydrating, and refreshing.', 37, 'GHS', '/products/herbal-refresh.png',
    array['Cucumber', 'Mint', 'Apple'],
    '{"calories": 32, "carbs": 8, "protein": 1, "fat": 0}'::jsonb, 4.6, 51, false, true
  )
on conflict (slug) do nothing;

insert into public.inventory (product_id, available_quantity, reorder_level) values
  ('a0000000-0000-4000-8000-000000000001', 120, 20),
  ('a0000000-0000-4000-8000-000000000002', 98, 20),
  ('a0000000-0000-4000-8000-000000000003', 76, 20),
  ('a0000000-0000-4000-8000-000000000004', 64, 20),
  ('a0000000-0000-4000-8000-000000000005', 32, 20),
  ('a0000000-0000-4000-8000-000000000006', 48, 20),
  ('a0000000-0000-4000-8000-000000000007', 48, 20),
  ('a0000000-0000-4000-8000-000000000008', 38, 20)
on conflict (product_id) do nothing;

insert into public.store_settings (
  id, business_name, currency, delivery_fee, free_delivery_threshold, tax_rate,
  contact, opening_hours, notifications
) values (
  true, 'BRIELLE JUICI PRESS', 'GHS', 15, 100, 0,
  '{"phone": "+233 24 567 8901", "email": "hello@briellejuicipress.com", "address": "East Legon, Accra, Ghana"}'::jsonb,
  '{"weekdays": "7:00 AM - 8:00 PM", "saturday": "8:00 AM - 6:00 PM", "sunday": "Closed"}'::jsonb,
  '{"orderUpdates": true, "deliveryUpdates": true, "promotions": false, "newsletter": true}'::jsonb
)
on conflict (id) do nothing;

insert into public.campaigns (
  id, name, description, status, discount_type, discount_value, min_order_amount, is_active
) values
  ('b0000000-0000-4000-8000-000000000001', 'Reset & Detox', '20% off orders above GH₵ 50', 'active', 'percentage', 20, 50, true),
  ('b0000000-0000-4000-8000-000000000002', 'Free Detox', 'GH₵ 35 off orders above GH₵ 100', 'active', 'fixed', 35, 100, true),
  ('b0000000-0000-4000-8000-000000000003', 'Accra Office', '15% off office orders above GH₵ 120', 'active', 'percentage', 15, 120, true),
  ('b0000000-0000-4000-8000-000000000004', 'Independence Day', 'GH₵ 20 Independence Day voucher', 'active', 'fixed', 20, 80, true)
on conflict (id) do nothing;

insert into public.coupons (
  id, campaign_id, code, discount_type, discount_value, min_order_amount, is_active
) values
  ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'RESET20', 'percentage', 20, 50, true),
  ('d0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'DETOXFREE', 'fixed', 35, 100, true),
  ('d0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000003', 'ACCRAOFFICE', 'percentage', 15, 120, true),
  ('d0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000004', 'GHANA68', 'fixed', 20, 80, true)
on conflict (code) do nothing;

insert into public.orders (
  order_number, contact_name, contact_email, contact_phone, subtotal, delivery_fee, discount, total,
  status, payment_status, delivery_address, delivery_area, placed_at, legacy_source, legacy_id
) values
  ('ORD-1050', 'Nana Mensah', 'nana.mensah@gmail.com', '+233 24 567 8901', 155, 0, 0, 155, 'processing', 'pending', '14 Boundary Road, near American House', 'East Legon', '2026-10-20T14:49:38.023Z', 'local_store', 'ORD-1050'),
  ('ORD-1049', 'Akosua Darko', 'akosua@gmail.com', '+233 24 999 8888', 114, 0, 0, 114, 'processing', 'pending', 'Trassaco Valley, East Legon', 'East Legon', '2026-10-20T14:42:00.068Z', 'local_store', 'ORD-1049'),
  ('ORD-1048', 'Nana Mensah', 'nana.mensah@gmail.com', '+233 24 567 8901', 120, 0, 0, 120, 'delivered', 'paid', 'Ashaley Botwe, Accra', 'Accra', '2026-10-20T14:42:00.065Z', 'local_store', 'ORD-1048'),
  ('ORD-1047', 'Ama Serwaa', 'ama.serwaa@gmail.com', '+233 50 123 4567', 95, 0, 0, 95, 'processing', 'pending', 'East Legon, Accra', 'Accra', '2026-10-20T14:42:00.065Z', 'local_store', 'ORD-1047'),
  ('ORD-1046', 'Kojo Boateng', 'kojo.boateng@gmail.com', '+233 20 987 6543', 160, 0, 0, 160, 'delivered', 'paid', 'Cantonments, Accra', 'Accra', '2026-10-20T14:42:00.065Z', 'local_store', 'ORD-1046'),
  ('ORD-1045', 'Efua Asante', 'efua.asante@gmail.com', '+233 54 321 0987', 85, 0, 0, 85, 'pending', 'pending', 'Tema, Ghana', 'Accra', '2026-10-20T14:42:00.065Z', 'local_store', 'ORD-1045'),
  ('ORD-1044', 'Kwadwo Darko', 'kwadwo.darko@gmail.com', '+233 55 678 5788', 240, 0, 0, 240, 'delivered', 'paid', 'Airport Hills, Accra', 'Accra', '2026-10-20T14:42:00.065Z', 'local_store', 'ORD-1044'),
  ('ORD-1043', 'Adwoa Yeboah', 'adwoa.yeboah@gmail.com', '+233 57 111 2222', 90, 0, 0, 90, 'processing', 'pending', 'Lapaz, Accra', 'Accra', '2026-10-20T14:42:00.065Z', 'local_store', 'ORD-1043'),
  ('ORD-1042', 'Isaac Mensah', 'isaac.mensah@gmail.com', '+233 27 333 4444', 135, 0, 0, 135, 'shipped', 'paid', 'Spintex, Accra', 'Accra', '2026-10-20T14:42:00.065Z', 'local_store', 'ORD-1042'),
  ('ORD-1041', 'Priscilla Osei', 'priscilla.osei@gmail.com', '+233 56 777 8888', 100, 0, 0, 100, 'delivered', 'paid', 'Achimota, Accra', 'Accra', '2026-10-20T14:42:00.065Z', 'local_store', 'ORD-1041'),
  ('ORD-1040', 'Samuel Ofori', 'samuel.ofori@gmail.com', '+233 24 444 6666', 45, 0, 0, 45, 'cancelled', 'refunded', 'Adabraka, Accra', 'Accra', '2026-10-20T14:42:00.065Z', 'local_store', 'ORD-1040'),
  ('ORD-1039', 'Rita Agyemang', 'rita.agyemang@gmail.com', '+233 53 222 1111', 190, 0, 0, 190, 'delivered', 'paid', 'Legon, Accra', 'Accra', '2026-10-20T14:42:00.066Z', 'local_store', 'ORD-1039');

with item_rows (legacy_id, product_name, quantity, unit_price) as (
  values
    ('ORD-1050', 'Watermelon Bliss', 1, 35),
    ('ORD-1050', 'Pineapple Glow', 1, 40),
    ('ORD-1050', 'Tropical Sunset', 1, 42),
    ('ORD-1050', 'Strawberry Boost', 1, 38),
    ('ORD-1049', 'Watermelon Bliss', 2, 35),
    ('ORD-1049', 'Green Detox', 1, 44),
    ('ORD-1048', 'Watermelon Bliss', 1, 35),
    ('ORD-1048', 'Pineapple Glow', 1, 40),
    ('ORD-1048', 'Green Detox', 1, 42),
    ('ORD-1047', 'Watermelon Bliss', 1, 35),
    ('ORD-1047', 'Green Detox', 1, 42),
    ('ORD-1046', 'Watermelon Bliss', 1, 35),
    ('ORD-1046', 'Green Detox', 1, 42),
    ('ORD-1045', 'Watermelon Bliss', 1, 35),
    ('ORD-1045', 'Green Detox', 1, 42),
    ('ORD-1044', 'Watermelon Bliss', 1, 35),
    ('ORD-1044', 'Green Detox', 1, 42),
    ('ORD-1043', 'Watermelon Bliss', 1, 35),
    ('ORD-1043', 'Green Detox', 1, 42),
    ('ORD-1042', 'Watermelon Bliss', 1, 35),
    ('ORD-1042', 'Green Detox', 1, 42),
    ('ORD-1041', 'Watermelon Bliss', 1, 35),
    ('ORD-1041', 'Green Detox', 1, 42),
    ('ORD-1040', 'Watermelon Bliss', 1, 35),
    ('ORD-1040', 'Green Detox', 1, 42),
    ('ORD-1039', 'Watermelon Bliss', 1, 35),
    ('ORD-1039', 'Green Detox', 1, 42)
)
insert into public.order_items (order_id, product_id, product_name, product_slug, quantity, unit_price, line_total)
select o.id, p.id, i.product_name, p.slug, i.quantity, i.unit_price, round(i.quantity * i.unit_price, 2)
from item_rows i
join public.orders o on o.legacy_id = i.legacy_id
left join public.products p on p.name = i.product_name;
