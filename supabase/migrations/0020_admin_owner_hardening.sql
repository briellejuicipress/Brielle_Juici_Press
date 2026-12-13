-- 0020_admin_owner_hardening.sql
-- Enforces immutable single-owner database configuration, MFA AAL2 RLS gates,
-- server-tracked admin sessions with epoch invalidation, and distributed brute-force lockouts.

create table if not exists public.app_owner (
  id boolean primary key default true check (id),
  owner_user_id uuid not null unique references auth.users (id) on delete restrict,
  session_epoch bigint not null default 1 check (session_epoch >= 1),
  mfa_required boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.app_owner enable row level security;
revoke all on table public.app_owner from public, anon, authenticated, service_role;
grant select, insert, update on table public.app_owner to service_role;

drop trigger if exists set_app_owner_updated_at on public.app_owner;
create trigger set_app_owner_updated_at
  before update on public.app_owner
  for each row execute function public.set_updated_at();

create table if not exists public.admin_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_epoch bigint not null default 1 check (session_epoch >= 1),
  ip_hash text,
  user_agent_hash text,
  reauth_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  revoked_reason text,
  created_at timestamptz not null default now()
);

create index if not exists admin_sessions_user_active_idx
  on public.admin_sessions (user_id, revoked_at, expires_at);

alter table public.admin_sessions enable row level security;
revoke all on table public.admin_sessions from public, anon, authenticated, service_role;
grant select, insert, update on table public.admin_sessions to service_role;

create table if not exists public.auth_lockouts (
  bucket_key text primary key,
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  first_failed_at timestamptz not null default now(),
  last_failed_at timestamptz not null default now(),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.auth_lockouts enable row level security;
revoke all on table public.auth_lockouts from public, anon, authenticated, service_role;

create or replace function public.is_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$$;

create or replace function public.is_owner_user(target_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select target_user_id is not null
    and exists (
      select 1
      from public.app_owner ao
      join public.profiles p on p.id = ao.owner_user_id
      where ao.id = true
        and ao.owner_user_id = target_user_id
        and p.account_status = 'active'
    );
$$;

-- Tighten role checks in SQL/RLS so direct database queries from authenticated tokens
-- fail closed unless the caller is the active configured owner with MFA AAL2.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_owner_user(auth.uid())
    and public.is_aal2()
    and public.has_role(array['staff', 'manager', 'admin', 'super_admin']::public.user_role[]);
$$;

create or replace function public.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_owner_user(auth.uid())
    and public.is_aal2()
    and public.has_role(array['manager', 'admin', 'super_admin']::public.user_role[]);
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_owner_user(auth.uid())
    and public.is_aal2()
    and public.has_role(array['admin', 'super_admin']::public.user_role[]);
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_owner_user(auth.uid())
    and public.is_aal2()
    and public.has_role(array['super_admin']::public.user_role[]);
$$;

create or replace function public.protect_single_owner_privileges()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role in ('admin'::public.user_role, 'super_admin'::public.user_role) then
    if not exists (
      select 1
      from public.app_owner ao
      where ao.id = true
        and ao.owner_user_id = new.user_id
    ) then
      raise exception 'Only the provisioned single owner may hold administrative privileges'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_single_owner_roles on public.user_roles;
create trigger guard_single_owner_roles
  before insert or update on public.user_roles
  for each row execute function public.protect_single_owner_privileges();

create or replace function public.record_auth_failure(
  p_bucket_key text,
  p_decay_seconds integer default 1800,
  p_max_lockout_seconds integer default 300
)
returns table (
  failed_attempts integer,
  locked_until timestamptz,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_current public.auth_lockouts%rowtype;
  v_attempts integer;
  v_delay integer;
  v_locked_until timestamptz;
begin
  if coalesce(length(trim(p_bucket_key)), 0) = 0 then
    raise exception 'Invalid auth lockout bucket' using errcode = '22023';
  end if;

  select * into v_current
  from public.auth_lockouts
  where bucket_key = p_bucket_key
  for update;

  if not found or v_now - v_current.last_failed_at > make_interval(secs => greatest(60, p_decay_seconds)) then
    v_attempts := 1;
  else
    v_attempts := v_current.failed_attempts + 1;
  end if;

  v_delay := case
    when v_attempts <= 2 then 0
    when v_attempts = 3 then 2
    when v_attempts = 4 then 5
    when v_attempts = 5 then 15
    when v_attempts = 6 then 60
    when v_attempts = 7 then 180
    else least(greatest(30, p_max_lockout_seconds), 300)
  end;

  v_locked_until := case
    when v_delay > 0 then v_now + make_interval(secs => v_delay)
    else null
  end;

  insert into public.auth_lockouts (
    bucket_key,
    failed_attempts,
    first_failed_at,
    last_failed_at,
    locked_until,
    updated_at
  )
  values (
    p_bucket_key,
    v_attempts,
    case when not found then v_now else v_current.first_failed_at end,
    v_now,
    v_locked_until,
    v_now
  )
  on conflict (bucket_key) do update set
    failed_attempts = excluded.failed_attempts,
    first_failed_at = excluded.first_failed_at,
    last_failed_at = excluded.last_failed_at,
    locked_until = excluded.locked_until,
    updated_at = excluded.updated_at;

  return query select v_attempts, v_locked_until, v_delay;
end;
$$;

create or replace function public.check_auth_lockout(
  p_bucket_key text,
  p_decay_seconds integer default 1800
)
returns table (
  allowed boolean,
  failed_attempts integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_row public.auth_lockouts%rowtype;
begin
  select * into v_row
  from public.auth_lockouts
  where bucket_key = p_bucket_key;

  if not found or v_now - v_row.last_failed_at > make_interval(secs => greatest(60, p_decay_seconds)) then
    return query select true, 0, 0;
    return;
  end if;

  if v_row.locked_until is not null and v_row.locked_until > v_now then
    return query select
      false,
      v_row.failed_attempts,
      greatest(1, ceil(extract(epoch from (v_row.locked_until - v_now)))::integer);
    return;
  end if;

  return query select true, v_row.failed_attempts, 0;
end;
$$;

create or replace function public.clear_auth_lockout(p_bucket_key text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.auth_lockouts where bucket_key = p_bucket_key;
$$;

create or replace function public.invalidate_owner_sessions(
  p_owner_user_id uuid,
  p_reason text default 'security_rotation'
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_next_epoch bigint;
begin
  update public.admin_sessions
  set revoked_at = now(),
      revoked_reason = coalesce(nullif(trim(p_reason), ''), 'security_rotation')
  where user_id = p_owner_user_id
    and revoked_at is null;

  update public.app_owner
  set session_epoch = session_epoch + 1,
      updated_at = now()
  where id = true
    and owner_user_id = p_owner_user_id
  returning session_epoch into v_next_epoch;

  return coalesce(v_next_epoch, 1);
end;
$$;

-- Tighten least-privilege function execute permissions
revoke all on function public.is_aal2() from public, anon;
grant execute on function public.is_aal2() to authenticated, service_role;

revoke all on function public.is_owner_user(uuid) from public, anon;
grant execute on function public.is_owner_user(uuid) to authenticated, service_role;

revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated, service_role;

revoke all on function public.is_manager() from public, anon;
grant execute on function public.is_manager() to authenticated, service_role;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

revoke all on function public.is_super_admin() from public, anon, authenticated;
grant execute on function public.is_super_admin() to service_role;

revoke all on function public.protect_single_owner_privileges() from public, anon, authenticated;
grant execute on function public.protect_single_owner_privileges() to service_role;

revoke all on function public.record_auth_failure(text, integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.record_auth_failure(text, integer, integer) to service_role;

revoke all on function public.check_auth_lockout(text, integer) from public, anon, authenticated, service_role;
grant execute on function public.check_auth_lockout(text, integer) to service_role;

revoke all on function public.clear_auth_lockout(text) from public, anon, authenticated, service_role;
grant execute on function public.clear_auth_lockout(text) to service_role;

revoke all on function public.invalidate_owner_sessions(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.invalidate_owner_sessions(uuid, text) to service_role;

-- Update user_roles policies so authenticated non-owner queries cannot read or mutate other roles
drop policy if exists user_roles_select_staff on public.user_roles;
create policy user_roles_select_staff on public.user_roles
  for select to authenticated
  using (public.is_admin());

-- Ensure admin_audit_log RLS also requires verified owner + MFA AAL2
drop policy if exists admin_audit_log_select_admin on public.admin_audit_log;
create policy admin_audit_log_select_admin on public.admin_audit_log
  for select to authenticated
  using (public.is_admin());
