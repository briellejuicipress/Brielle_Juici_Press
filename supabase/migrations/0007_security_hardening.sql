-- 0007_security_hardening.sql
-- Corrects the broad function grants in 0006 and removes public access to
-- internal store configuration. RLS remains the authorization boundary.

revoke all on function public.assign_user_role(uuid, public.user_role) from public, anon;
grant execute on function public.assign_user_role(uuid, public.user_role) to authenticated;

revoke all on function public.order_is_unclaimed(uuid) from public, anon;
revoke all on function public.handle_new_user() from public, anon;
revoke all on function public.is_trusted_context() from public, anon;
revoke all on function public.set_updated_at() from public, anon;
revoke all on function public.guard_profile_update() from public, anon;
revoke all on function public.guard_user_roles() from public, anon;
revoke all on function public.guard_order_insert() from public, anon;
revoke all on function public.guard_order_update() from public, anon;
revoke all on function public.set_order_item_totals() from public, anon;
revoke all on function public.guard_review_write() from public, anon;
revoke all on function public.apply_inventory_movement() from public, anon;

drop policy if exists store_settings_public_read on public.store_settings;
create policy store_settings_staff_read on public.store_settings
  for select to authenticated
  using (public.is_staff());
