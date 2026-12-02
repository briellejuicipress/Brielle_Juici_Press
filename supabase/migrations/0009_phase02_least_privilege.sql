-- 0009_phase02_least_privilege.sql
-- Close the remaining PUBLIC/anon EXECUTE grants left by 0006 and grant only
-- the roles that actually need to call each helper.

revoke all on function public.can_access_order(uuid) from public, anon;
revoke all on function public.order_is_unclaimed(uuid) from public, anon;
revoke all on function public.current_user_roles() from public, anon;
revoke all on function public.has_role(public.user_role[]) from public, anon;
revoke all on function public.is_staff() from public, anon;
revoke all on function public.is_manager() from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_super_admin() from public, anon;
revoke all on function public.assign_user_role(uuid, public.user_role) from public, anon;

grant execute on function public.can_access_order(uuid) to authenticated;
grant execute on function public.order_is_unclaimed(uuid) to authenticated;
grant execute on function public.current_user_roles() to authenticated;
grant execute on function public.has_role(public.user_role[]) to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_manager() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.assign_user_role(uuid, public.user_role) to authenticated;

-- Trigger functions are reachable only through the database engine. They should
-- never be directly callable from unauthenticated clients.
revoke all on function public.protect_profile_privileged_fields() from public, anon;
revoke all on function public.protect_user_role_assignment() from public, anon;
revoke all on function public.audit_user_role_change() from public, anon;
revoke all on function public.protect_order_financial_fields() from public, anon;
grant execute on function public.protect_profile_privileged_fields() to authenticated;
grant execute on function public.protect_user_role_assignment() to authenticated;
grant execute on function public.audit_user_role_change() to authenticated;
grant execute on function public.protect_order_financial_fields() to authenticated;

-- 0006 granted ALL to anon on tables created after it. Remove that inherited
-- grant from the sensitive audit table; RLS then leaves only the admin SELECT
-- policy defined in 0008.
revoke all on table public.admin_audit_log from public, anon;
grant select on table public.admin_audit_log to authenticated;
