-- 0021_ledger_edit_and_sale_details.sql
-- Adds structured sale/expense metadata storage, manual entry editing, batch deletion,
-- and accurate flavor/size/quantity/channel/buyer projection in analytics_ledger.

alter table public.financial_entries
  add column if not exists metadata jsonb not null default '{}'::jsonb;

drop function if exists public.analytics_ledger(timestamptz, timestamptz, integer, integer);
create function public.analytics_ledger(p_from timestamptz, p_to timestamptz, p_limit integer, p_offset integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return (
    with payment_items as (
      select
        p.id,
        case when p.status in ('refunded', 'reversed') then 'refund' else 'sale' end as entry_type,
        coalesce(p.provider, 'payment') as category,
        case when p.status in ('refunded', 'reversed') then 'Refund ' else 'Payment ' end || coalesce(p.reference, '') as description,
        coalesce(o.order_number, p.reference, p.id::text) as reference,
        p.amount as amount,
        p.amount as gross_amount,
        0::numeric(14, 2) as discount_amount,
        case when p.status in ('refunded', 'reversed') then p.amount else 0::numeric(14, 2) end as refund_amount,
        coalesce(p.paid_at, p.created_at) as occurred_at,
        null::uuid as created_by,
        'payment'::text as source,
        case
          when coalesce(oi_agg.line_count, 0) = 1 then coalesce(oi_agg.first_product_name, coalesce(o.order_number, p.provider, 'Order'))
          when coalesce(oi_agg.line_count, 0) > 1 then coalesce(oi_agg.first_product_name, 'Order') || ' (+' || (oi_agg.line_count - 1)::text || ' more)'
          else coalesce(o.order_number, p.provider, 'Online Order')
        end as flavor,
        case
          when coalesce(oi_agg.line_count, 0) = 1 then oi_agg.first_size_ml
          else null::integer
        end as size_ml,
        nullif(coalesce(oi_agg.total_qty, 0), 0)::integer as quantity,
        case
          when coalesce(oi_agg.total_qty, 0) > 0 then round(p.amount / oi_agg.total_qty, 2)
          else null::numeric(14, 2)
        end as unit_price,
        case
          when p.channel is not null and btrim(p.channel) <> '' then 'Online · ' || initcap(replace(btrim(p.channel), '_', ' '))
          when p.provider is not null and btrim(p.provider) <> '' then 'Online · ' || initcap(btrim(p.provider))
          else 'Online Store'
        end as channel,
        coalesce(
          nullif(btrim(o.contact_name), ''),
          nullif(btrim(o.contact_phone), ''),
          nullif(btrim(p.reference), '')
        ) as buyer,
        '{}'::jsonb as metadata
      from public.payments p
      left join public.orders o on o.id = p.order_id
      left join lateral (
        select
          coalesce(sum(oi.quantity), 0)::integer as total_qty,
          count(*)::integer as line_count,
          (array_agg(oi.product_name order by oi.created_at asc, oi.id asc))[1] as first_product_name,
          (
            array_agg(
              case
                when oi.product_name ~* '([0-9]+)\s*ml'
                  then ((regexp_match(oi.product_name, '([0-9]+)\s*ml', 'i'))[1])::integer
                else null::integer
              end
              order by oi.created_at asc, oi.id asc
            )
          )[1] as first_size_ml
        from public.order_items oi
        where oi.order_id = p.order_id
      ) oi_agg on true
      where p.status in ('successful', 'paid', 'refunded', 'reversed')
        and not exists (
          select 1 from public.orders oc
          where oc.id = p.order_id and oc.status::text = 'cancelled'
        )
        and coalesce(p.paid_at, p.created_at) >= p_from
        and coalesce(p.paid_at, p.created_at) <= p_to
    ),
    manual_items as (
      select
        fe.id,
        fe.entry_type,
        fe.category,
        fe.description,
        fe.reference,
        fe.amount,
        fe.gross_amount,
        fe.discount_amount,
        fe.refund_amount,
        fe.occurred_at,
        fe.created_by,
        'manual'::text as source,
        coalesce(
          nullif(btrim(fe.metadata->>'flavor'), ''),
          case
            when fe.entry_type = 'sale' and fe.description ~* '^[0-9]+\s*ml\s+(.+)$'
              then btrim((regexp_match(fe.description, '^[0-9]+\s*ml\s+(.+)$', 'i'))[1])
            when fe.entry_type = 'sale' then fe.category
            else null::text
          end
        ) as flavor,
        case
          when (fe.metadata->>'size') ~ '^[0-9]+$' then (fe.metadata->>'size')::integer
          when fe.entry_type = 'sale' and fe.description ~* '^([0-9]+)\s*ml\b'
            then ((regexp_match(fe.description, '^([0-9]+)\s*ml\b', 'i'))[1])::integer
          else null::integer
        end as size_ml,
        case
          when (fe.metadata->>'quantity') ~ '^[0-9]+$' and (fe.metadata->>'quantity')::integer > 0
            then (fe.metadata->>'quantity')::integer
          else null::integer
        end as quantity,
        case
          when (fe.metadata->>'unitPrice') ~ '^[0-9]+(\.[0-9]+)?$'
            then round((fe.metadata->>'unitPrice')::numeric, 2)
          else null::numeric(14, 2)
        end as unit_price,
        coalesce(
          nullif(btrim(fe.metadata->>'channel'), ''),
          case
            when fe.entry_type = 'sale' and fe.reference in ('Wholesale', 'Events', 'Direct', 'White-label')
              then fe.reference
            when fe.entry_type = 'sale' then 'Direct'
            else null::text
          end
        ) as channel,
        coalesce(
          nullif(btrim(fe.metadata->>'buyer'), ''),
          case
            when fe.entry_type = 'sale'
              and fe.reference is not null
              and btrim(fe.reference) <> ''
              and fe.reference not in ('Wholesale', 'Events', 'Direct', 'White-label')
              then fe.reference
            else null::text
          end
        ) as buyer,
        coalesce(fe.metadata, '{}'::jsonb) as metadata
      from public.financial_entries fe
      where fe.occurred_at >= p_from and fe.occurred_at <= p_to
        and not (
          fe.entry_type in ('sale', 'refund')
          and exists (
            select 1
            from public.payments p
            where (
              p.status in ('successful', 'paid') and fe.entry_type = 'sale'
              or p.status in ('refunded', 'reversed') and fe.entry_type = 'refund'
            )
              and (
                p.reference = fe.reference
                or p.id::text = fe.reference
                or exists (
                  select 1 from public.orders o
                  where o.id = p.order_id and o.order_number = fe.reference
                )
              )
          )
        )
    ),
    all_items as (
      select * from payment_items
      union all
      select * from manual_items
    ),
    totals as (
      select
        coalesce(sum(amount) filter (where entry_type = 'sale'), 0) as sales,
        coalesce(sum(amount) filter (where entry_type = 'expense'), 0) as expenses,
        coalesce(sum(amount) filter (where entry_type = 'refund'), 0) as refunds,
        coalesce(sum(amount) filter (where entry_type = 'payment_fee'), 0) as fees,
        coalesce(sum(amount) filter (where entry_type = 'owner_contribution'), 0) as contributions,
        coalesce(sum(amount) filter (where entry_type = 'loan'), 0) as loans,
        coalesce(sum(amount) filter (where entry_type = 'transfer'), 0) as transfers
      from all_items
    ),
    selected as (
      select ai.*
      from all_items ai
      order by ai.occurred_at desc, ai.id
      limit greatest(coalesce(p_limit, 20), 0)
      offset greatest(coalesce(p_offset, 0), 0)
    )
    select jsonb_build_object(
      'kpis', jsonb_build_object(
        'sales', round(t.sales, 2),
        'expenses', round(t.expenses, 2),
        'refunds', round(t.refunds, 2),
        'fees', round(t.fees, 2),
        'net', round(t.sales - t.expenses - t.refunds - t.fees, 2),
        'contributions', round(t.contributions, 2),
        'loans', round(t.loans, 2),
        'transfers', round(t.transfers, 2)
      ),
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', s.id,
          'type', s.entry_type,
          'category', s.category,
          'description', s.description,
          'reference', s.reference,
          'amount', round(s.amount, 2),
          'gross', round(s.gross_amount, 2),
          'discount', round(s.discount_amount, 2),
          'refund', round(s.refund_amount, 2),
          'occurredAt', s.occurred_at,
          'createdBy', (select pro.full_name from public.profiles pro where pro.id = s.created_by),
          'source', s.source,
          'flavor', s.flavor,
          'size', s.size_ml,
          'quantity', s.quantity,
          'unitPrice', s.unit_price,
          'channel', s.channel,
          'buyer', s.buyer,
          'metadata', s.metadata
        ) order by s.occurred_at desc, s.id)
        from selected s
      ), '[]'::jsonb),
      'totalCount', (select count(*) from all_items)
    )
    from totals t
  );
end;
$$;

drop function if exists public.record_financial_entry(text, text, text, numeric, text, timestamptz, uuid);
drop function if exists public.record_financial_entry(text, text, text, numeric, text, timestamptz, uuid, jsonb);
create function public.record_financial_entry(
  p_type text,
  p_category text,
  p_description text,
  p_amount numeric,
  p_reference text,
  p_occurred_at timestamptz,
  p_actor_id uuid,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_type text := lower(btrim(coalesce(p_type, '')));
begin
  if v_type not in ('sale', 'refund', 'expense', 'payment_fee', 'owner_contribution', 'loan', 'transfer', 'adjustment') then
    raise exception 'Invalid financial entry type' using errcode = '22023';
  end if;

  if p_amount is null or p_amount = 0 then
    raise exception 'Financial entry amount must be non-zero' using errcode = '22023';
  end if;

  if p_category is null or btrim(p_category) = '' then
    raise exception 'Financial entry category is required' using errcode = '22004';
  end if;

  if p_description is null or btrim(p_description) = '' then
    raise exception 'Financial entry description is required' using errcode = '22004';
  end if;

  perform pg_catalog.set_config('phase05.actor_id', coalesce(p_actor_id::text, ''), true);

  insert into public.financial_entries (
    entry_type, category, description, reference, amount, gross_amount, refund_amount, occurred_at, created_by, metadata
  )
  values (
    v_type,
    btrim(p_category),
    btrim(p_description),
    nullif(btrim(coalesce(p_reference, '')), ''),
    p_amount,
    case when v_type in ('sale', 'expense') then abs(p_amount) else 0::numeric(14, 2) end,
    case when v_type = 'refund' then abs(p_amount) else 0::numeric(14, 2) end,
    coalesce(p_occurred_at, now()),
    p_actor_id,
    coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into v_id;

  return v_id;
end;
$$;

drop function if exists public.update_financial_entry(uuid, text, text, text, numeric, text, timestamptz, uuid, jsonb);
create function public.update_financial_entry(
  p_id uuid,
  p_type text,
  p_category text,
  p_description text,
  p_amount numeric,
  p_reference text,
  p_occurred_at timestamptz,
  p_actor_id uuid,
  p_metadata jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated boolean := false;
  v_type text := lower(btrim(coalesce(p_type, '')));
begin
  if p_id is null then
    raise exception 'Financial entry id is required' using errcode = '22004';
  end if;

  if v_type not in ('sale', 'refund', 'expense', 'payment_fee', 'owner_contribution', 'loan', 'transfer', 'adjustment') then
    raise exception 'Invalid financial entry type' using errcode = '22023';
  end if;

  if p_amount is null or p_amount = 0 then
    raise exception 'Financial entry amount must be non-zero' using errcode = '22023';
  end if;

  if p_category is null or btrim(p_category) = '' then
    raise exception 'Financial entry category is required' using errcode = '22004';
  end if;

  if p_description is null or btrim(p_description) = '' then
    raise exception 'Financial entry description is required' using errcode = '22004';
  end if;

  perform pg_catalog.set_config('phase05.actor_id', coalesce(p_actor_id::text, ''), true);

  update public.financial_entries
  set
    entry_type = v_type,
    category = btrim(p_category),
    description = btrim(p_description),
    reference = nullif(btrim(coalesce(p_reference, '')), ''),
    amount = p_amount,
    gross_amount = case when v_type in ('sale', 'expense') then abs(p_amount) else gross_amount end,
    refund_amount = case when v_type = 'refund' then abs(p_amount) else 0::numeric(14, 2) end,
    occurred_at = coalesce(p_occurred_at, occurred_at),
    metadata = coalesce(p_metadata, metadata, '{}'::jsonb),
    updated_at = now()
  where id = p_id;

  v_updated := found;
  return v_updated;
end;
$$;

drop function if exists public.delete_financial_entries(uuid[], uuid);
create function public.delete_financial_entries(p_ids uuid[], p_actor_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer := 0;
begin
  perform pg_catalog.set_config('phase05.actor_id', coalesce(p_actor_id::text, ''), true);

  delete from public.financial_entries
  where id = any(coalesce(p_ids, array[]::uuid[]));

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.analytics_ledger(timestamptz, timestamptz, integer, integer) from public, anon, authenticated;
revoke all on function public.record_financial_entry(text, text, text, numeric, text, timestamptz, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.update_financial_entry(uuid, text, text, text, numeric, text, timestamptz, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.delete_financial_entries(uuid[], uuid) from public, anon, authenticated;

grant execute on function public.analytics_ledger(timestamptz, timestamptz, integer, integer) to service_role;
grant execute on function public.record_financial_entry(text, text, text, numeric, text, timestamptz, uuid, jsonb) to service_role;
grant execute on function public.update_financial_entry(uuid, text, text, text, numeric, text, timestamptz, uuid, jsonb) to service_role;
grant execute on function public.delete_financial_entries(uuid[], uuid) to service_role;
