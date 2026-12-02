create table if not exists public.rate_limit_counters (
  bucket_key text primary key,
  window_start timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now()
);

create index if not exists rate_limit_counters_window_start_idx
  on public.rate_limit_counters (window_start);

alter table public.rate_limit_counters enable row level security;

revoke all on table public.rate_limit_counters from public, anon, authenticated, service_role;

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_ms integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_window_start timestamptz;
  v_window_end timestamptz;
  v_request_count integer;
  v_allowed boolean;
  v_retry_after integer;
begin
  if p_key is null or length(p_key) = 0 or length(p_key) > 512 then
    raise exception 'Invalid rate limit key' using errcode = '22023';
  end if;

  if p_limit is null or p_limit < 1 then
    raise exception 'Invalid rate limit' using errcode = '22023';
  end if;

  if p_window_ms is null or p_window_ms < 1000 or p_window_ms > 86400000 then
    raise exception 'Invalid rate limit window' using errcode = '22023';
  end if;

  v_window_start := to_timestamp(
    (floor(extract(epoch from v_now) * 1000.0 / p_window_ms) * p_window_ms / 1000.0)::double precision
  );

  insert into public.rate_limit_counters as counters (
    bucket_key,
    window_start,
    request_count,
    updated_at
  )
  values (p_key, v_window_start, 1, v_now)
  on conflict (bucket_key) do update
  set window_start = case
        when excluded.window_start > counters.window_start then excluded.window_start
        else counters.window_start
      end,
      request_count = case
        when excluded.window_start > counters.window_start then 1
        else least(counters.request_count + 1, 2147483647)
      end,
      updated_at = excluded.updated_at
  returning counters.request_count, counters.window_start
    into v_request_count, v_window_start;

  v_window_end := v_window_start + make_interval(secs => (p_window_ms / 1000.0)::double precision);
  v_allowed := v_request_count <= p_limit;
  v_retry_after := case
    when v_allowed then 0
    else greatest(1, ceil(extract(epoch from (v_window_end - v_now))))::integer
  end;

  return jsonb_build_object(
    'allowed', v_allowed,
    'limit', p_limit,
    'remaining', greatest(0, p_limit - v_request_count),
    'retryAfter', v_retry_after,
    'resetAt', floor(extract(epoch from v_window_end) * 1000)::bigint
  );
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

do $$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    insert into supabase_migrations.schema_migrations (version, name, statements)
    values ('0018', 'distributed_rate_limit', array[]::text[])
    on conflict (version) do nothing;
  end if;
end $$;
