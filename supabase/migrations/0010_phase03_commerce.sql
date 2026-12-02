alter table public.coupons
  add column if not exists max_discount_amount numeric(10, 2),
  add column if not exists max_uses_per_customer integer,
  add column if not exists allowed_customer_ids uuid[] not null default '{}'::uuid[],
  add column if not exists stackable boolean not null default false;

alter table public.campaigns
  add column if not exists max_discount_amount numeric(10, 2);

alter table public.store_settings
  add column if not exists whatsapp_number text,
  add column if not exists order_form_pricing jsonb not null default '{}'::jsonb;

update public.store_settings
  set currency = 'GHS',
      delivery_fee = 10,
      free_delivery_threshold = 150,
      whatsapp_number = coalesce(whatsapp_number, '233593953835')
  where id = true;

create table if not exists public.order_idempotency_keys (
  key text primary key check (length(key) between 8 and 100),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  request_hash text not null check (length(request_hash) = 64),
  order_id uuid references public.orders (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists order_idempotency_keys_customer_idx
  on public.order_idempotency_keys (customer_id, created_at desc);

alter table public.order_idempotency_keys enable row level security;

drop policy if exists order_idempotency_keys_select_own on public.order_idempotency_keys;
create policy order_idempotency_keys_select_own
  on public.order_idempotency_keys for select to authenticated
  using (customer_id = auth.uid() or public.is_staff());

create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  discount_amount numeric(10, 2) not null default 0 check (discount_amount >= 0),
  redeemed_at timestamptz not null default now(),
  unique (coupon_id, order_id)
);

create index if not exists coupon_redemptions_customer_idx
  on public.coupon_redemptions (coupon_id, customer_id);

alter table public.coupon_redemptions enable row level security;

drop policy if exists coupon_redemptions_select_own on public.coupon_redemptions;
create policy coupon_redemptions_select_own
  on public.coupon_redemptions for select to authenticated
  using (customer_id = auth.uid() or public.is_staff());

create or replace function public.prevent_product_delete_with_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.order_items where product_id = old.id) then
    raise exception 'Product has order history; archive it instead of deleting' using errcode = '23514';
  end if;
  return old;
end;
$$;

drop trigger if exists prevent_product_delete_with_history on public.products;
create trigger prevent_product_delete_with_history
  before delete on public.products
  for each row execute function public.prevent_product_delete_with_history();

create or replace function public.create_brielle_order(
  p_customer_id uuid,
  p_contact_name text,
  p_contact_email text,
  p_contact_phone text,
  p_delivery_address text,
  p_delivery_area text,
  p_delivery_instructions text,
  p_payment_method public.payment_method,
  p_payment_provider text,
  p_card_last4 text,
  p_coupon_code text,
  p_items jsonb,
  p_idempotency_key text,
  p_request_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.order_idempotency_keys%rowtype;
  v_coupon public.coupons%rowtype;
  v_campaign public.campaigns%rowtype;
  v_order_id uuid;
  v_order_number text;
  v_item jsonb;
  v_product_id uuid;
  v_product_name text;
  v_product_slug text;
  v_product_price numeric(10, 2);
  v_currency text := 'GHS';
  v_available integer;
  v_quantity integer;
  v_raw_subtotal numeric(10, 2) := 0;
  v_discount numeric(10, 2) := 0;
  v_max_discount numeric(10, 2);
  v_delivery_fee numeric(10, 2) := 10;
  v_free_threshold numeric(10, 2) := 150;
  v_discounted_subtotal numeric(10, 2);
  v_total numeric(10, 2);
  v_customer_count integer;
begin
  if p_customer_id is null then
    raise exception 'Customer identity is required' using errcode = '22004';
  end if;

  if p_idempotency_key is null or length(btrim(p_idempotency_key)) not between 8 and 100 then
    raise exception 'Invalid idempotency key' using errcode = '22023';
  end if;

  if p_request_hash is null or length(p_request_hash) <> 64 then
    raise exception 'Invalid request hash' using errcode = '22023';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'Invalid order items' using errcode = '22023';
  end if;

  select * into v_existing
  from public.order_idempotency_keys
  where key = btrim(p_idempotency_key)
  for update;

  if found then
    if v_existing.request_hash <> p_request_hash then
      raise exception 'Idempotency key reused for a different request' using errcode = '22023';
    end if;

    if v_existing.order_id is not null then
      return (
        select jsonb_build_object(
          'id', o.id,
          'orderNumber', o.order_number,
          'subtotal', o.subtotal,
          'discount', o.discount,
          'deliveryFee', o.delivery_fee,
          'total', o.total,
          'currency', o.currency,
          'status', o.status,
          'paymentStatus', o.payment_status,
          'replayed', true
        )
        from public.orders o
        where o.id = v_existing.order_id
      );
    end if;

    raise exception 'Duplicate order submission in progress' using errcode = '23505';
  end if;

  insert into public.order_idempotency_keys (key, customer_id, request_hash)
  values (btrim(p_idempotency_key), p_customer_id, p_request_hash);

  if
    (select count(*) from jsonb_array_elements(p_items) as item(value))
    <> (select count(distinct value->>'productId') from jsonb_array_elements(p_items) as item(value))
  then
    raise exception 'Duplicate product in order' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) as item(value)
  loop
    v_product_id := (v_item->>'productId')::uuid;
    v_quantity := (v_item->>'quantity')::integer;

    if v_quantity is null or v_quantity <= 0 or v_quantity > 100 then
      raise exception 'Invalid item quantity' using errcode = '22023';
    end if;

    select p.name, p.slug, p.price, p.currency, i.available_quantity
      into v_product_name, v_product_slug, v_product_price, v_currency, v_available
    from public.products p
    join public.inventory i on i.product_id = p.id
    where p.id = v_product_id and p.is_active = true
    for update of i;

    if not found then
      raise exception 'Product unavailable: %', v_product_id using errcode = '22023';
    end if;

    if v_available < v_quantity then
      raise exception 'Insufficient stock for %', v_product_name using errcode = '22023';
    end if;

    v_raw_subtotal := v_raw_subtotal + round(v_product_price * v_quantity, 2);
  end loop;

  select delivery_fee, free_delivery_threshold
    into v_delivery_fee, v_free_threshold
  from public.store_settings
  where id = true;

  if not found then
    v_delivery_fee := 10;
    v_free_threshold := 150;
  end if;

  if nullif(btrim(coalesce(p_coupon_code, '')), '') is not null then
    select * into v_coupon
    from public.coupons
    where code = upper(btrim(p_coupon_code))
    for update;

    if not found then
      raise exception 'Invalid coupon code' using errcode = '22023';
    end if;

    if not v_coupon.is_active
       or (v_coupon.expires_at is not null and v_coupon.expires_at <= now()) then
      raise exception 'Coupon is inactive or expired' using errcode = '22023';
    end if;

    if v_coupon.max_uses is not null and v_coupon.used_count >= v_coupon.max_uses then
      raise exception 'Coupon usage limit reached' using errcode = '22023';
    end if;

    if cardinality(v_coupon.allowed_customer_ids) > 0
       and not (p_customer_id = any(v_coupon.allowed_customer_ids)) then
      raise exception 'Coupon is not available to this customer' using errcode = '22023';
    end if;

    if v_coupon.max_uses_per_customer is not null then
      select count(*)
        into v_customer_count
      from public.coupon_redemptions
      where coupon_id = v_coupon.id and customer_id = p_customer_id;

      if v_customer_count >= v_coupon.max_uses_per_customer then
        raise exception 'Coupon usage limit reached' using errcode = '22023';
      end if;
    end if;

    if v_raw_subtotal < v_coupon.min_order_amount then
      raise exception 'Coupon minimum order not met' using errcode = '22023';
    end if;

    if v_coupon.campaign_id is not null then
      select * into v_campaign
      from public.campaigns
      where id = v_coupon.campaign_id
      for update;

      if not found
         or not v_campaign.is_active
         or v_campaign.status <> 'active'
         or (v_campaign.starts_at is not null and v_campaign.starts_at > now())
         or (v_campaign.ends_at is not null and v_campaign.ends_at <= now()) then
        raise exception 'Coupon campaign is unavailable' using errcode = '22023';
      end if;

      if v_campaign.max_uses is not null and v_campaign.uses_count >= v_campaign.max_uses then
        raise exception 'Coupon campaign usage limit reached' using errcode = '22023';
      end if;

      v_max_discount := v_campaign.max_discount_amount;
    end if;

    v_discount := case
      when v_coupon.discount_type = 'percentage'
        then round(v_raw_subtotal * v_coupon.discount_value / 100, 2)
      else round(v_coupon.discount_value, 2)
    end;

    if v_coupon.max_discount_amount is not null then
      v_max_discount := case
        when v_max_discount is null then v_coupon.max_discount_amount
        else least(v_max_discount, v_coupon.max_discount_amount)
      end;
    end if;

    if v_max_discount is not null then
      v_discount := least(v_discount, v_max_discount);
    end if;

    v_discount := least(v_discount, v_raw_subtotal);
  end if;

  v_discounted_subtotal := round(greatest(v_raw_subtotal - v_discount, 0), 2);

  if v_discounted_subtotal <= 0 or v_discounted_subtotal > v_free_threshold then
    v_delivery_fee := 0;
  end if;

  v_total := round(v_discounted_subtotal + v_delivery_fee, 2);

  insert into public.orders (
    customer_id,
    contact_name,
    contact_email,
    contact_phone,
    subtotal,
    delivery_fee,
    discount,
    total,
    currency,
    status,
    payment_status,
    delivery_address,
    delivery_area,
    delivery_instructions,
    placed_at
  )
  values (
    p_customer_id,
    btrim(p_contact_name),
    nullif(btrim(coalesce(p_contact_email, '')), ''),
    btrim(p_contact_phone),
    v_raw_subtotal,
    v_delivery_fee,
    v_discount,
    v_total,
    v_currency,
    'pending',
    'pending',
    btrim(p_delivery_address),
    nullif(btrim(coalesce(p_delivery_area, '')), ''),
    nullif(btrim(coalesce(p_delivery_instructions, '')), ''),
    now()
  )
  returning id, order_number into v_order_id, v_order_number;

  insert into public.order_items (
    order_id,
    product_id,
    product_name,
    product_slug,
    quantity,
    unit_price,
    line_total
  )
  select
    v_order_id,
    p.id,
    p.name,
    p.slug,
    (item.value->>'quantity')::integer,
    p.price,
    round(p.price * (item.value->>'quantity')::integer, 2)
  from jsonb_array_elements(p_items) as item(value)
  join public.products p on p.id = (item.value->>'productId')::uuid;

  insert into public.inventory_movements (
    product_id,
    movement_type,
    quantity,
    reason,
    reference_order_id,
    performed_by
  )
  select
    (item.value->>'productId')::uuid,
    'sale',
    (item.value->>'quantity')::integer,
    'Brielle checkout order ' || v_order_number,
    v_order_id,
    p_customer_id
  from jsonb_array_elements(p_items) as item(value);

  insert into public.payments (
    order_id,
    customer_id,
    provider,
    provider_reference,
    amount,
    currency,
    payment_method,
    status,
    metadata
  )
  values (
    v_order_id,
    p_customer_id,
    coalesce(nullif(btrim(coalesce(p_payment_provider, '')), ''), p_payment_method::text),
    'brielle-' || v_order_number,
    v_total,
    v_currency,
    p_payment_method,
    'pending',
    jsonb_build_object(
      'cardLast4', nullif(btrim(coalesce(p_card_last4, '')), ''),
      'couponCode', upper(btrim(coalesce(p_coupon_code, '')))
    )
  );

  if v_discount > 0 and nullif(btrim(coalesce(p_coupon_code, '')), '') is not null then
    insert into public.coupon_redemptions (coupon_id, customer_id, order_id, discount_amount)
    values (v_coupon.id, p_customer_id, v_order_id, v_discount);

    update public.coupons
      set used_count = used_count + 1
    where id = v_coupon.id;

    if v_coupon.campaign_id is not null then
      update public.campaigns
        set uses_count = uses_count + 1
      where id = v_coupon.campaign_id;
    end if;
  end if;

  update public.order_idempotency_keys
    set order_id = v_order_id
  where key = btrim(p_idempotency_key);

  return jsonb_build_object(
    'id', v_order_id,
    'orderNumber', v_order_number,
    'subtotal', v_raw_subtotal,
    'discount', v_discount,
    'deliveryFee', v_delivery_fee,
    'total', v_total,
    'currency', v_currency,
    'status', 'pending',
    'paymentStatus', 'pending',
    'replayed', false
  );
end;
$$;

create or replace function public.update_brielle_order_status(
  p_order_number text,
  p_new_status public.order_status
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.order_status;
  v_allowed boolean := false;
  v_order_id uuid;
begin
  if not (public.is_trusted_context() or public.is_staff()) then
    raise exception 'Only staff can update order status' using errcode = '42501';
  end if;

  select id, status
    into v_order_id, v_current
  from public.orders
  where order_number = p_order_number
  for update;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  v_allowed :=
    (v_current = 'pending' and p_new_status in ('processing', 'cancelled'))
    or (v_current = 'processing' and p_new_status in ('shipped', 'delivered', 'cancelled'))
    or (v_current = 'shipped' and p_new_status = 'delivered');

  if not v_allowed then
    raise exception 'Invalid order status transition' using errcode = '22023';
  end if;

  update public.orders
    set status = p_new_status
  where id = v_order_id;

  return jsonb_build_object(
    'id', v_order_id,
    'orderNumber', p_order_number,
    'status', p_new_status
  );
end;
$$;

revoke all on function public.create_brielle_order(
  uuid, text, text, text, text, text, text, public.payment_method, text, text, text,
  jsonb, text, text
) from public, anon, authenticated;
grant execute on function public.create_brielle_order(
  uuid, text, text, text, text, text, text, public.payment_method, text, text, text,
  jsonb, text, text
) to service_role;

revoke all on function public.update_brielle_order_status(text, public.order_status)
  from public, anon, authenticated;
grant execute on function public.update_brielle_order_status(text, public.order_status)
  to service_role;

revoke all on function public.prevent_product_delete_with_history() from public, anon, authenticated;
grant execute on function public.prevent_product_delete_with_history() to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']::text[]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists product_images_public_read on storage.objects;
create policy product_images_public_read
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = 'published');

drop policy if exists product_images_manager_write on storage.objects;
create policy product_images_manager_write
  on storage.objects for all to authenticated
  using (bucket_id = 'product-images' and public.is_manager())
  with check (bucket_id = 'product-images' and public.is_manager());
