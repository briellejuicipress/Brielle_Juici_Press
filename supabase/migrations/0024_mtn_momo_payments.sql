-- 0024_mtn_momo_payments.sql
-- Direct MTN Mobile Money Collections payment schema, strict state machine,
-- callback verification audit trail, and atomic transition RPC while preserving
-- all historical payment and order records.

alter table public.payments
  alter column provider set default 'mtn_momo';

alter table public.payments
  drop constraint if exists payments_status_check;

alter table public.payments
  add constraint payments_status_check
  check (
    status in (
      'created',
      'initiating',
      'pending',
      'processing',
      'successful',
      'failed',
      'cancelled',
      'expired',
      'abandoned',
      'unknown',
      'requires_reconciliation',
      'reversed',
      'refunded',
      'paid'
    )
  );

alter table public.payments
  drop constraint if exists payments_mode_check;

alter table public.payments
  add constraint payments_mode_check
  check (mode in ('test', 'live', 'sandbox', 'production'));

alter table public.payments
  add column if not exists external_transaction_id text,
  add column if not exists customer_phone_number text,
  add column if not exists financial_transaction_id text,
  add column if not exists initiated_at timestamptz,
  add column if not exists completed_at timestamptz,
  add column if not exists last_verified_at timestamptz;

update public.payments
  set
    customer_phone_number = coalesce(customer_phone_number, phone),
    initiated_at = coalesce(initiated_at, initialized_at),
    completed_at = coalesce(completed_at, paid_at),
    last_verified_at = coalesce(last_verified_at, verified_at)
  where
    (customer_phone_number is null and phone is not null)
    or (initiated_at is null and initialized_at is not null)
    or (completed_at is null and paid_at is not null)
    or (last_verified_at is null and verified_at is not null);

create unique index if not exists payments_external_transaction_id_key
  on public.payments (external_transaction_id)
  where external_transaction_id is not null;

create unique index if not exists payments_financial_transaction_id_key
  on public.payments (provider, financial_transaction_id)
  where financial_transaction_id is not null;

create index if not exists payments_provider_status_created_idx
  on public.payments (provider, status, created_at desc);

create index if not exists payments_order_status_created_idx
  on public.payments (order_id, status, created_at desc);

alter table public.payment_events
  add column if not exists provider text;

update public.payment_events
  set provider = case
    when coalesce(provider, '') <> '' then provider
    when coalesce(signature_mode, '') like '%hmac%' or coalesce(event_type, '') like 'charge.%' then 'paystack'
    else 'mtn_momo'
  end
  where provider is null;

alter table public.payment_events
  alter column provider set default 'mtn_momo';

alter table public.payment_webhook_events
  add column if not exists provider text;

update public.payment_webhook_events
  set provider = case
    when coalesce(provider, '') <> '' then provider
    when coalesce(signature_mode, '') like '%hmac%' or coalesce(event_type, '') like 'charge.%' then 'paystack'
    else 'mtn_momo'
  end
  where provider is null;

alter table public.payment_webhook_events
  alter column provider set default 'mtn_momo';

create or replace function public.set_payment_defaults()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.reference is null or btrim(new.reference) = '' then
    new.reference := coalesce(nullif(btrim(new.provider_reference), ''), 'legacy-' || gen_random_uuid()::text);
  end if;
  if new.amount_pesewas is null then
    new.amount_pesewas := round(coalesce(new.amount, 0) * 100)::bigint;
  end if;
  if new.order_total is null then
    new.order_total := coalesce(new.amount, 0);
  end if;

  if new.customer_phone_number is null and new.phone is not null then
    new.customer_phone_number := new.phone;
  elsif new.phone is null and new.customer_phone_number is not null then
    new.phone := new.customer_phone_number;
  end if;

  if new.initiated_at is null and new.initialized_at is not null then
    new.initiated_at := new.initialized_at;
  elsif new.initialized_at is null and new.initiated_at is not null then
    new.initialized_at := new.initiated_at;
  end if;

  if new.completed_at is null and new.paid_at is not null then
    new.completed_at := new.paid_at;
  elsif new.paid_at is null and new.completed_at is not null then
    new.paid_at := new.completed_at;
  end if;

  if new.last_verified_at is null and new.verified_at is not null then
    new.last_verified_at := new.verified_at;
  elsif new.verified_at is null and new.last_verified_at is not null then
    new.verified_at := new.last_verified_at;
  end if;

  new.updated_at := coalesce(new.updated_at, now());
  return new;
end;
$$;

drop trigger if exists payments_set_defaults on public.payments;
create trigger payments_set_defaults
  before insert or update on public.payments
  for each row execute function public.set_payment_defaults();

create or replace function public.can_transition_payment_status(p_from text, p_to text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  with normalized as (
    select
      case when lower(btrim(coalesce(p_from, ''))) = 'paid' then 'successful' else lower(btrim(coalesce(p_from, ''))) end as from_status,
      case when lower(btrim(coalesce(p_to, ''))) = 'paid' then 'successful' else lower(btrim(coalesce(p_to, ''))) end as to_status
  )
  select case
    when from_status = '' or to_status = '' then false
    when from_status = to_status then true
    when from_status in ('reversed', 'refunded') then false
    when to_status in ('reversed', 'refunded') then from_status in (
      'successful', 'pending', 'processing', 'failed', 'cancelled', 'expired', 'abandoned', 'unknown', 'requires_reconciliation'
    )
    when from_status = 'successful' then false
    when to_status = 'successful' then from_status in (
      'initiating', 'pending', 'processing', 'failed', 'cancelled', 'expired', 'abandoned', 'unknown', 'requires_reconciliation'
    )
    when from_status = 'created' then to_status in ('initiating', 'pending', 'failed', 'cancelled', 'abandoned')
    when from_status = 'initiating' then to_status in (
      'pending', 'processing', 'failed', 'cancelled', 'expired', 'abandoned', 'unknown', 'requires_reconciliation'
    )
    when from_status in ('pending', 'processing', 'unknown', 'requires_reconciliation') then to_status in (
      'pending', 'processing', 'failed', 'cancelled', 'expired', 'abandoned', 'unknown', 'requires_reconciliation'
    )
    when from_status in ('failed', 'cancelled', 'expired', 'abandoned') then to_status in ('requires_reconciliation')
    else false
  end
  from normalized;
$$;

drop function if exists public.apply_payment_transition(
  text, text, text, text, text, text, bigint, text, timestamptz, timestamptz, text, text, text, jsonb, jsonb
);

create function public.apply_payment_transition(
  p_event_key text,
  p_event_type text,
  p_reference text,
  p_new_status text,
  p_provider_reference text default null,
  p_provider_status text default null,
  p_amount_pesewas bigint default null,
  p_currency text default null,
  p_paid_at timestamptz default null,
  p_occurred_at timestamptz default null,
  p_signature_mode text default null,
  p_key_id text default null,
  p_body_hash text default null,
  p_verification jsonb default null,
  p_details jsonb default '{}'::jsonb
)
returns table (
  applied boolean,
  duplicate boolean,
  unmatched boolean,
  stale boolean,
  previous_status text,
  new_status text,
  order_number text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_inserted text;
  v_payment public.payments%rowtype;
  v_order public.orders%rowtype;
  v_from_status text;
  v_target_status text;
  v_expected_pesewas bigint;
  v_expected_currency text;
  v_actual_currency text;
  v_occurred_at timestamptz := coalesce(p_occurred_at, now());
  v_financial_tx_id text := nullif(btrim(coalesce(p_verification ->> 'financialTransactionId', p_details ->> 'financialTransactionId', '')), '');
  v_failure_reason text := nullif(btrim(coalesce(p_details ->> 'failureReason', p_verification ->> 'reason', '')), '');
  v_display_text text := nullif(btrim(coalesce(p_details ->> 'displayText', '')), '');
  v_gateway_response text := nullif(btrim(coalesce(p_details ->> 'gatewayResponse', '')), '');
  v_raw_payload jsonb := coalesce(p_details -> 'rawPayload', p_verification);
  v_settled_at timestamptz;
begin
  if nullif(btrim(coalesce(p_event_key, '')), '') is null then
    raise exception 'Payment event key is required';
  end if;

  insert into public.payment_webhook_events (
    event_key,
    event_type,
    reference,
    provider,
    body_hash,
    signature_mode,
    key_id,
    processing_status,
    received_at
  )
  values (
    p_event_key,
    p_event_type,
    nullif(btrim(coalesce(p_reference, '')), ''),
    'mtn_momo',
    p_body_hash,
    p_signature_mode,
    p_key_id,
    'ignored',
    now()
  )
  on conflict (event_key) do nothing
  returning event_key into v_event_inserted;

  if v_event_inserted is null then
    update public.payment_webhook_events
      set attempts = attempts + 1
    where event_key = p_event_key;

    return query
    select
      false,
      true,
      false,
      false,
      null::text,
      null::text,
      null::text;
    return;
  end if;

  select *
    into v_payment
  from public.payments
  where reference = p_reference
  for update;

  if not found then
    update public.payment_webhook_events
      set processing_status = 'unmatched', processed_at = now()
    where event_key = p_event_key;

    insert into public.payment_events (
      reference,
      provider,
      event_type,
      event_key,
      amount_pesewas,
      currency,
      new_status,
      provider_status,
      provider_event,
      event_timestamp,
      processing_result,
      details,
      signature_mode,
      key_id,
      body_hash
    )
    values (
      p_reference,
      'mtn_momo',
      p_event_type,
      p_event_key,
      p_amount_pesewas,
      p_currency,
      lower(btrim(coalesce(p_new_status, ''))),
      p_provider_status,
      p_event_type,
      v_occurred_at,
      'unmatched',
      coalesce(p_details, '{}'::jsonb),
      p_signature_mode,
      p_key_id,
      p_body_hash
    );

    return query
    select false, false, true, false, null::text, null::text, null::text;
    return;
  end if;

  select *
    into v_order
  from public.orders
  where id = v_payment.order_id
  for update;

  v_from_status := case
    when lower(btrim(coalesce(v_payment.status, 'pending'))) = 'paid' then 'successful'
    else lower(btrim(coalesce(v_payment.status, 'pending')))
  end;

  v_target_status := case
    when lower(btrim(coalesce(p_new_status, ''))) = 'paid' then 'successful'
    else lower(btrim(coalesce(p_new_status, '')))
  end;

  v_expected_pesewas := coalesce(v_payment.amount_pesewas, round(coalesce(v_payment.amount, 0) * 100)::bigint);
  v_expected_currency := upper(btrim(coalesce(v_payment.currency, 'GHS')));
  v_actual_currency := upper(btrim(coalesce(p_currency, v_expected_currency)));

  if v_target_status = 'successful' and (
    (p_amount_pesewas is not null and p_amount_pesewas <> v_expected_pesewas)
    or (p_currency is not null and v_actual_currency <> v_expected_currency)
  ) then
    insert into public.payment_reconciliation_flags (
      reference,
      order_id,
      flag_type,
      severity,
      expected,
      actual,
      detail,
      status
    )
    values (
      v_payment.reference,
      v_payment.order_id,
      case
        when p_currency is not null and v_actual_currency <> v_expected_currency then 'currency_mismatch'
        else 'amount_mismatch'
      end,
      'high',
      jsonb_build_object('amountPesewas', v_expected_pesewas, 'currency', v_expected_currency),
      jsonb_build_object('amountPesewas', p_amount_pesewas, 'currency', v_actual_currency),
      'Verified MTN MoMo transaction amount or currency did not match expected payment record',
      'open'
    );

    if v_from_status <> 'successful' then
      update public.payments
      set
        status = 'requires_reconciliation',
        provider_status = coalesce(p_provider_status, provider_status),
        failure_reason = 'Provider amount or currency mismatch detected',
        verification = coalesce(p_verification, verification),
        raw_payload = coalesce(v_raw_payload, raw_payload),
        last_checked_at = v_occurred_at,
        last_verified_at = v_occurred_at,
        updated_at = now()
      where id = v_payment.id;
    end if;

    update public.payment_webhook_events
      set processing_status = 'flagged', processed_at = now()
    where event_key = p_event_key;

    insert into public.payment_events (
      payment_id,
      order_id,
      reference,
      provider,
      event_type,
      event_key,
      amount_pesewas,
      currency,
      previous_status,
      new_status,
      provider_status,
      provider_event,
      event_timestamp,
      processing_result,
      details,
      signature_mode,
      key_id,
      body_hash
    )
    values (
      v_payment.id,
      v_payment.order_id,
      v_payment.reference,
      coalesce(v_payment.provider, 'mtn_momo'),
      p_event_type,
      p_event_key,
      p_amount_pesewas,
      v_actual_currency,
      v_from_status,
      'requires_reconciliation',
      p_provider_status,
      p_event_type,
      v_occurred_at,
      'flagged',
      coalesce(p_details, '{}'::jsonb),
      p_signature_mode,
      p_key_id,
      p_body_hash
    );

    return query
    select false, false, false, false, v_from_status, 'requires_reconciliation', v_order.order_number;
    return;
  end if;

  if not public.can_transition_payment_status(v_from_status, v_target_status) then
    update public.payment_webhook_events
      set processing_status = 'stale', processed_at = now()
    where event_key = p_event_key;

    insert into public.payment_events (
      payment_id,
      order_id,
      reference,
      provider,
      event_type,
      event_key,
      amount_pesewas,
      currency,
      previous_status,
      new_status,
      provider_status,
      provider_event,
      event_timestamp,
      processing_result,
      details,
      signature_mode,
      key_id,
      body_hash
    )
    values (
      v_payment.id,
      v_payment.order_id,
      v_payment.reference,
      coalesce(v_payment.provider, 'mtn_momo'),
      p_event_type,
      p_event_key,
      coalesce(p_amount_pesewas, v_expected_pesewas),
      v_actual_currency,
      v_from_status,
      v_target_status,
      p_provider_status,
      p_event_type,
      v_occurred_at,
      'stale',
      coalesce(p_details, '{}'::jsonb),
      p_signature_mode,
      p_key_id,
      p_body_hash
    );

    return query
    select false, false, false, true, v_from_status, v_from_status, v_order.order_number;
    return;
  end if;

  v_settled_at := case
    when v_target_status = 'successful' then coalesce(v_payment.paid_at, p_paid_at, v_occurred_at, now())
    else v_payment.paid_at
  end;

  update public.payments
  set
    status = v_target_status,
    provider_reference = coalesce(nullif(btrim(p_provider_reference), ''), provider_reference),
    financial_transaction_id = coalesce(v_financial_tx_id, financial_transaction_id),
    provider_transaction_id = coalesce(v_financial_tx_id, nullif(btrim(p_provider_reference), ''), provider_transaction_id),
    provider_status = coalesce(p_provider_status, provider_status),
    provider_event = p_event_type,
    failure_reason = case
      when v_target_status = 'successful' then null
      else coalesce(v_failure_reason, failure_reason)
    end,
    display_text = coalesce(v_display_text, display_text),
    gateway_response = coalesce(v_gateway_response, gateway_response),
    verification = coalesce(p_verification, verification),
    raw_payload = coalesce(v_raw_payload, raw_payload),
    event_key = coalesce(event_key, p_event_key),
    last_checked_at = v_occurred_at,
    last_verified_at = case
      when p_verification is not null then v_occurred_at
      else last_verified_at
    end,
    verified_at = case
      when v_target_status = 'successful' and verified_at is null then v_settled_at
      else verified_at
    end,
    paid_at = v_settled_at,
    completed_at = case
      when v_target_status = 'successful' and completed_at is null then v_settled_at
      else completed_at
    end,
    reversed_at = case
      when v_target_status = 'reversed' and reversed_at is null then v_occurred_at
      else reversed_at
    end,
    refunded_at = case
      when v_target_status = 'refunded' and refunded_at is null then v_occurred_at
      else refunded_at
    end,
    next_check_at = case
      when v_target_status in ('pending', 'processing', 'unknown', 'requires_reconciliation')
        then v_occurred_at + interval '15 seconds'
      else null
    end,
    updated_at = now()
  where id = v_payment.id;

  if v_order.id is not null then
    if v_target_status = 'successful' then
      update public.orders
      set
        payment_status = 'paid'::public.payment_status,
        paid_at = coalesce(paid_at, v_settled_at),
        status = case
          when status = 'pending'::public.order_status then 'processing'::public.order_status
          else status
        end,
        updated_at = now()
      where id = v_order.id;
    elsif v_target_status in ('refunded', 'reversed') and v_order.payment_status = 'paid'::public.payment_status then
      update public.orders
      set
        payment_status = 'refunded'::public.payment_status,
        updated_at = now()
      where id = v_order.id;
    elsif v_target_status in ('failed', 'cancelled', 'expired', 'abandoned')
      and v_order.payment_status <> 'paid'::public.payment_status
      and not exists (
        select 1
        from public.payments p_other
        where p_other.order_id = v_order.id
          and p_other.id <> v_payment.id
          and p_other.status in ('initiating', 'pending', 'processing', 'successful', 'paid')
      ) then
      update public.orders
      set
        payment_status = 'failed'::public.payment_status,
        updated_at = now()
      where id = v_order.id;
    end if;
  end if;

  update public.payment_webhook_events
    set
      processing_status = 'applied',
      processed_at = now(),
      result = jsonb_build_object(
        'previousStatus', v_from_status,
        'newStatus', v_target_status,
        'orderNumber', v_order.order_number
      )
  where event_key = p_event_key;

  insert into public.payment_events (
    payment_id,
    order_id,
    reference,
    provider,
    event_type,
    event_key,
    amount_pesewas,
    currency,
    previous_status,
    new_status,
    provider_status,
    provider_event,
    event_timestamp,
    processing_result,
    details,
    signature_mode,
    key_id,
    body_hash
  )
  values (
    v_payment.id,
    v_payment.order_id,
    v_payment.reference,
    coalesce(v_payment.provider, 'mtn_momo'),
    p_event_type,
    p_event_key,
    coalesce(p_amount_pesewas, v_expected_pesewas),
    v_actual_currency,
    v_from_status,
    v_target_status,
    p_provider_status,
    p_event_type,
    v_occurred_at,
    'applied',
    coalesce(p_details, '{}'::jsonb),
    p_signature_mode,
    p_key_id,
    p_body_hash
  );

  return query
  select true, false, false, false, v_from_status, v_target_status, v_order.order_number;
end;
$$;

revoke all on function public.can_transition_payment_status(text, text) from public, anon, authenticated;
grant execute on function public.can_transition_payment_status(text, text) to service_role;

revoke all on function public.apply_payment_transition(
  text, text, text, text, text, text, bigint, text, timestamptz, timestamptz, text, text, text, jsonb, jsonb
) from public, anon, authenticated;
grant execute on function public.apply_payment_transition(
  text, text, text, text, text, text, bigint, text, timestamptz, timestamptz, text, text, text, jsonb, jsonb
) to service_role;
