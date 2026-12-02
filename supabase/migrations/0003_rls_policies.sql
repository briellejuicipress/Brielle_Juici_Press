-- 0003_rls_policies.sql
-- Row Level Security for every table. Service role bypasses RLS by design.

create or replace function public.can_access_order(target_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.orders o
    where o.id = target_order_id
      and (public.is_staff() or o.customer_id = auth.uid())
  );
$$;

create or replace function public.order_is_unclaimed(target_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.orders o
    where o.id = target_order_id and o.customer_id is null
  );
$$;

grant execute on function public.can_access_order(uuid) to anon, authenticated;
grant execute on function public.order_is_unclaimed(uuid) to anon, authenticated;

-- profiles

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid());

create policy profiles_select_staff on public.profiles
  for select to authenticated
  using (public.is_staff());

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- roles

create policy roles_read on public.roles
  for select to authenticated
  using (true);

-- user_roles

create policy user_roles_select_own on public.user_roles
  for select to authenticated
  using (user_id = auth.uid());

create policy user_roles_select_staff on public.user_roles
  for select to authenticated
  using (public.is_staff());

create policy user_roles_admin_insert on public.user_roles
  for insert to authenticated
  with check (public.is_admin());

create policy user_roles_admin_update on public.user_roles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy user_roles_admin_delete on public.user_roles
  for delete to authenticated
  using (public.is_admin());

-- categories

create policy categories_public_read on public.categories
  for select to anon, authenticated
  using (is_active);

create policy categories_staff_read on public.categories
  for select to authenticated
  using (public.is_staff());

create policy categories_manager_write on public.categories
  for all to authenticated
  using (public.is_manager())
  with check (public.is_manager());

-- products

create policy products_public_read on public.products
  for select to anon, authenticated
  using (is_active);

create policy products_staff_read on public.products
  for select to authenticated
  using (public.is_staff());

create policy products_manager_write on public.products
  for all to authenticated
  using (public.is_manager())
  with check (public.is_manager());

-- inventory

create policy inventory_staff_read on public.inventory
  for select to authenticated
  using (public.is_staff());

create policy inventory_staff_write on public.inventory
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- customer_addresses

create policy addresses_select_own on public.customer_addresses
  for select to authenticated
  using (user_id = auth.uid());

create policy addresses_select_staff on public.customer_addresses
  for select to authenticated
  using (public.is_staff());

create policy addresses_insert_own on public.customer_addresses
  for insert to authenticated
  with check (user_id = auth.uid());

create policy addresses_update_own on public.customer_addresses
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy addresses_delete_own on public.customer_addresses
  for delete to authenticated
  using (user_id = auth.uid());

-- orders

create policy orders_select_own on public.orders
  for select to authenticated
  using (customer_id = auth.uid());

create policy orders_select_staff on public.orders
  for select to authenticated
  using (public.is_staff());

create policy orders_insert_checkout on public.orders
  for insert to authenticated
  with check (customer_id = auth.uid() or public.is_staff());

create policy orders_update_staff on public.orders
  for update to authenticated
  using (public.is_staff())
  with check (public.is_staff());

create policy orders_delete_admin on public.orders
  for delete to authenticated
  using (public.is_admin());

-- order_items

create policy order_items_select on public.order_items
  for select to authenticated
  using (public.is_staff() or public.can_access_order(order_id));

create policy order_items_insert on public.order_items
  for insert to authenticated
  with check (public.is_staff() or public.can_access_order(order_id));

create policy order_items_update_staff on public.order_items
  for update to authenticated
  using (public.is_staff())
  with check (public.is_staff());

create policy order_items_delete_staff on public.order_items
  for delete to authenticated
  using (public.is_staff());

-- payments

create policy payments_select_own on public.payments
  for select to authenticated
  using (customer_id = auth.uid());

create policy payments_select_staff on public.payments
  for select to authenticated
  using (public.is_staff());

create policy payments_admin_insert on public.payments
  for insert to authenticated
  with check (public.is_admin());

create policy payments_admin_update on public.payments
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- campaigns

create policy campaigns_public_read on public.campaigns
  for select to anon, authenticated
  using (is_active and status = 'active');

create policy campaigns_staff_read on public.campaigns
  for select to authenticated
  using (public.is_staff());

create policy campaigns_manager_write on public.campaigns
  for all to authenticated
  using (public.is_manager())
  with check (public.is_manager());

-- coupons

create policy coupons_public_read on public.coupons
  for select to anon, authenticated
  using (is_active and (expires_at is null or expires_at > now()));

create policy coupons_staff_read on public.coupons
  for select to authenticated
  using (public.is_staff());

create policy coupons_manager_write on public.coupons
  for all to authenticated
  using (public.is_manager())
  with check (public.is_manager());

-- reviews

create policy reviews_public_read on public.reviews
  for select to anon, authenticated
  using (moderation_status = 'approved');

create policy reviews_select_own on public.reviews
  for select to authenticated
  using (customer_id = auth.uid());

create policy reviews_select_staff on public.reviews
  for select to authenticated
  using (public.is_staff());

create policy reviews_insert_own on public.reviews
  for insert to authenticated
  with check (customer_id = auth.uid());

create policy reviews_update_own on public.reviews
  for update to authenticated
  using (customer_id = auth.uid())
  with check (customer_id = auth.uid());

create policy reviews_update_staff on public.reviews
  for update to authenticated
  using (public.is_staff())
  with check (public.is_staff());

create policy reviews_delete_admin on public.reviews
  for delete to authenticated
  using (public.is_admin());

-- inventory_movements

create policy inventory_movements_staff_read on public.inventory_movements
  for select to authenticated
  using (public.is_staff());

create policy inventory_movements_staff_insert on public.inventory_movements
  for insert to authenticated
  with check (public.is_staff());

-- store_settings

create policy store_settings_public_read on public.store_settings
  for select to anon, authenticated
  using (true);

create policy store_settings_admin_write on public.store_settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
