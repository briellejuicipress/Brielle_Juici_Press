-- 0002_roles_and_permissions.sql
-- Role catalogue plus SECURITY DEFINER helpers used by RLS and the app.

insert into public.roles (name, rank, description) values
  ('customer', 10, 'Signed-in shopper'),
  ('staff', 20, 'Operations staff: orders, inventory, fulfilment'),
  ('manager', 30, 'Store manager: catalogue, campaigns, reporting'),
  ('admin', 40, 'Administrator: users, roles, payments, settings'),
  ('super_admin', 50, 'Unrestricted owner account')
on conflict (name) do update
  set rank = excluded.rank,
      description = excluded.description;

create or replace function public.current_user_roles()
returns public.user_role[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(ur.role order by r.rank desc), array[]::public.user_role[])
  from public.user_roles ur
  join public.roles r on r.name = ur.role
  where ur.user_id = auth.uid()
    and auth.uid() is not null;
$$;

create or replace function public.has_role(allowed public.user_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_roles() && allowed;
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(array['staff', 'manager', 'admin', 'super_admin']::public.user_role[]);
$$;

create or replace function public.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(array['manager', 'admin', 'super_admin']::public.user_role[]);
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(array['admin', 'super_admin']::public.user_role[]);
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(array['super_admin']::public.user_role[]);
$$;

create or replace function public.assign_user_role(target_user uuid, new_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only administrators can assign roles' using errcode = '42501';
  end if;

  if new_role = 'super_admin' and not public.is_super_admin() then
    raise exception 'Only a super administrator can grant super_admin' using errcode = '42501';
  end if;

  insert into public.user_roles (user_id, role, granted_by)
  values (target_user, new_role, auth.uid())
  on conflict (user_id, role) do nothing;
end;
$$;

revoke all on function public.assign_user_role(uuid, public.user_role) from public;
grant execute on function public.assign_user_role(uuid, public.user_role) to authenticated;

grant execute on function public.current_user_roles() to anon, authenticated;
grant execute on function public.has_role(public.user_role[]) to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.is_manager() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_super_admin() to anon, authenticated;
