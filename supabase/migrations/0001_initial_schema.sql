-- 0001_initial_schema.sql
-- Core enums, tables, constraints and indexes for BRIELLE JUICI PRESS.

create extension if not exists pgcrypto;

create type public.user_role as enum ('customer', 'staff', 'manager', 'admin', 'super_admin');
create type public.account_status as enum ('active', 'suspended', 'pending_verification');
create type public.order_status as enum ('pending', 'processing', 'shipped', 'delivered', 'cancelled');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded');
create type public.payment_method as enum ('mtn_momo', 'telecel_cash', 'at_money', 'card', 'cod', 'bank_transfer');
create type public.campaign_status as enum ('draft', 'scheduled', 'active', 'paused', 'expired');
create type public.discount_type as enum ('percentage', 'fixed');
create type public.inventory_movement_type as enum ('restock', 'sale', 'adjustment', 'damage', 'return', 'transfer');
create type public.moderation_status as enum ('pending', 'approved', 'rejected');

create sequence public.order_number_seq start with 1;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null,
  phone text,
  avatar_url text,
  account_status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index profiles_email_lower_key on public.profiles (lower(email)) where email <> '';

create table public.roles (
  name public.user_role primary key,
  rank integer not null unique,
  description text,
  created_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.user_role not null references public.roles (name) on update cascade,
  granted_by uuid references public.profiles (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create index user_roles_role_idx on public.user_roles (role);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  name text not null,
  slug text not null unique,
  subtitle text,
  description text,
  sku text unique,
  price numeric(10, 2) not null check (price >= 0),
  currency text not null default 'GHS',
  image_url text,
  ingredients text[] not null default array[]::text[],
  nutrition jsonb not null default '{}'::jsonb,
  rating numeric(2, 1) check (rating is null or (rating >= 0 and rating <= 5)),
  review_count integer not null default 0 check (review_count >= 0),
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_category_idx on public.products (category_id);
create index products_active_idx on public.products (is_active);

create table public.inventory (
  product_id uuid primary key references public.products (id) on delete cascade,
  available_quantity integer not null default 0 check (available_quantity >= 0),
  reorder_level integer not null default 10 check (reorder_level >= 0),
  updated_at timestamptz not null default now()
);

create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null default 'Home',
  recipient_name text not null,
  phone text not null,
  address_line1 text not null,
  address_line2 text,
  area text,
  city text not null default 'Accra',
  region text not null default 'Greater Accra',
  delivery_instructions text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index customer_addresses_user_idx on public.customer_addresses (user_id);
create unique index customer_addresses_one_default_idx on public.customer_addresses (user_id) where is_default;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid references public.profiles (id) on delete set null,
  contact_name text not null check (length(btrim(contact_name)) > 0),
  contact_email text,
  contact_phone text not null check (length(btrim(contact_phone)) > 0),
  subtotal numeric(10, 2) not null default 0 check (subtotal >= 0),
  delivery_fee numeric(10, 2) not null default 0 check (delivery_fee >= 0),
  discount numeric(10, 2) not null default 0 check (discount >= 0),
  total numeric(10, 2) not null default 0 check (total >= 0),
  currency text not null default 'GHS',
  status public.order_status not null default 'pending',
  payment_status public.payment_status not null default 'pending',
  delivery_address text,
  delivery_area text,
  delivery_city text,
  delivery_region text,
  delivery_instructions text,
  placed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  legacy_source text,
  legacy_id text
);

alter table public.orders
  alter column order_number set default ('BRL-' || lpad(nextval('public.order_number_seq')::text, 6, '0'));

grant usage, select on sequence public.order_number_seq to anon, authenticated;

create index orders_customer_idx on public.orders (customer_id, placed_at desc);
create index orders_status_idx on public.orders (status);
create index orders_placed_at_idx on public.orders (placed_at desc);
alter table public.orders
  add constraint orders_legacy_key unique (legacy_source, legacy_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  product_slug text,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  line_total numeric(10, 2) not null default 0 check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  customer_id uuid references public.profiles (id) on delete set null,
  provider text not null default 'paystack',
  provider_reference text,
  amount numeric(10, 2) not null check (amount >= 0),
  currency text not null default 'GHS',
  payment_method public.payment_method,
  status public.payment_status not null default 'pending',
  paid_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.payments
  add constraint payments_provider_reference_key unique (provider, provider_reference);
create index payments_order_idx on public.payments (order_id);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  status public.campaign_status not null default 'draft',
  discount_type public.discount_type not null,
  discount_value numeric(10, 2) not null check (discount_value > 0),
  min_order_amount numeric(10, 2) not null default 0 check (min_order_amount >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  max_uses integer check (max_uses is null or max_uses > 0),
  uses_count integer not null default 0 check (uses_count >= 0),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint campaigns_percentage_max check (discount_type <> 'percentage' or discount_value <= 100),
  constraint campaigns_window check (starts_at is null or ends_at is null or ends_at > starts_at)
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references public.campaigns (id) on delete set null,
  code text not null unique check (code = upper(code)),
  discount_type public.discount_type not null,
  discount_value numeric(10, 2) not null check (discount_value > 0),
  min_order_amount numeric(10, 2) not null default 0 check (min_order_amount >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint coupons_percentage_max check (discount_type <> 'percentage' or discount_value <= 100)
);

create index coupons_campaign_idx on public.coupons (campaign_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  rating integer not null check (rating between 1 and 5),
  title text,
  content text,
  moderation_status public.moderation_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reviews_product_idx on public.reviews (product_id, moderation_status);
create index reviews_customer_idx on public.reviews (customer_id);
create unique index reviews_one_per_product_idx on public.reviews (customer_id, product_id);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  movement_type public.inventory_movement_type not null,
  quantity integer not null check (quantity <> 0),
  reason text,
  reference_order_id uuid references public.orders (id) on delete set null,
  performed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index inventory_movements_product_idx on public.inventory_movements (product_id, created_at desc);

create table public.store_settings (
  id boolean primary key default true check (id),
  business_name text not null default 'BRIELLE JUICI PRESS',
  currency text not null default 'GHS',
  delivery_fee numeric(10, 2) not null default 15 check (delivery_fee >= 0),
  free_delivery_threshold numeric(10, 2) not null default 100 check (free_delivery_threshold >= 0),
  tax_rate numeric(5, 4) not null default 0 check (tax_rate >= 0),
  contact jsonb not null default '{}'::jsonb,
  opening_hours jsonb not null default '{}'::jsonb,
  notifications jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.inventory enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.campaigns enable row level security;
alter table public.coupons enable row level security;
alter table public.reviews enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.store_settings enable row level security;
