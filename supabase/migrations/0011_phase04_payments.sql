-- 0011_phase04_payments.sql
-- Paystack payment ledger, immutable audit trail, webhook idempotency and reconciliation.

create or replace function public.can_transition_payment_status(p_from text, p_to text)
returns boolean
language sql
immutable
as $$
  with normalized as (
    select
      case when p_from = 'paid' then 'successful' else p_from end as from_status,
      case when p_to = 'paid' then 'successful' else p_to end as to_status
  )
  select case
    when from_status = to_status then true
    when from_status in ('reversed', 'refunded') then false
    when to_status in ('reversed', 'refunded') then from_status in ('successful', 'pending', 'processing', 'failed', 'abandoned')
    when from_status = 'successful' then false
    when to_status = 'successful' then from_status in ('pending', 'processing', 'failed', 'abandoned')
    when to_status = 'processing' then from_status in ('pending', 'failed')
    when to_status = 'pending' then false
    when to_status in ('failed', 'abandoned') then from_status in ('pending', 'processing')
    else false
  end
  from normalized;
$$;

alter table public.payments
  alter column status type text using status::text;

alter table public.payments
  drop constraint if exists payments_status_check;

alter table public.payments
  add constraint payments_status_check
  check (status in ('pending', 'processing', 'successful', 'failed', 'abandoned', 'reversed', 'refunded', 'paid'));

update public.payments
  set status = 'successful'
  where status = 'paid';

alter table public.payments
  add column if not exists reference text,
  add column if not exists amount_pesewas bigint,
  add column if not exists order_total numeric(10, 2),
  add column if not exists mode text not null default 'test' check (mode in ('test', 'live')),
  add column if not exists phone text,
  add column if not exists event_key text,
  add column if not exists provider_transaction_id text,
  add column if not exists provider_code text,
  add column if not exists provider_status text,
  add column if not exists provider_event text,
  add column if not exists gateway_response text,
  add column if not exists fees_pesewas bigint,
  add column if not exists display_text text,
  add column if not exists channel text,
  add column if not exists failure_reason text,
  add column if not exists initialization jsonb not null default '{}'::jsonb,
  add column if not exists verification jsonb,
  add column if not exists raw_payload jsonb,
  add column if not exists attempt integer not null default 0 check (attempt >= 0),
  add column if not exists initialized_at timestamptz,
  add column if not exists verified_at timestamptz,
  add column if not exists reversed_at timestamptz,
  add column if not exists refunded_at timestamptz,
  add column if not exists last_checked_at timestamptz,
  add column if not exists next_check_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

update public.payments
  set
    reference = coalesce(reference, provider_reference, 'legacy-' || id::text),
    amount_pesewas = coalesce(amount_pesewas, round(amount * 100)::bigint),
    order_total = coalesce(order_total, amount)
  where reference is null or amount_pesewas is null or order_total is null;

create or replace function public.set_payment_defaults()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.reference is null or btrim(new.reference) = '' then
    new.reference := coalesce(new.provider_reference, 'legacy-' || gen_random_uuid()::text);
  end if;
  if new.amount_pesewas is null then
    new.amount_pesewas := round(coalesce(new.amount, 0) * 100)::bigint;
  end if;
  if new.order_total is null then
    new.order_total := coalesce(new.amount, 0);
  end if;
  new.updated_at := coalesce(new.updated_at, now());
  return new;
end;
$$;

drop trigger if exists payments_set_defaults on public.payments;
create trigger payments_set_defaults
  before insert on public.payments
  for each row execute function public.set_payment_defaults();

alter table public.payments
  alter column reference set not null;

create unique index if not exists payments_reference_key on public.payments (reference);
create unique index if not exists payments_event_key_key on public.payments (event_key) where event_key is not null;
create index if not exists payments_status_mode_idx on public.payments (status, mode, created_at desc);
create index if not exists payments_next_check_idx on public.payments (next_check_at) where next_check_at is not null;
create index if not exists payments_customer_reference_idx on public.payments (customer_id, reference);

create table if not exists public.payment_events (
  id bigint generated always as identity primary key,
  payment_id uuid references public.payments (id) on delete cascade,
  order_id uuid references public.orders (id) on delete cascade,
  reference text,
  event_type text not null,
  event_key text,
  amount_pesewas bigint,
  currency text,
  previous_status text,
  new_status text,
  provider_status text,
  provider_event text,
  event_timestamp timestamptz,
  processing_result text,
  details jsonb not null default '{}'::jsonb,
  signature_mode text,
  key_id text,
  body_hash text,
  created_at timestamptz not null default now()
);

create index if not exists payment_events_payment_idx on public.payment_events (payment_id, created_at desc);
create index if not exists payment_events_reference_idx on public.payment_events (reference, created_at desc);
create index if not exists payment_events_type_idx on public.payment_events (event_type, created_at desc);

create table if not exists public.payment_webhook_events (
  event_key text primary key,
  event_type text not null,
  reference text,
  body_hash text,
  signature_mode text,
  key_id text,
  processing_status text not null check (processing_status in ('applied', 'duplicate', 'ignored', 'stale', 'flagged', 'unmatched', 'failed', 'rejected')),
  result jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  attempts integer not null default 1 check (attempts >= 0)
);

create index if not exists payment_webhook_events_reference_idx on public.payment_webhook_events (reference, received_at desc);
create index if not exists payment_webhook_events_status_idx on public.payment_webhook_events (processing_status, received_at desc);

create table if not exists public.payment_reconciliation_flags (
  id bigint generated always as identity primary key,
  reference text,
  order_id uuid references public.orders (id) on delete set null,
  flag_type text not null,
  severity text not null check (severity in ('low', 'medium', 'high')),
  expected jsonb not null default '{}'::jsonb,
  actual jsonb not null default '{}'::jsonb,
  detail text,
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved', 'false_positive')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null,
  resolution text
);

create index if not exists payment_reconciliation_flags_open_idx on public.payment_reconciliation_flags (status, severity, created_at desc);
create index if not exists payment_reconciliation_flags_reference_idx on public.payment_reconciliation_flags (reference, created_at desc);

alter table public.payment_events enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.payment_reconciliation_flags enable row level security;

revoke all on public.payment_events, public.payment_webhook_events, public.payment_reconciliation_flags from anon, authenticated;
grant all on public.payment_events, public.payment_webhook_events, public.payment_reconciliation_flags to service_role;

create or replace function public.apply_payment_transition(
  p_event_key text,
  p_event_type text,
  p_reference text,
  p_new_status text,
  p_provider_reference text default null,
  p_provider_status text default null,
  p_amount_pesewas bigint default null,
  p_currency text default 'GHS',
  p_verification jsonb default null,
  p_paid_at timestamptz default null,
  p_occurred_at timestamptz default null,
  p_details jsonb default '{}'::jsonb,
  p_signature_mode text default null,
  p_key_id text default null,
  p_body_hash text default null
)
returns table (
  applied boolean,
  duplicate boolean,
  stale boolean,
  unmatched boolean,
  previous_status text,
  new_status text,
  order_number text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments%rowtype;
  v_old_status text;
  v_target text;
  v_order_status text;
  v_result jsonb;
  v_inserted boolean := false;
  v_event_exists boolean := false;
  v_existing_status text;
  v_reason text;
begin
  if p_event_key is null or btrim(p_event_key) = '' then
    raise exception 'event key is required';
  end if;

  begin
    insert into public.payment_webhook_events (
      event_key, event_type, reference, body_hash, signature_mode, key_id,
      processing_status, result, received_at, processed_at, attempts
    )
    values (
      left(p_event_key, 500), left(coalesce(p_event_type, 'unknown'), 120), p_reference, p_body_hash,
      p_signature_mode, p_key_id, 'applied', '{}'::jsonb, coalesce(p_occurred_at, now()), now(), 1
    );
    v_inserted := true;
  exception when unique_violation then
    v_event_exists := true;
  end;

  if v_event_exists then
    select processing_status, result into v_existing_status, v_result
      from public.payment_webhook_events
      where event_key = left(p_event_key, 500);

    select status into v_old_status from public.payments where reference = p_reference;

    return query select
      false,
      coalesce(v_existing_status = 'applied', false),
      coalesce(v_existing_status <> 'applied', false),
      false,
      v_old_status,
      null::text,
      null::text;
    return;
  end if;

  select * into v_payment
    from public.payments
    where reference = p_reference or (p_provider_reference is not null and provider_reference = p_provider_reference)
    limit 1;

  if not found then
    update public.payment_webhook_events
      set processing_status = 'unmatched',
          result = jsonb_build_object('reason', 'no-matching-payment'),
          processed_at = now()
      where event_key = left(p_event_key, 500);

    insert into public.payment_events (
      reference, event_type, event_key, amount_pesewas, currency, new_status,
      processing_result, details, signature_mode, key_id, body_hash
    )
    values (
      p_reference, p_event_type, left(p_event_key, 500), p_amount_pesewas, p_currency, p_new_status,
      'unmatched', coalesce(p_details, '{}'::jsonb), p_signature_mode, p_key_id, p_body_hash
    );

    return query select false, false, false, true, null::text, p_new_status, null::text;
    return;
  end if;

  v_old_status := v_payment.status;
  v_target := case when p_new_status = 'paid' then 'successful' else p_new_status end;

  if p_amount_pesewas is not null and p_amount_pesewas <> v_payment.amount_pesewas then
    v_reason := 'amount-mismatch';
  elsif upper(coalesce(p_currency, 'GHS')) <> upper(v_payment.currency) then
    v_reason := 'currency-mismatch';
  elsif p_verification is not null
    and p_verification ? 'domain'
    and p_verification ->> 'domain' is not null
    and p_verification ->> 'domain' <> v_payment.mode then
    v_reason := 'mode-mismatch';
  elsif not public.can_transition_payment_status(v_old_status, v_target) then
    v_reason := 'invalid-transition';
  end if;

  if v_reason is not null then
    update public.payment_webhook_events
      set processing_status = case when v_reason = 'invalid-transition' then 'stale' else 'flagged' end,
          result = jsonb_build_object('reason', v_reason, 'oldStatus', v_old_status, 'newStatus', v_target),
          processed_at = now()
      where event_key = left(p_event_key, 500);

    insert into public.payment_reconciliation_flags (
      reference, order_id, flag_type, severity, expected, actual, detail
    )
    values (
      v_payment.reference, v_payment.order_id, upper(v_reason), 'high',
      jsonb_build_object('status', v_old_status, 'amountPesewas', v_payment.amount_pesewas, 'currency', v_payment.currency, 'mode', v_payment.mode),
      jsonb_build_object('status', v_target, 'amountPesewas', p_amount_pesewas, 'currency', p_currency, 'verification', p_verification),
      'Payment transition rejected by server-side ledger rules; no state was changed.'
    );

    return query select false, false, true, false, v_old_status, v_target, v_payment.reference;
    return;
  end if;

  v_order_status := case
    when v_target = 'successful' then 'paid'
    when v_target in ('refunded', 'reversed') then 'refunded'
    else 'pending'
  end;

  update public.payments
    set
      status = v_target,
      provider_status = coalesce(p_provider_status, provider_status),
      provider_event = coalesce(p_event_type, provider_event),
      verification = coalesce(p_verification, verification),
      raw_payload = coalesce(p_verification, raw_payload),
      paid_at = case when v_target = 'successful' then coalesce(p_paid_at, paid_at, now()) else paid_at end,
      verified_at = case when v_target in ('successful', 'failed', 'abandoned', 'reversed', 'refunded') then coalesce(verified_at, now()) else verified_at end,
      reversed_at = case when v_target = 'reversed' then coalesce(reversed_at, now()) else reversed_at end,
      refunded_at = case when v_target = 'refunded' then coalesce(refunded_at, now()) else refunded_at end,
      attempt = attempt + 1,
      event_key = left(p_event_key, 500),
      failure_reason = case
        when v_target in ('failed', 'abandoned') then coalesce(p_details ->> 'reason', p_provider_status, failure_reason)
        else failure_reason
      end,
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
        'lastProviderStatus', p_provider_status,
        'lastEventType', p_event_type,
        'lastTransitionAt', now()
      ),
      updated_at = now()
    where id = v_payment.id;

  update public.orders
    set
      payment_status = v_order_status::public.payment_status,
      status = case
        when v_target = 'successful' and status = 'pending' then 'processing'
        else status
      end,
      updated_at = now()
    where id = v_payment.order_id
      and payment_status is distinct from v_order_status;

  insert into public.payment_events (
    payment_id, order_id, reference, event_type, event_key, amount_pesewas, currency,
    previous_status, new_status, provider_status, provider_event, event_timestamp,
    processing_result, details, signature_mode, key_id, body_hash
  )
  values (
    v_payment.id, v_payment.order_id, v_payment.reference, p_event_type, left(p_event_key, 500),
    coalesce(p_amount_pesewas, v_payment.amount_pesewas), p_currency, v_old_status, v_target,
    p_provider_status, p_event_type, coalesce(p_occurred_at, now()),
    case when v_old_status = v_target then 'duplicate-status' else 'applied' end,
    coalesce(p_details, '{}'::jsonb), p_signature_mode, p_key_id, p_body_hash
  );

  v_result := jsonb_build_object(
    'reason', 'applied',
    'oldStatus', v_old_status,
    'newStatus', v_target,
    'eventKey', left(p_event_key, 500)
  );

  update public.payment_webhook_events
    set processing_status = 'applied',
        result = v_result,
        processed_at = now()
    where event_key = left(p_event_key, 500);

  return query select true, false, false, false, v_old_status, v_target, v_payment.reference;
end;
$$;

revoke all on function public.apply_payment_transition(
  text, text, text, text, text, text, bigint, text, jsonb, timestamptz, timestamptz, jsonb, text, text, text
) from public, anon, authenticated;

grant execute on function public.apply_payment_transition(
  text, text, text, text, text, text, bigint, text, jsonb, timestamptz, timestamptz, jsonb, text, text, text
) to service_role;
