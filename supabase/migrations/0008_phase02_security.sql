-- 0008_phase02_security.sql
-- Phase 02: least-privilege hardening, protected financial fields and audit trail.

revoke execute on function public.can_access_order(uuid) from anon;
revoke execute on function public.order_is_unclaimed(uuid) from anon;
revoke execute on function public.current_user_roles() from anon;
revoke execute on function public.has_role(public.user_role[]) from anon;
revoke execute on function public.is_staff() from anon;
revoke execute on function public.is_manager() from anon;
revoke execute on function public.is_admin() from anon;
revoke execute on function public.is_super_admin() from anon;

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_user_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_log_created_idx on public.admin_audit_log (created_at desc);
create index if not exists admin_audit_log_target_idx on public.admin_audit_log (target_user_id);

alter table public.admin_audit_log enable row level security;

drop policy if exists admin_audit_log_admin_read on public.admin_audit_log;
create policy admin_audit_log_admin_read on public.admin_audit_log
  for select to authenticated
  using (public.is_admin());

grant select on public.admin_audit_log to authenticated;

create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Profile id cannot be changed' using errcode = '42501';
  end if;

  if new.account_status is distinct from old.account_status then
    raise exception 'Account status cannot be changed by the account owner' using errcode = '42501';
  end if;

  if lower(new.email) is distinct from lower(old.email) then
    raise exception 'Email must be changed through Supabase Auth' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists a_protect_profile_privileged_fields on public.profiles;
create trigger a_protect_profile_privileged_fields
  before update on public.profiles
  for each row execute function public.protect_profile_privileged_fields();

create or replace function public.protect_user_role_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if not public.is_admin() then
    raise exception 'Only administrators can change roles' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    if new.user_id = auth.uid() then
      raise exception 'You cannot assign a role to yourself' using errcode = '42501';
    end if;
    if new.role = 'super_admin' and not public.is_super_admin() then
      raise exception 'Only a super administrator can grant super_admin' using errcode = '42501';
    end if;
  elsif tg_op = 'DELETE' then
    if old.user_id = auth.uid() then
      raise exception 'You cannot revoke your own role' using errcode = '42501';
    end if;
    if old.role = 'super_admin' and not public.is_super_admin() then
      raise exception 'Only a super administrator can revoke super_admin' using errcode = '42501';
    end if;
  else
    raise exception 'Role rows cannot be updated in place' using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists a_protect_user_role_assignment on public.user_roles;
create trigger a_protect_user_role_assignment
  before insert or update or delete on public.user_roles
  for each row execute function public.protect_user_role_assignment();

create or replace function public.audit_user_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_audit_log (actor_id, action, target_user_id, details)
  values (
    auth.uid(),
    tg_op,
    coalesce(new.user_id, old.user_id),
    jsonb_build_object('role', coalesce(new.role, old.role))
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists z_audit_user_role_change on public.user_roles;
create trigger z_audit_user_role_change
  after insert or delete on public.user_roles
  for each row execute function public.audit_user_role_change();

create or replace function public.protect_order_financial_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;

  if new.total is distinct from old.total
     or new.subtotal is distinct from old.subtotal
     or new.delivery_fee is distinct from old.delivery_fee
     or new.discount is distinct from old.discount
     or new.payment_status is distinct from old.payment_status
     or new.customer_id is distinct from old.customer_id
     or new.order_number is distinct from old.order_number then
    raise exception 'Order financial and identity fields are protected' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists a_protect_order_financial_fields on public.orders;
create trigger a_protect_order_financial_fields
  before update on public.orders
  for each row execute function public.protect_order_financial_fields();
