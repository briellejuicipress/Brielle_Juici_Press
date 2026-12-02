-- 0004_functions_and_triggers.sql
-- Profile bootstrap, updated_at maintenance, privilege guards and derived values.

create or replace function public.is_trusted_context()
returns boolean
language sql
stable
as $$
  select auth.uid() is null and coalesce(auth.role(), '') <> 'anon';
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.email, ''),
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'customer')
  on conflict (user_id, role) do nothing;

  return new;
end;
$$;

create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_trusted_context() or public.is_admin() then
    return new;
  end if;

  if new.id <> old.id or new.email <> old.email then
    raise exception 'Profile identity fields cannot be changed' using errcode = '42501';
  end if;

  if new.account_status <> old.account_status then
    raise exception 'Account status can only be changed by an administrator' using errcode = '42501';
  end if;

  return new;
end;
$$;

create or replace function public.guard_user_roles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_trusted_context() or public.is_admin() then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  raise exception 'Only administrators can change roles' using errcode = '42501';
end;
$$;

create or replace function public.guard_order_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_trusted_context() then
    return new;
  end if;

  if not public.is_staff() then
    new.customer_id := auth.uid();
    new.status := 'pending';
    new.payment_status := 'pending';
    new.legacy_source := null;
    new.legacy_id := null;
    if new.placed_at > now() then
      new.placed_at := now();
    end if;
  end if;

  if new.total < new.subtotal - new.discount then
    raise exception 'Order total cannot be lower than subtotal minus discount' using errcode = '22000';
  end if;

  return new;
end;
$$;

create or replace function public.guard_order_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_trusted_context() or public.is_staff() then
    return new;
  end if;

  raise exception 'Orders can only be updated by staff' using errcode = '42501';
end;
$$;

create or replace function public.set_order_item_totals()
returns trigger
language plpgsql
as $$
begin
  new.line_total := round(new.quantity * new.unit_price, 2);
  return new;
end;
$$;

create or replace function public.guard_review_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_trusted_context() or public.is_staff() then
    return new;
  end if;

  new.customer_id := auth.uid();

  if tg_op = 'INSERT' then
    new.moderation_status := 'pending';
  else
    if new.product_id <> old.product_id then
      raise exception 'Review product cannot be changed' using errcode = '42501';
    end if;
    new.moderation_status := old.moderation_status;
  end if;

  return new;
end;
$$;

create or replace function public.apply_inventory_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  delta integer;
begin
  delta := case new.movement_type
    when 'restock' then new.quantity
    when 'return' then new.quantity
    when 'sale' then -new.quantity
    when 'damage' then -new.quantity
    when 'transfer' then -new.quantity
    else new.quantity
  end;

  insert into public.inventory as inv (product_id, available_quantity)
  values (new.product_id, greatest(delta, 0))
  on conflict (product_id) do update
    set available_quantity = greatest(inv.available_quantity + delta, 0),
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

drop trigger if exists user_roles_guard on public.user_roles;
create trigger user_roles_guard before insert or update or delete on public.user_roles
  for each row execute function public.guard_user_roles();

drop trigger if exists categories_updated_at on public.categories;
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists customer_addresses_updated_at on public.customer_addresses;
create trigger customer_addresses_updated_at before update on public.customer_addresses
  for each row execute function public.set_updated_at();

drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists orders_guard_insert on public.orders;
create trigger orders_guard_insert before insert on public.orders
  for each row execute function public.guard_order_insert();

drop trigger if exists orders_guard_update on public.orders;
create trigger orders_guard_update before update on public.orders
  for each row execute function public.guard_order_update();

drop trigger if exists order_items_totals on public.order_items;
create trigger order_items_totals before insert or update on public.order_items
  for each row execute function public.set_order_item_totals();

drop trigger if exists reviews_updated_at on public.reviews;
create trigger reviews_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();

drop trigger if exists reviews_guard on public.reviews;
create trigger reviews_guard before insert or update on public.reviews
  for each row execute function public.guard_review_write();

drop trigger if exists inventory_movements_apply on public.inventory_movements;
create trigger inventory_movements_apply after insert on public.inventory_movements
  for each row execute function public.apply_inventory_movement();

drop trigger if exists campaigns_updated_at on public.campaigns;
create trigger campaigns_updated_at before update on public.campaigns
  for each row execute function public.set_updated_at();

drop trigger if exists coupons_updated_at on public.coupons;
create trigger coupons_updated_at before update on public.coupons
  for each row execute function public.set_updated_at();
