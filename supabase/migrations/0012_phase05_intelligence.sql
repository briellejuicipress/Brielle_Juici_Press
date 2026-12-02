alter table public.order_items add column if not exists image_url text;

alter table public.orders add column if not exists paid_at timestamptz;

create table if not exists public.scorecard_targets (
  metric_key text primary key,
  label text not null,
  target numeric(14, 2) not null,
  unit text not null default 'currency',
  period text not null default 'daily',
  lower_is_better boolean not null default false,
  description text not null default '',
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.customer_segments (
  segment_key text primary key,
  label text not null,
  min_orders integer not null default 0,
  min_spend numeric(14, 2) not null default 0,
  inactive_days integer,
  color text not null default '#ffffff',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.delivery_persons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles (id),
  full_name text not null,
  phone text,
  vehicle text,
  is_active boolean not null default true,
  is_online boolean not null default false,
  rating numeric(3, 2) not null default 0 check (rating >= 0 and rating <= 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  driver_id uuid references public.delivery_persons (id),
  status text not null default 'pending' check (status in ('pending', 'assigned', 'picked_up', 'in_transit', 'delivered', 'failed')),
  delivery_fee numeric(10, 2) not null default 0,
  area text,
  address_text text,
  notes text,
  incident_notes text,
  assigned_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  failed_at timestamptz,
  eta_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.delivery_events (
  id bigint generated always as identity primary key,
  delivery_id uuid not null references public.deliveries (id) on delete cascade,
  from_status text,
  to_status text not null,
  note text,
  actor_id uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table if not exists public.financial_entries (
  id uuid primary key default gen_random_uuid(),
  entry_type text not null check (entry_type in ('sale', 'refund', 'expense', 'payment_fee', 'owner_contribution', 'loan', 'transfer', 'adjustment')),
  category text not null,
  description text not null,
  reference text,
  amount numeric(14, 2) not null,
  gross_amount numeric(14, 2) not null default 0,
  discount_amount numeric(14, 2) not null default 0,
  refund_amount numeric(14, 2) not null default 0,
  payment_method text,
  occurred_at timestamptz not null default now(),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.financial_audit_log (
  id bigint generated always as identity primary key,
  entry_id uuid,
  action text not null,
  actor_id uuid references public.profiles (id),
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  unit text not null default 'g',
  created_at timestamptz not null default now()
);

create table if not exists public.ingredient_inventory (
  ingredient_id uuid primary key references public.ingredients (id) on delete cascade,
  available_quantity numeric(14, 3) not null default 0 check (available_quantity >= 0),
  reorder_level numeric(14, 3) not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.ingredient_movements (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid not null references public.ingredients (id) on delete cascade,
  movement_type text not null check (movement_type in ('restock', 'use', 'adjustment', 'damage')),
  quantity numeric(14, 3) not null check (quantity >= 0),
  reason text,
  reference text,
  actor_id uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table if not exists public.product_ingredient_recipes (
  product_id uuid not null references public.products (id) on delete cascade,
  ingredient_id uuid not null references public.ingredients (id) on delete cascade,
  quantity numeric(14, 3) not null check (quantity > 0),
  primary key (product_id, ingredient_id)
);

create index if not exists orders_paid_at_idx on public.orders (paid_at desc) where paid_at is not null;
create index if not exists orders_payment_paid_idx on public.orders (payment_status, paid_at desc);
create index if not exists payments_status_paid_idx on public.payments (status, paid_at desc);
create index if not exists payments_paid_at_idx on public.payments (paid_at desc) where paid_at is not null;
create index if not exists deliveries_status_assigned_idx on public.deliveries (status, assigned_at desc);
create index if not exists deliveries_assigned_at_idx on public.deliveries (assigned_at desc) where assigned_at is not null;
create index if not exists financial_entries_occurred_idx on public.financial_entries (occurred_at desc);
create index if not exists financial_entries_type_occurred_idx on public.financial_entries (entry_type, occurred_at desc);
create index if not exists order_items_product_id_idx on public.order_items (product_id);
create index if not exists deliveries_driver_idx on public.deliveries (driver_id, created_at desc);
create index if not exists delivery_events_delivery_idx on public.delivery_events (delivery_id, created_at desc);
create index if not exists ingredient_movements_ingredient_idx on public.ingredient_movements (ingredient_id, created_at desc);
create index if not exists financial_audit_log_entry_idx on public.financial_audit_log (entry_id, created_at desc);

alter table public.scorecard_targets enable row level security;
alter table public.customer_segments enable row level security;
alter table public.delivery_persons enable row level security;
alter table public.deliveries enable row level security;
alter table public.delivery_events enable row level security;
alter table public.financial_entries enable row level security;
alter table public.financial_audit_log enable row level security;
alter table public.ingredients enable row level security;
alter table public.ingredient_inventory enable row level security;
alter table public.ingredient_movements enable row level security;
alter table public.product_ingredient_recipes enable row level security;

revoke all on table public.scorecard_targets, public.customer_segments, public.delivery_persons, public.deliveries, public.delivery_events, public.financial_entries, public.financial_audit_log, public.ingredients, public.ingredient_inventory, public.ingredient_movements, public.product_ingredient_recipes from public, anon, authenticated;
grant all on table public.scorecard_targets, public.customer_segments, public.delivery_persons, public.deliveries, public.delivery_events, public.financial_entries, public.financial_audit_log, public.ingredients, public.ingredient_inventory, public.ingredient_movements, public.product_ingredient_recipes to service_role;

insert into public.scorecard_targets (metric_key, label, target, unit, period, lower_is_better, description)
values
  ('gross_sales', 'Gross Sales', 1500, 'currency', 'daily', false, 'Sum of order_items.line_total for orders with a successful or legacy-paid payment, excluding cancelled orders.'),
  ('net_sales', 'Net Sales', 1400, 'currency', 'daily', false, 'Gross sales minus order-level discount and refunded or reversed successful payment amounts.'),
  ('total_orders', 'Total Orders', 30, 'count', 'daily', false, 'Count of orders with a successful or legacy-paid payment in the reporting window.'),
  ('average_order_value', 'Average Order Value', 50, 'currency', 'daily', false, 'Net eligible revenue divided by the count of eligible paid orders.'),
  ('repeat_purchase_rate', 'Repeat Purchase Rate', 25, 'percent', 'daily', false, 'Customers with at least two qualifying paid orders divided by customers with at least one, multiplied by 100.'),
  ('delivery_success_rate', 'Delivery Success Rate', 90, 'percent', 'daily', false, 'Delivered deliveries divided by terminal deliveries where terminal means delivered or failed, multiplied by 100; zero denominator returns zero.'),
  ('payment_collection_rate', 'Payment Collection Rate', 85, 'percent', 'daily', false, 'Orders with a successful or legacy-paid payment divided by orders requiring payment, excluding cash on delivery and cancelled orders.')
on conflict (metric_key) do nothing;

insert into public.customer_segments (segment_key, label, min_orders, min_spend, inactive_days, color, is_active)
values
  ('new', 'New', 0, 0, null, '#94a3b8', true),
  ('regular', 'Regular', 2, 100, null, '#22c55e', true),
  ('vip', 'VIP', 5, 500, null, '#a855f7', true),
  ('at_risk', 'At Risk', 0, 0, 30, '#ef4444', true)
on conflict (segment_key) do nothing;

create or replace view public.phase05_payment_facts as
select
  p.id as payment_id,
  p.order_id,
  p.customer_id,
  p.reference,
  p.provider,
  p.payment_method::text as payment_method,
  p.status::text as status,
  p.amount::numeric(14, 2) as amount,
  p.paid_at,
  p.created_at,
  coalesce(p.paid_at, p.created_at) as occurred_at,
  (coalesce(p.paid_at, p.created_at) at time zone 'Africa/Accra')::date as occurred_date,
  (p.status in ('successful', 'paid')) as is_sale,
  (p.status in ('refunded', 'reversed')) as is_refund
from public.payments p;

create or replace view public.phase05_revenue_orders as
with successful as (
  select
    pf.order_id,
    sum(pf.amount) as paid_amount,
    min(pf.occurred_at) as paid_at
  from public.phase05_payment_facts pf
  where pf.is_sale
  group by pf.order_id
),
refunds as (
  select
    pf.order_id,
    sum(pf.amount) as refund_amount
  from public.phase05_payment_facts pf
  where pf.is_refund
  group by pf.order_id
),
item_totals as (
  select
    oi.order_id,
    sum(oi.line_total) as gross,
    sum(oi.quantity) as units
  from public.order_items oi
  group by oi.order_id
)
select
  o.id as order_id,
  o.order_number,
  o.customer_id,
  o.placed_at,
  (o.placed_at at time zone 'Africa/Accra')::date as placed_date,
  coalesce(s.paid_at, o.placed_at) as recognized_at,
  (coalesce(s.paid_at, o.placed_at) at time zone 'Africa/Accra')::date as recognized_date,
  coalesce(i.gross, 0)::numeric(14, 2) as gross,
  coalesce(o.discount, 0)::numeric(14, 2) as discount,
  coalesce(r.refund_amount, 0)::numeric(14, 2) as refund,
  greatest(
    coalesce(i.gross, 0)::numeric(14, 2)
      - coalesce(o.discount, 0)::numeric(14, 2)
      - coalesce(r.refund_amount, 0)::numeric(14, 2),
    0
  )::numeric(14, 2) as net,
  coalesce(s.paid_amount, 0)::numeric(14, 2) as paid_amount,
  coalesce(i.units, 0)::integer as units,
  o.status::text as order_status,
  o.payment_status::text as order_payment_status,
  o.delivery_area,
  o.contact_name,
  o.contact_phone
from public.orders o
join successful s on s.order_id = o.id
left join refunds r on r.order_id = o.id
left join item_totals i on i.order_id = o.id
where o.status::text <> 'cancelled';

revoke all on public.phase05_payment_facts, public.phase05_revenue_orders from public, anon, authenticated;
grant select on public.phase05_payment_facts, public.phase05_revenue_orders to service_role;

drop trigger if exists scorecard_targets_updated_at on public.scorecard_targets;
create trigger scorecard_targets_updated_at before update on public.scorecard_targets
  for each row execute function public.set_updated_at();

drop trigger if exists delivery_persons_updated_at on public.delivery_persons;
create trigger delivery_persons_updated_at before update on public.delivery_persons
  for each row execute function public.set_updated_at();

drop trigger if exists deliveries_updated_at on public.deliveries;
create trigger deliveries_updated_at before update on public.deliveries
  for each row execute function public.set_updated_at();

drop trigger if exists financial_entries_updated_at on public.financial_entries;
create trigger financial_entries_updated_at before update on public.financial_entries
  for each row execute function public.set_updated_at();

drop trigger if exists ingredient_inventory_updated_at on public.ingredient_inventory;
create trigger ingredient_inventory_updated_at before update on public.ingredient_inventory
  for each row execute function public.set_updated_at();

drop function if exists public.audit_financial_entry();
create function public.audit_financial_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
begin
  v_actor := nullif(pg_catalog.current_setting('phase05.actor_id', true), '')::uuid;
  if v_actor is null then
    v_actor := auth.uid();
  end if;

  if tg_op = 'INSERT' then
    insert into public.financial_audit_log (entry_id, action, actor_id, before_data, after_data, created_at)
    values (new.id, 'INSERT', v_actor, null, to_jsonb(new), now());
    return new;
  elsif tg_op = 'UPDATE' then
    insert into public.financial_audit_log (entry_id, action, actor_id, before_data, after_data, created_at)
    values (new.id, 'UPDATE', v_actor, to_jsonb(old), to_jsonb(new), now());
    return new;
  end if;

  insert into public.financial_audit_log (entry_id, action, actor_id, before_data, after_data, created_at)
  values (old.id, 'DELETE', v_actor, to_jsonb(old), null, now());
  return old;
end;
$$;

drop trigger if exists financial_entries_audit on public.financial_entries;
create trigger financial_entries_audit after insert or update or delete on public.financial_entries
  for each row execute function public.audit_financial_entry();

drop function if exists public.apply_ingredient_movement();
create function public.apply_ingredient_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delta numeric(14, 3);
begin
  v_delta := case new.movement_type
    when 'restock' then new.quantity
    when 'adjustment' then new.quantity
    when 'use' then -new.quantity
    when 'damage' then -new.quantity
    else 0
  end;

  insert into public.ingredient_inventory as ii (ingredient_id, available_quantity, reorder_level, updated_at)
  values (new.ingredient_id, greatest(v_delta, 0), 0, now())
  on conflict (ingredient_id) do update
    set available_quantity = greatest(ii.available_quantity + v_delta, 0),
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists ingredient_movements_apply on public.ingredient_movements;
create trigger ingredient_movements_apply after insert on public.ingredient_movements
  for each row execute function public.apply_ingredient_movement();

drop function if exists public.sync_delivery_order_status();
create function public.sync_delivery_order_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'delivered' then
      update public.orders
        set status = 'delivered', updated_at = now()
      where id = new.order_id and status::text <> 'cancelled';
    elsif new.status = 'failed' then
      update public.orders
        set status = 'processing', updated_at = now()
      where id = new.order_id and status::text <> 'cancelled';
    elsif new.status = 'in_transit' then
      update public.orders
        set status = 'shipped', updated_at = now()
      where id = new.order_id and status::text <> 'cancelled';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists deliveries_sync_order_status on public.deliveries;
create trigger deliveries_sync_order_status after update on public.deliveries
  for each row execute function public.sync_delivery_order_status();

drop function if exists public.sync_order_paid_at();
create function public.sync_order_paid_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paid_at timestamptz;
begin
  if new.status in ('successful', 'paid') then
    v_paid_at := coalesce(new.paid_at, new.created_at, now());
    update public.orders
      set paid_at = v_paid_at, updated_at = now()
    where id = new.order_id
      and paid_at is distinct from v_paid_at;
  end if;
  return new;
end;
$$;

drop trigger if exists payments_sync_order_paid_at on public.payments;
create trigger payments_sync_order_paid_at after insert or update on public.payments
  for each row execute function public.sync_order_paid_at();

revoke all on function public.audit_financial_entry() from public, anon, authenticated;
revoke all on function public.apply_ingredient_movement() from public, anon, authenticated;
revoke all on function public.sync_delivery_order_status() from public, anon, authenticated;
revoke all on function public.sync_order_paid_at() from public, anon, authenticated;
grant execute on function public.audit_financial_entry() to service_role;
grant execute on function public.apply_ingredient_movement() to service_role;
grant execute on function public.sync_delivery_order_status() to service_role;
grant execute on function public.sync_order_paid_at() to service_role;

drop function if exists public.analytics_overview(timestamptz, timestamptz, timestamptz, timestamptz);
create function public.analytics_overview(p_from timestamptz, p_to timestamptz, p_previous_from timestamptz, p_previous_to timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return (
    with current_orders as (
      select * from public.phase05_revenue_orders
      where recognized_at >= p_from and recognized_at <= p_to
    ),
    previous_orders as (
      select * from public.phase05_revenue_orders
      where recognized_at >= p_previous_from and recognized_at <= p_previous_to
    ),
    current_units as (
      select coalesce(sum(oi.quantity), 0) as units
      from public.order_items oi
      join public.phase05_revenue_orders co on co.order_id = oi.order_id
      where co.recognized_at >= p_from and co.recognized_at <= p_to
    ),
    previous_units as (
      select coalesce(sum(oi.quantity), 0) as units
      from public.order_items oi
      join public.phase05_revenue_orders ro on ro.order_id = oi.order_id
      where ro.recognized_at >= p_previous_from and ro.recognized_at <= p_previous_to
    ),
    current_customers as (
      select ro.customer_id, count(*) as order_count
      from current_orders ro
      where ro.customer_id is not null
      group by ro.customer_id
    ),
    previous_customers as (
      select ro.customer_id, count(*) as order_count
      from previous_orders ro
      where ro.customer_id is not null
      group by ro.customer_id
    ),
    current_delivery as (
      select
        count(*) filter (where d.status = 'delivered') as delivered,
        count(*) filter (where d.status in ('delivered', 'failed')) as terminal
      from public.deliveries d
      where coalesce(d.delivered_at, d.failed_at, d.created_at) >= p_from
        and coalesce(d.delivered_at, d.failed_at, d.created_at) <= p_to
    ),
    previous_delivery as (
      select
        count(*) filter (where d.status = 'delivered') as delivered,
        count(*) filter (where d.status in ('delivered', 'failed')) as terminal
      from public.deliveries d
      where coalesce(d.delivered_at, d.failed_at, d.created_at) >= p_previous_from
        and coalesce(d.delivered_at, d.failed_at, d.created_at) <= p_previous_to
    ),
    current_collection as (
      select
        count(*) as required,
        count(*) filter (where exists (
          select 1 from public.phase05_payment_facts pf
          where pf.order_id = o.id and pf.is_sale
        )) as collected
      from public.orders o
      where o.placed_at >= p_from and o.placed_at <= p_to
        and o.status::text <> 'cancelled'
        and not exists (
          select 1 from public.payments p
          where p.order_id = o.id and p.payment_method::text = 'cod'
        )
    ),
    previous_collection as (
      select
        count(*) as required,
        count(*) filter (where exists (
          select 1 from public.phase05_payment_facts pf
          where pf.order_id = o.id and pf.is_sale
        )) as collected
      from public.orders o
      where o.placed_at >= p_previous_from and o.placed_at <= p_previous_to
        and o.status::text <> 'cancelled'
        and not exists (
          select 1 from public.payments p
          where p.order_id = o.id and p.payment_method::text = 'cod'
        )
    ),
    current_cogs as (
      select coalesce(sum(abs(fe.amount)), 0) as cogs
      from public.financial_entries fe
      where fe.occurred_at >= p_from and fe.occurred_at <= p_to
        and fe.entry_type = 'expense'
        and lower(fe.category) in ('cogs', 'cost of goods sold', 'cost_of_goods_sold')
    ),
    previous_cogs as (
      select coalesce(sum(abs(fe.amount)), 0) as cogs
      from public.financial_entries fe
      where fe.occurred_at >= p_previous_from and fe.occurred_at <= p_previous_to
        and fe.entry_type = 'expense'
        and lower(fe.category) in ('cogs', 'cost of goods sold', 'cost_of_goods_sold')
    ),
    metrics as (
      select
        coalesce((select sum(gross) from current_orders), 0) as c_gross,
        coalesce((select sum(net) from current_orders), 0) as c_net,
        (select count(*) from current_orders) as c_orders,
        (select units from current_units) as c_units,
        coalesce((select sum(gross) from previous_orders), 0) as p_gross,
        coalesce((select sum(net) from previous_orders), 0) as p_net,
        (select count(*) from previous_orders) as p_orders,
        (select units from previous_units) as p_units,
        (select count(*) from current_customers) as c_customers,
        (select count(*) from current_customers where order_count >= 2) as c_repeat_customers,
        (select count(*) from previous_customers) as p_customers,
        (select count(*) from previous_customers where order_count >= 2) as p_repeat_customers,
        (select delivered from current_delivery) as c_delivered,
        (select terminal from current_delivery) as c_terminal,
        (select delivered from previous_delivery) as p_delivered,
        (select terminal from previous_delivery) as p_terminal,
        (select collected from current_collection) as c_collected,
        (select required from current_collection) as c_required,
        (select collected from previous_collection) as p_collected,
        (select required from previous_collection) as p_required,
        (select cogs from current_cogs) as c_cogs,
        (select cogs from previous_cogs) as p_cogs
    ),
    kpi_values as (
      select
        m.*,
        case when m.c_orders = 0 then 0 else round(m.c_net / m.c_orders, 2) end as c_aov,
        case when m.p_orders = 0 then 0 else round(m.p_net / m.p_orders, 2) end as p_aov,
        case when m.c_customers = 0 then 0 else round(m.c_repeat_customers::numeric / m.c_customers * 100, 2) end as c_repeat,
        case when m.p_customers = 0 then 0 else round(m.p_repeat_customers::numeric / m.p_customers * 100, 2) end as p_repeat,
        case when m.c_terminal = 0 then 0 else round(m.c_delivered::numeric / m.c_terminal * 100, 2) end as c_delivery,
        case when m.p_terminal = 0 then 0 else round(m.p_delivered::numeric / m.p_terminal * 100, 2) end as p_delivery,
        case when m.c_required = 0 then 0 else round(m.c_collected::numeric / m.c_required * 100, 2) end as c_collection,
        case when m.p_required = 0 then 0 else round(m.p_collected::numeric / m.p_required * 100, 2) end as p_collection,
        case when m.c_net = 0 then 0 else round((m.c_net - m.c_cogs) / m.c_net * 100, 2) end as c_margin,
        case when m.p_net = 0 then 0 else round((m.p_net - m.p_cogs) / m.p_net * 100, 2) end as p_margin
      from metrics m
    )
    select jsonb_build_object(
      'period', jsonb_build_object(
        'from', p_from,
        'to', p_to,
        'timezone', 'Africa/Accra'
      ),
      'kpis', jsonb_build_object(
        'totalSales', round(k.c_gross, 2),
        'netSales', round(k.c_net, 2),
        'orders', k.c_orders,
        'averageOrderValue', k.c_aov,
        'repeatPurchaseRate', k.c_repeat,
        'deliverySuccessRate', k.c_delivery,
        'paymentCollectionRate', k.c_collection,
        'grossMargin', k.c_margin
      ),
      'changes', jsonb_build_object(
        'totalSales', case when k.p_gross = 0 then 0 else round((k.c_gross - k.p_gross) / k.p_gross * 100, 2) end,
        'netSales', case when k.p_net = 0 then 0 else round((k.c_net - k.p_net) / k.p_net * 100, 2) end,
        'orders', case when k.p_orders = 0 then 0 else round((k.c_orders - k.p_orders)::numeric / k.p_orders * 100, 2) end,
        'customers', case when k.p_customers = 0 then 0 else round((k.c_customers - k.p_customers)::numeric / k.p_customers * 100, 2) end,
        'units', case when k.p_units = 0 then 0 else round((k.c_units - k.p_units)::numeric / k.p_units * 100, 2) end,
        'averageOrderValue', case when k.p_aov = 0 then 0 else round((k.c_aov - k.p_aov) / k.p_aov * 100, 2) end,
        'repeatPurchaseRate', case when k.p_repeat = 0 then 0 else round((k.c_repeat - k.p_repeat) / k.p_repeat * 100, 2) end,
        'deliverySuccessRate', case when k.p_delivery = 0 then 0 else round((k.c_delivery - k.p_delivery) / k.p_delivery * 100, 2) end,
        'paymentCollectionRate', case when k.p_collection = 0 then 0 else round((k.c_collection - k.p_collection) / k.p_collection * 100, 2) end,
        'conversion', case when k.p_collection = 0 then 0 else round((k.c_collection - k.p_collection) / k.p_collection * 100, 2) end,
        'grossMargin', case when k.p_margin = 0 then 0 else round((k.c_margin - k.p_margin) / k.p_margin * 100, 2) end
      ),
      'revenueSeries', coalesce((
        with days as (
          select g::date as day
          from generate_series(
            (p_from at time zone 'Africa/Accra')::date,
            (p_to at time zone 'Africa/Accra')::date,
            interval '1 day'
          ) as g
        ),
        agg as (
          select co.recognized_date as day, sum(co.net) as revenue, count(*) as orders
          from current_orders co
          group by co.recognized_date
        )
        select jsonb_agg(jsonb_build_object(
          'date', to_char(days.day, 'YYYY-MM-DD'),
          'revenue', round(coalesce(agg.revenue, 0), 2),
          'orders', coalesce(agg.orders, 0)
        ) order by days.day)
        from days
        left join agg on agg.day = days.day
      ), '[]'::jsonb),
      'categoryRevenue', coalesce((
        with category_totals as (
          select
            coalesce(cat.name, 'Uncategorized') as category,
            sum(coalesce(oi.line_total * co.net / nullif(co.gross, 0), 0)) as revenue,
            sum(oi.quantity) as units
          from current_orders co
          join public.order_items oi on oi.order_id = co.order_id
          left join public.products pr on pr.id = oi.product_id
          left join public.categories cat on cat.id = pr.category_id
          group by coalesce(cat.name, 'Uncategorized')
        )
        select jsonb_agg(jsonb_build_object(
          'category', category,
          'revenue', round(revenue, 2),
          'units', units
        ) order by revenue desc, category)
        from category_totals
      ), '[]'::jsonb),
      'topProducts', coalesce((
        with current_products as (
          select
            oi.product_id,
            max(oi.product_name) as name,
            max(oi.product_slug) as slug,
            max(coalesce(oi.image_url, pr.image_url)) as image_url,
            max(cat.name) as category,
            sum(oi.quantity) as units,
            sum(coalesce(oi.line_total * co.net / nullif(co.gross, 0), 0)) as revenue
          from current_orders co
          join public.order_items oi on oi.order_id = co.order_id
          left join public.products pr on pr.id = oi.product_id
          left join public.categories cat on cat.id = pr.category_id
          group by oi.product_id
        ),
        previous_products as (
          select oi.product_id, sum(oi.quantity) as units
          from previous_orders po
          join public.order_items oi on oi.order_id = po.order_id
          group by oi.product_id
        ),
        ranked as (
          select
            cp.*,
            coalesce(inv.available_quantity, 0) as stock,
            case when coalesce(pp.units, 0) = 0 then 0 else round((cp.units - pp.units)::numeric / pp.units * 100, 2) end as trend
          from current_products cp
          left join previous_products pp on pp.product_id = cp.product_id
          left join public.inventory inv on inv.product_id = cp.product_id
          order by cp.units desc, cp.revenue desc
          limit 5
        )
        select jsonb_agg(jsonb_build_object(
          'id', r.product_id,
          'name', coalesce(r.name, 'Unknown product'),
          'category', coalesce(r.category, 'Uncategorized'),
          'units', r.units,
          'revenue', round(r.revenue, 2),
          'stock', r.stock,
          'trend', r.trend
        ) order by r.units desc, r.revenue desc)
        from ranked r
      ), '[]'::jsonb),
      'deliveryStatus', coalesce((
        select jsonb_agg(jsonb_build_object('status', s.status, 'count', coalesce(a.count, 0)) order by s.status)
        from (values ('pending'), ('assigned'), ('picked_up'), ('in_transit'), ('delivered'), ('failed')) as s(status)
        left join (
          select d.status, count(*) as count
          from public.deliveries d
          where d.created_at >= p_from and d.created_at <= p_to
          group by d.status
        ) a on a.status = s.status
      ), '[]'::jsonb),
      'paymentStatus', coalesce((
        select jsonb_agg(jsonb_build_object('status', s.status, 'count', coalesce(a.count, 0)) order by s.status)
        from (values ('pending'), ('processing'), ('successful'), ('failed'), ('abandoned'), ('refunded'), ('reversed'), ('paid')) as s(status)
        left join (
          select pf.status, count(*) as count
          from public.phase05_payment_facts pf
          where pf.occurred_at >= p_from and pf.occurred_at <= p_to
          group by pf.status
        ) a on a.status = s.status
      ), '[]'::jsonb),
      'orderStatus', coalesce((
        select jsonb_agg(jsonb_build_object('status', s.status, 'count', coalesce(a.count, 0)) order by s.status)
        from (values ('pending'), ('processing'), ('shipped'), ('delivered'), ('cancelled')) as s(status)
        left join (
          select o.status::text as status, count(*) as count
          from public.orders o
          where o.placed_at >= p_from and o.placed_at <= p_to
          group by o.status::text
        ) a on a.status = s.status
      ), '[]'::jsonb),
      'recentActivity', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', a.id,
          'type', a.type,
          'title', a.title,
          'subtitle', a.subtitle,
          'amount', a.amount,
          'occurredAt', a.occurred_at
        ) order by a.occurred_at desc)
        from (
          select * from (
            select o.id::text as id, 'order' as type, 'Order ' || o.order_number as title, coalesce(o.contact_name, '') as subtitle, o.total as amount, o.created_at as occurred_at
            from public.orders o
            where o.created_at >= p_from and o.created_at <= p_to
            union all
            select p.id::text, 'payment', 'Payment ' || coalesce(p.reference, ''), coalesce(p.status::text, ''), p.amount, coalesce(p.paid_at, p.created_at)
            from public.payments p
            where coalesce(p.paid_at, p.created_at) >= p_from and coalesce(p.paid_at, p.created_at) <= p_to
            union all
            select fe.id::text, 'financial', fe.description, coalesce(fe.category, ''), fe.amount, fe.occurred_at
            from public.financial_entries fe
            where fe.occurred_at >= p_from and fe.occurred_at <= p_to
            union all
            select d.id::text, 'delivery', 'Delivery ' || coalesce(o.order_number, ''), coalesce(d.status, ''), d.delivery_fee, d.created_at
            from public.deliveries d
            left join public.orders o on o.id = d.order_id
            where d.created_at >= p_from and d.created_at <= p_to
          ) all_activity
          order by occurred_at desc
          limit 10
        ) a
      ), '[]'::jsonb),
      'customerLocations', coalesce((
        select jsonb_agg(jsonb_build_object('location', loc.location, 'customers', loc.customers) order by loc.customers desc, loc.location)
        from (
          select coalesce(nullif(btrim(ca.area), ''), nullif(ca.city, ''), 'Unknown') as location, count(distinct pr.id) as customers
          from public.profiles pr
          left join public.customer_addresses ca on ca.user_id = pr.id and ca.is_default
          group by coalesce(nullif(btrim(ca.area), ''), nullif(ca.city, ''), 'Unknown')
          order by customers desc
          limit 5
        ) loc
      ), '[]'::jsonb)
    )
    from kpi_values k
  );
end;
$$;

drop function if exists public.analytics_revenue(timestamptz, timestamptz, timestamptz, timestamptz, text, text);
create function public.analytics_revenue(p_from timestamptz, p_to timestamptz, p_previous_from timestamptz, p_previous_to timestamptz, p_granularity text, p_group_by text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return (
    with current_orders as (
      select * from public.phase05_revenue_orders
      where recognized_at >= p_from and recognized_at <= p_to
    ),
    previous_orders as (
      select * from public.phase05_revenue_orders
      where recognized_at >= p_previous_from and recognized_at <= p_previous_to
    ),
    bounds as (
      select
        case lower(coalesce(p_granularity, 'day'))
          when 'week' then date_trunc('week', (p_from at time zone 'Africa/Accra')::timestamp)::date
          when 'month' then date_trunc('month', (p_from at time zone 'Africa/Accra')::timestamp)::date
          when 'quarter' then date_trunc('quarter', (p_from at time zone 'Africa/Accra')::timestamp)::date
          when 'year' then date_trunc('year', (p_from at time zone 'Africa/Accra')::timestamp)::date
          else (p_from at time zone 'Africa/Accra')::date
        end as start_day,
        case lower(coalesce(p_granularity, 'day'))
          when 'week' then date_trunc('week', (p_to at time zone 'Africa/Accra')::timestamp)::date
          when 'month' then date_trunc('month', (p_to at time zone 'Africa/Accra')::timestamp)::date
          when 'quarter' then date_trunc('quarter', (p_to at time zone 'Africa/Accra')::timestamp)::date
          when 'year' then date_trunc('year', (p_to at time zone 'Africa/Accra')::timestamp)::date
          else (p_to at time zone 'Africa/Accra')::date
        end as end_day,
        case lower(coalesce(p_granularity, 'day'))
          when 'week' then interval '1 week'
          when 'month' then interval '1 month'
          when 'quarter' then interval '3 months'
          when 'year' then interval '1 year'
          else interval '1 day'
        end as step
    ),
    buckets as (
      select g::date as day
      from bounds b
      cross join generate_series(b.start_day, b.end_day, b.step) as g
    ),
    bucketed_orders as (
      select
        case lower(coalesce(p_granularity, 'day'))
          when 'week' then date_trunc('week', (co.recognized_at at time zone 'Africa/Accra')::timestamp)::date
          when 'month' then date_trunc('month', (co.recognized_at at time zone 'Africa/Accra')::timestamp)::date
          when 'quarter' then date_trunc('quarter', (co.recognized_at at time zone 'Africa/Accra')::timestamp)::date
          when 'year' then date_trunc('year', (co.recognized_at at time zone 'Africa/Accra')::timestamp)::date
          else (co.recognized_at at time zone 'Africa/Accra')::date
        end as day,
        co.gross,
        co.net,
        co.discount,
        co.refund,
        co.order_id
      from current_orders co
    ),
    series_agg as (
      select
        day,
        sum(gross) as gross,
        sum(net) as net,
        sum(discount) as discount,
        sum(refund) as refund,
        count(distinct order_id) as orders
      from bucketed_orders
      group by day
    ),
    raw_breakdown as (
      select
        case lower(coalesce(p_group_by, 'category'))
          when 'product' then coalesce(oi.product_id::text, 'unknown')
          when 'payment_method' then coalesce(pf.payment_method, 'unknown')
          when 'area' then coalesce(nullif(btrim(co.delivery_area), ''), 'Unknown')
          else coalesce(cat.name, 'Uncategorized')
        end as group_key,
        coalesce(oi.product_name, 'Unknown product') as product_label,
        coalesce(cat.name, 'Uncategorized') as category_label,
        coalesce(pf.payment_method, 'Unknown') as method_label,
        coalesce(nullif(btrim(co.delivery_area), ''), 'Unknown') as area_label,
        oi.line_total,
        oi.quantity,
        co.order_id,
        co.gross,
        co.net
      from current_orders co
      join public.order_items oi on oi.order_id = co.order_id
      left join public.products pr on pr.id = oi.product_id
      left join public.categories cat on cat.id = pr.category_id
      left join lateral (
        select p.payment_method::text as payment_method
        from public.payments p
        where p.order_id = co.order_id and p.status in ('successful', 'paid')
        order by coalesce(p.paid_at, p.created_at) desc
        limit 1
      ) pf on true
    ),
    breakdown_agg as (
      select
        group_key,
        case lower(coalesce(p_group_by, 'category'))
          when 'product' then max(product_label)
          when 'payment_method' then max(method_label)
          when 'area' then max(area_label)
          else max(category_label)
        end as label,
        sum(coalesce(line_total * net / nullif(gross, 0), 0)) as revenue,
        sum(gross) as gross,
        count(distinct order_id) as orders,
        sum(quantity) as units
      from raw_breakdown
      group by group_key
    ),
    current_totals as (
      select
        coalesce(sum(gross), 0) as gross,
        coalesce(sum(net), 0) as net,
        coalesce(sum(discount), 0) as discount,
        coalesce(sum(refund), 0) as refund,
        count(*) as orders
      from current_orders
    ),
    previous_totals as (
      select
        coalesce(sum(gross), 0) as gross,
        coalesce(sum(net), 0) as net,
        coalesce(sum(discount), 0) as discount,
        coalesce(sum(refund), 0) as refund,
        count(*) as orders
      from previous_orders
    )
    select jsonb_build_object(
      'series', coalesce((
        select jsonb_agg(jsonb_build_object(
          'date', to_char(b.day, 'YYYY-MM-DD'),
          'gross', round(coalesce(sa.gross, 0), 2),
          'net', round(coalesce(sa.net, 0), 2),
          'discount', round(coalesce(sa.discount, 0), 2),
          'refund', round(coalesce(sa.refund, 0), 2),
          'orders', coalesce(sa.orders, 0)
        ) order by b.day)
        from buckets b
        left join series_agg sa on sa.day = b.day
      ), '[]'::jsonb),
      'breakdown', coalesce((
        select jsonb_agg(jsonb_build_object(
          'key', ba.group_key,
          'label', ba.label,
          'revenue', round(ba.revenue, 2),
          'gross', round(ba.gross, 2),
          'orders', ba.orders,
          'units', ba.units
        ) order by ba.revenue desc)
        from breakdown_agg ba
      ), '[]'::jsonb),
      'totals', jsonb_build_object(
        'gross', round(ct.gross, 2),
        'net', round(ct.net, 2),
        'discount', round(ct.discount, 2),
        'refund', round(ct.refund, 2),
        'orders', ct.orders,
        'averageOrderValue', case when ct.orders = 0 then 0 else round(ct.net / ct.orders, 2) end
      ),
      'comparison', jsonb_build_object(
        'gross', round(pt.gross, 2),
        'net', round(pt.net, 2),
        'orders', pt.orders,
        'averageOrderValue', case when pt.orders = 0 then 0 else round(pt.net / pt.orders, 2) end
      )
    )
    from current_totals ct
    cross join previous_totals pt
  );
end;
$$;

drop function if exists public.analytics_orders(timestamptz, timestamptz);
create function public.analytics_orders(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return (
    with period_orders as (
      select o.*
      from public.orders o
      where o.placed_at >= p_from and o.placed_at <= p_to
    ),
    status_counts as (
      select o.status::text as status, count(*) as count
      from period_orders o
      group by o.status::text
    ),
    payment_counts as (
      select o.payment_status::text as status, count(*) as count
      from period_orders o
      group by o.payment_status::text
    ),
    paid_revenue as (
      select coalesce(sum(p.amount), 0) as amount
      from public.payments p
      where p.status in ('successful', 'paid')
        and coalesce(p.paid_at, p.created_at) >= p_from
        and coalesce(p.paid_at, p.created_at) <= p_to
    ),
    trend_orders as (
      select (o.placed_at at time zone 'Africa/Accra')::date as day, count(*) as orders
      from period_orders o
      group by (o.placed_at at time zone 'Africa/Accra')::date
    ),
    trend_revenue as (
      select (coalesce(p.paid_at, p.created_at) at time zone 'Africa/Accra')::date as day, sum(p.amount) as revenue
      from public.payments p
      where p.status in ('successful', 'paid')
        and coalesce(p.paid_at, p.created_at) >= p_from
        and coalesce(p.paid_at, p.created_at) <= p_to
      group by (coalesce(p.paid_at, p.created_at) at time zone 'Africa/Accra')::date
    ),
    trend_days as (
      select g::date as day
      from generate_series((p_from at time zone 'Africa/Accra')::date, (p_to at time zone 'Africa/Accra')::date, interval '1 day') as g
    )
    select jsonb_build_object(
      'totals', jsonb_build_object(
        'total', (select count(*) from period_orders),
        'pending', coalesce((select count from status_counts where status = 'pending'), 0),
        'processing', coalesce((select count from status_counts where status = 'processing'), 0),
        'shipped', coalesce((select count from status_counts where status = 'shipped'), 0),
        'delivered', coalesce((select count from status_counts where status = 'delivered'), 0),
        'cancelled', coalesce((select count from status_counts where status = 'cancelled'), 0),
        'paidRevenue', round((select amount from paid_revenue), 2)
      ),
      'statusCounts', coalesce((select jsonb_object_agg(status, count) from status_counts), '{}'::jsonb),
      'paymentCounts', coalesce((select jsonb_object_agg(status, count) from payment_counts), '{}'::jsonb),
      'trend', coalesce((
        select jsonb_agg(jsonb_build_object(
          'date', to_char(td.day, 'YYYY-MM-DD'),
          'orders', coalesce(tos.orders, 0),
          'revenue', round(coalesce(tr.revenue, 0), 2)
        ) order by td.day)
        from trend_days td
        left join trend_orders tos on tos.day = td.day
        left join trend_revenue tr on tr.day = td.day
      ), '[]'::jsonb)
    )
  );
end;
$$;

drop function if exists public.analytics_products(timestamptz, timestamptz, integer);
create function public.analytics_products(p_from timestamptz, p_to timestamptz, p_limit integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return (
    with previous_from as (
      select p_from - (p_to - p_from) as value
    ),
    current_orders as (
      select * from public.phase05_revenue_orders
      where recognized_at >= p_from and recognized_at <= p_to
    ),
    previous_orders as (
      select ro.*
      from public.phase05_revenue_orders ro
      cross join previous_from pf
      where ro.recognized_at >= pf.value and ro.recognized_at <= p_from
    ),
    current_products as (
      select
        oi.product_id,
        max(oi.product_name) as name,
        max(oi.product_slug) as slug,
        max(coalesce(oi.image_url, pr.image_url)) as image_url,
        max(cat.name) as category,
        sum(oi.quantity) as units,
        sum(coalesce(oi.line_total * co.net / nullif(co.gross, 0), 0)) as revenue,
        count(distinct co.order_id) as orders
      from current_orders co
      join public.order_items oi on oi.order_id = co.order_id
      left join public.products pr on pr.id = oi.product_id
      left join public.categories cat on cat.id = pr.category_id
      group by oi.product_id
    ),
    previous_products as (
      select oi.product_id, sum(oi.quantity) as units
      from previous_orders po
      join public.order_items oi on oi.order_id = po.order_id
      group by oi.product_id
    ),
    items as (
      select
        cp.*,
        coalesce(inv.available_quantity, 0) as stock,
        coalesce(inv.reorder_level, 0) as reorder_level,
        case
          when coalesce(inv.available_quantity, 0) <= 0 then 'out_of_stock'
          when coalesce(inv.available_quantity, 0) <= coalesce(inv.reorder_level, 0) then 'low_stock'
          else 'in_stock'
        end as status,
        case when coalesce(pp.units, 0) = 0 then 0 else round((cp.units - pp.units)::numeric / pp.units * 100, 2) end as trend
      from current_products cp
      left join previous_products pp on pp.product_id = cp.product_id
      left join public.inventory inv on inv.product_id = cp.product_id
    ),
    selected as (
      select * from items
      order by units desc, revenue desc
      limit greatest(coalesce(p_limit, 20), 0)
    ),
    inventory_state as (
      select
        count(*) as total,
        count(*) filter (where pr.is_active) as active,
        count(*) filter (where coalesce(inv.available_quantity, 0) <= coalesce(inv.reorder_level, 0) and coalesce(inv.available_quantity, 0) > 0) as low_stock,
        count(*) filter (where coalesce(inv.available_quantity, 0) <= 0) as out_of_stock
      from public.products pr
      left join public.inventory inv on inv.product_id = pr.id
    )
    select jsonb_build_object(
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', s.product_id,
          'name', coalesce(s.name, 'Unknown product'),
          'slug', coalesce(s.slug, ''),
          'category', coalesce(s.category, 'Uncategorized'),
          'units', s.units,
          'revenue', round(s.revenue, 2),
          'orders', s.orders,
          'stock', s.stock,
          'reorderLevel', s.reorder_level,
          'status', s.status,
          'trend', s.trend,
          'imageUrl', s.image_url
        ) order by s.units desc, s.revenue desc)
        from selected s
      ), '[]'::jsonb),
      'totals', jsonb_build_object(
        'units', coalesce((select sum(units) from items), 0),
        'revenue', round(coalesce((select sum(revenue) from items), 0), 2),
        'active', (select active from inventory_state),
        'lowStock', (select low_stock from inventory_state),
        'outOfStock', (select out_of_stock from inventory_state)
      )
    )
  );
end;
$$;

drop function if exists public.analytics_customers(timestamptz, timestamptz, integer, integer);
create function public.analytics_customers(p_from timestamptz, p_to timestamptz, p_limit integer, p_offset integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return (
    with lifetime as (
      select
        ro.customer_id,
        count(*) as orders,
        sum(ro.net) as spend,
        max(ro.recognized_at) as last_order_at
      from public.phase05_revenue_orders ro
      where ro.customer_id is not null
      group by ro.customer_id
    ),
    stats as (
      select
        pr.id as customer_id,
        pr.full_name,
        pr.email,
        pr.phone,
        coalesce(nullif(btrim(ca.area), ''), nullif(ca.city, ''), 'Unknown') as location,
        coalesce(l.orders, 0) as orders,
        coalesce(l.spend, 0) as spend,
        l.last_order_at,
        pr.created_at
      from public.profiles pr
      left join lifetime l on l.customer_id = pr.id
      left join lateral (
        select addr.area, addr.city
        from public.customer_addresses addr
        where addr.user_id = pr.id
        order by addr.is_default desc, addr.created_at desc
        limit 1
      ) ca on true
    ),
    segmented as (
      select
        s.*,
        (
          select cs.segment_key
          from public.customer_segments cs
          where cs.is_active
            and s.orders >= cs.min_orders
            and s.spend >= cs.min_spend
            and (
              cs.inactive_days is null
              or (s.last_order_at is not null and s.last_order_at <= now() - make_interval(days => cs.inactive_days))
            )
          order by case cs.segment_key when 'vip' then 4 when 'regular' then 3 when 'at_risk' then 2 else 1 end desc
          limit 1
        ) as segment_key
      from stats s
    ),
    selected as (
      select *
      from segmented
      order by spend desc, full_name
      limit greatest(coalesce(p_limit, 20), 0)
      offset greatest(coalesce(p_offset, 0), 0)
    )
    select jsonb_build_object(
      'kpis', jsonb_build_object(
        'total', (select count(*) from stats),
        'new', (select count(*) from stats where created_at >= p_from and created_at <= p_to),
        'returning', (select count(*) from stats where orders >= 2 and last_order_at >= p_from and last_order_at <= p_to),
        'active', (select count(*) from stats where last_order_at >= p_from and last_order_at <= p_to),
        'averageLifetimeValue', coalesce((
          select sum(spend) / nullif(count(*) filter (where orders > 0), 0)
          from stats
        ), 0),
        'repeatRate', coalesce((
          select round(
            (count(*) filter (where orders >= 2))::numeric
              / nullif(count(*) filter (where orders > 0), 0) * 100,
            2
          )
          from stats
        ), 0)
      ),
      'segments', coalesce((
        with segment_totals as (
          select
            cs.segment_key,
            cs.label,
            count(sg.customer_id) as customers,
            coalesce(sum(sg.spend), 0) as revenue
          from public.customer_segments cs
          left join segmented sg on sg.segment_key = cs.segment_key
          where cs.is_active
          group by cs.segment_key, cs.label
        )
        select jsonb_agg(jsonb_build_object(
          'key', segment_key,
          'label', label,
          'customers', customers,
          'revenue', round(revenue, 2)
        ) order by case segment_key when 'vip' then 4 when 'regular' then 3 when 'at_risk' then 2 else 1 end desc)
        from segment_totals
      ), '[]'::jsonb),
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', s.customer_id,
          'name', coalesce(s.full_name, ''),
          'email', coalesce(s.email, ''),
          'phone', s.phone,
          'location', s.location,
          'orders', s.orders,
          'totalSpent', round(s.spend, 2),
          'averageOrderValue', case when s.orders = 0 then 0 else round(s.spend / s.orders, 2) end,
          'status', coalesce(s.segment_key, 'new'),
          'lastOrderAt', s.last_order_at
        ) order by s.spend desc, s.full_name)
        from selected s
      ), '[]'::jsonb),
      'totalCount', (select count(*) from stats)
    )
  );
end;
$$;

drop function if exists public.analytics_inventory(integer, integer);
create function public.analytics_inventory(p_limit integer, p_offset integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return (
    with stock as (
      select
        pr.id,
        pr.name,
        pr.slug,
        pr.price,
        coalesce(cat.name, 'Uncategorized') as category,
        coalesce(inv.available_quantity, 0) as stock,
        coalesce(inv.reorder_level, 0) as reorder_level,
        case
          when coalesce(inv.available_quantity, 0) <= 0 then 'out_of_stock'
          when coalesce(inv.available_quantity, 0) <= coalesce(inv.reorder_level, 0) then 'low_stock'
          else 'in_stock'
        end as status,
        coalesce(inv.available_quantity, 0) * coalesce(pr.price, 0) as value,
        inv.updated_at
      from public.products pr
      left join public.categories cat on cat.id = pr.category_id
      left join public.inventory inv on inv.product_id = pr.id
    ),
    last_movement as (
      select im.product_id, max(im.created_at) as last_movement_at
      from public.inventory_movements im
      group by im.product_id
    ),
    selected as (
      select s.*, lm.last_movement_at
      from stock s
      left join last_movement lm on lm.product_id = s.id
      order by
        case s.status when 'out_of_stock' then 0 when 'low_stock' then 1 else 2 end,
        s.stock,
        s.name
      limit greatest(coalesce(p_limit, 20), 0)
      offset greatest(coalesce(p_offset, 0), 0)
    ),
    recent_movements as (
      select
        im.id,
        im.product_id,
        coalesce(pr.name, 'Unknown product') as product_name,
        im.movement_type::text as movement_type,
        im.quantity,
        im.reason,
        im.created_at,
        coalesce(pro.full_name, '') as actor_name
      from public.inventory_movements im
      left join public.products pr on pr.id = im.product_id
      left join public.profiles pro on pro.id = im.performed_by
      order by im.created_at desc
      limit 20
    )
    select jsonb_build_object(
      'kpis', jsonb_build_object(
        'totalProducts', (select count(*) from stock),
        'inStock', (select count(*) from stock where status = 'in_stock'),
        'lowStock', (select count(*) from stock where status = 'low_stock'),
        'outOfStock', (select count(*) from stock where status = 'out_of_stock'),
        'stockValue', round(coalesce((select sum(value) from stock), 0), 2)
      ),
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', s.id,
          'name', s.name,
          'category', s.category,
          'stock', s.stock,
          'reorderLevel', s.reorder_level,
          'status', s.status,
          'value', round(s.value, 2),
          'lastMovementAt', s.last_movement_at
        ) order by
          case s.status when 'out_of_stock' then 0 when 'low_stock' then 1 else 2 end,
          s.stock,
          s.name)
        from selected s
      ), '[]'::jsonb),
      'movements', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', rm.id,
          'productId', rm.product_id,
          'productName', rm.product_name,
          'type', rm.movement_type,
          'quantity', rm.quantity,
          'reason', rm.reason,
          'createdAt', rm.created_at,
          'actorName', rm.actor_name
        ) order by rm.created_at desc)
        from recent_movements rm
      ), '[]'::jsonb)
    )
  );
end;
$$;

drop function if exists public.analytics_delivery(timestamptz, timestamptz);
create function public.analytics_delivery(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return (
    with period_deliveries as (
      select d.*
      from public.deliveries d
      where d.created_at >= p_from and d.created_at <= p_to
    ),
    driver_stats as (
      select
        dp.id,
        dp.full_name,
        dp.phone,
        dp.vehicle,
        dp.rating,
        count(d.id) as total,
        count(d.id) filter (where d.status = 'delivered') as delivered
      from public.delivery_persons dp
      left join public.deliveries d on d.driver_id = dp.id
      group by dp.id, dp.full_name, dp.phone, dp.vehicle, dp.rating
    ),
    recent_events as (
      select
        de.id,
        de.delivery_id,
        de.to_status,
        de.note,
        de.created_at,
        coalesce(dp.full_name, '') as driver_name,
        coalesce(o.order_number, '') as order_number
      from public.delivery_events de
      join public.deliveries d on d.id = de.delivery_id
      left join public.delivery_persons dp on dp.id = d.driver_id
      left join public.orders o on o.id = d.order_id
      where de.created_at >= p_from and de.created_at <= p_to
      order by de.created_at desc
      limit 20
    ),
    delivery_items as (
      select
        d.id,
        coalesce(o.order_number, '') as order_number,
        coalesce(o.contact_name, '') as customer,
        o.contact_phone as phone,
        coalesce(d.address_text, o.delivery_address, '') as address,
        d.status,
        coalesce(dp.full_name, '') as driver,
        d.eta_at,
        o.placed_at,
        d.delivered_at
      from period_deliveries d
      left join public.orders o on o.id = d.order_id
      left join public.delivery_persons dp on dp.id = d.driver_id
      order by o.placed_at desc
    )
    select jsonb_build_object(
      'kpis', jsonb_build_object(
        'total', (select count(*) from period_deliveries),
        'delivered', (select count(*) from period_deliveries where status = 'delivered'),
        'inTransit', (select count(*) from period_deliveries where status = 'in_transit'),
        'pending', (select count(*) from period_deliveries where status in ('pending', 'assigned', 'picked_up')),
        'failed', (select count(*) from period_deliveries where status = 'failed'),
        'successRate', case
          when (select count(*) from period_deliveries where status in ('delivered', 'failed')) = 0 then 0
          else round(
            (select count(*) from period_deliveries where status = 'delivered')::numeric
              / (select count(*) from period_deliveries where status in ('delivered', 'failed')) * 100,
            2
          )
        end,
        'averageDeliveryHours', coalesce((
          select round(avg(extract(epoch from (d.delivered_at - d.created_at)) / 3600)::numeric, 2)
          from period_deliveries d
          where d.delivered_at is not null
        ), 0)
      ),
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', di.id,
          'orderNumber', di.order_number,
          'customer', di.customer,
          'phone', di.phone,
          'address', di.address,
          'status', di.status,
          'driver', di.driver,
          'eta', di.eta_at,
          'placedAt', di.placed_at,
          'deliveredAt', di.delivered_at
        ) order by di.placed_at desc)
        from delivery_items di
      ), '[]'::jsonb),
      'drivers', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', ds.id,
          'name', ds.full_name,
          'phone', ds.phone,
          'vehicle', ds.vehicle,
          'total', ds.total,
          'delivered', ds.delivered,
          'successRate', case when ds.total = 0 then 0 else round(ds.delivered::numeric / ds.total * 100, 2) end,
          'rating', ds.rating
        ) order by ds.delivered desc, ds.full_name)
        from driver_stats ds
      ), '[]'::jsonb),
      'timeline', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', re.id,
          'orderNumber', re.order_number,
          'status', re.to_status,
          'driver', re.driver_name,
          'at', re.created_at,
          'note', re.note
        ) order by re.created_at desc)
        from recent_events re
      ), '[]'::jsonb)
    )
  );
end;
$$;

drop function if exists public.analytics_scorecards(timestamptz, timestamptz);
create function public.analytics_scorecards(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return (
    with previous_from as (
      select p_from - (p_to - p_from) as value
    ),
    current_orders as (
      select * from public.phase05_revenue_orders
      where recognized_at >= p_from and recognized_at <= p_to
    ),
    previous_orders as (
      select ro.*
      from public.phase05_revenue_orders ro
      cross join previous_from pf
      where ro.recognized_at >= pf.value and ro.recognized_at <= p_from
    ),
    current_customers as (
      select ro.customer_id, count(*) as order_count
      from current_orders ro
      where ro.customer_id is not null
      group by ro.customer_id
    ),
    previous_customers as (
      select ro.customer_id, count(*) as order_count
      from previous_orders ro
      where ro.customer_id is not null
      group by ro.customer_id
    ),
    current_delivery as (
      select
        count(*) filter (where d.status = 'delivered') as delivered,
        count(*) filter (where d.status in ('delivered', 'failed')) as terminal
      from public.deliveries d
      where coalesce(d.delivered_at, d.failed_at, d.created_at) >= p_from
        and coalesce(d.delivered_at, d.failed_at, d.created_at) <= p_to
    ),
    previous_delivery as (
      select
        count(*) filter (where d.status = 'delivered') as delivered,
        count(*) filter (where d.status in ('delivered', 'failed')) as terminal
      from public.deliveries d
      where coalesce(d.delivered_at, d.failed_at, d.created_at) >= (select value from previous_from)
        and coalesce(d.delivered_at, d.failed_at, d.created_at) <= p_from
    ),
    current_collection as (
      select
        count(*) as required,
        count(*) filter (where exists (
          select 1 from public.phase05_payment_facts pf
          where pf.order_id = o.id and pf.is_sale
        )) as collected
      from public.orders o
      where o.placed_at >= p_from and o.placed_at <= p_to
        and o.status::text <> 'cancelled'
        and not exists (
          select 1 from public.payments p
          where p.order_id = o.id and p.payment_method::text = 'cod'
        )
    ),
    previous_collection as (
      select
        count(*) as required,
        count(*) filter (where exists (
          select 1 from public.phase05_payment_facts pf
          where pf.order_id = o.id and pf.is_sale
        )) as collected
      from public.orders o
      where o.placed_at >= (select value from previous_from) and o.placed_at <= p_from
        and o.status::text <> 'cancelled'
        and not exists (
          select 1 from public.payments p
          where p.order_id = o.id and p.payment_method::text = 'cod'
        )
    ),
    metrics as (
      select
        'gross_sales' as metric_key,
        coalesce((select sum(gross) from current_orders), 0) as current_value,
        coalesce((select sum(gross) from previous_orders), 0) as previous_value
      union all
      select
        'net_sales',
        coalesce((select sum(net) from current_orders), 0),
        coalesce((select sum(net) from previous_orders), 0)
      union all
      select
        'total_orders',
        (select count(*) from current_orders),
        (select count(*) from previous_orders)
      union all
      select
        'average_order_value',
        case when (select count(*) from current_orders) = 0 then 0 else coalesce((select sum(net) from current_orders), 0) / (select count(*) from current_orders) end,
        case when (select count(*) from previous_orders) = 0 then 0 else coalesce((select sum(net) from previous_orders), 0) / (select count(*) from previous_orders) end
      union all
      select
        'repeat_purchase_rate',
        case when (select count(*) from current_customers) = 0 then 0 else round((select count(*) from current_customers where order_count >= 2)::numeric / (select count(*) from current_customers) * 100, 2) end,
        case when (select count(*) from previous_customers) = 0 then 0 else round((select count(*) from previous_customers where order_count >= 2)::numeric / (select count(*) from previous_customers) * 100, 2) end
      union all
      select
        'delivery_success_rate',
        case when (select terminal from current_delivery) = 0 then 0 else round((select delivered from current_delivery)::numeric / (select terminal from current_delivery) * 100, 2) end,
        case when (select terminal from previous_delivery) = 0 then 0 else round((select delivered from previous_delivery)::numeric / (select terminal from previous_delivery) * 100, 2) end
      union all
      select
        'payment_collection_rate',
        case when (select required from current_collection) = 0 then 0 else round((select collected from current_collection)::numeric / (select required from current_collection) * 100, 2) end,
        case when (select required from previous_collection) = 0 then 0 else round((select collected from previous_collection)::numeric / (select required from previous_collection) * 100, 2) end
    ),
    scored as (
      select
        st.metric_key,
        st.label,
        coalesce(m.current_value, 0) as actual,
        coalesce(m.previous_value, 0) as previous,
        st.target,
        st.unit,
        st.period,
        st.lower_is_better,
        st.description,
        case when st.target = 0 then 1 else abs(st.target) end as target_abs
      from public.scorecard_targets st
      left join metrics m on m.metric_key = st.metric_key
    )
    select jsonb_build_object('items', coalesce(jsonb_agg(jsonb_build_object(
      'key', s.metric_key,
      'label', s.label,
      'actual', round(s.actual, 2),
      'target', round(s.target, 2),
      'progress', case
        when s.target <= 0 then case when s.actual = 0 then 100 else 0 end
        when s.lower_is_better then
          case when s.actual <= 0 then 100 else least(100, greatest(0, round(s.target / s.actual * 100, 2))) end
        else least(100, greatest(0, round(s.actual / s.target * 100, 2)))
      end,
      'status', case
        when s.target <= 0 then
          case
            when s.actual = 0 then 'On Track'
            when s.lower_is_better then case when s.actual < 0 then 'Exceeding Target' else 'Below Target' end
            else case when s.actual > 0 then 'Exceeding Target' else 'Below Target' end
          end
        when s.lower_is_better then
          case
            when s.actual <= s.target_abs * 0.8 then 'Exceeding Target'
            when s.actual <= s.target_abs then 'On Track'
            when s.actual <= s.target_abs * 1.2 then 'Needs Attention'
            else 'Below Target'
          end
        else
          case
            when s.actual >= s.target_abs * 1.1 then 'Exceeding Target'
            when s.actual >= s.target_abs then 'On Track'
            when s.actual >= s.target_abs * 0.8 then 'Needs Attention'
            else 'Below Target'
          end
      end,
      'previous', round(s.previous, 2),
      'trend', case when s.previous = 0 then 0 else round((s.actual - s.previous) / s.previous * 100, 2) end,
      'unit', s.unit,
      'period', s.period,
      'lowerIsBetter', s.lower_is_better,
      'description', s.description
    ) order by s.metric_key), '[]'::jsonb))
    from scored s
  );
end;
$$;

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
        coalesce(p.reference, p.id::text) as reference,
        p.amount as amount,
        p.amount as gross_amount,
        0::numeric(14, 2) as discount_amount,
        case when p.status in ('refunded', 'reversed') then p.amount else 0::numeric(14, 2) end as refund_amount,
        coalesce(p.paid_at, p.created_at) as occurred_at,
        null::uuid as created_by,
        'payment' as source
      from public.payments p
      where p.status in ('successful', 'paid', 'refunded', 'reversed')
        and not exists (
          select 1 from public.orders o
          where o.id = p.order_id and o.status::text = 'cancelled'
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
        'manual' as source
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
          'source', s.source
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
create function public.record_financial_entry(p_type text, p_category text, p_description text, p_amount numeric, p_reference text, p_occurred_at timestamptz, p_actor_id uuid)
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
    entry_type, category, description, reference, amount, occurred_at, created_by
  )
  values (
    v_type,
    btrim(p_category),
    btrim(p_description),
    nullif(btrim(coalesce(p_reference, '')), ''),
    p_amount,
    coalesce(p_occurred_at, now()),
    p_actor_id
  )
  returning id into v_id;

  return v_id;
end;
$$;

drop function if exists public.delete_financial_entry(uuid, uuid);
create function public.delete_financial_entry(p_id uuid, p_actor_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted boolean := false;
begin
  perform pg_catalog.set_config('phase05.actor_id', coalesce(p_actor_id::text, ''), true);

  delete from public.financial_entries where id = p_id;
  v_deleted := found;

  return v_deleted;
end;
$$;

drop function if exists public.adjust_inventory_stock(uuid, text, integer, text, uuid, uuid);
create function public.adjust_inventory_stock(p_product_id uuid, p_movement_type text, p_quantity integer, p_reason text, p_reference_order_id uuid, p_actor_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_type text := lower(btrim(coalesce(p_movement_type, '')));
begin
  if v_type not in ('restock', 'sale', 'adjustment', 'damage', 'return', 'transfer') then
    raise exception 'Invalid inventory movement type' using errcode = '22023';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Inventory movement quantity must be positive' using errcode = '22023';
  end if;

  if not exists (select 1 from public.products where id = p_product_id) then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;

  insert into public.inventory_movements (
    product_id, movement_type, quantity, reason, reference_order_id, performed_by
  )
  values (
    p_product_id,
    v_type::public.inventory_movement_type,
    p_quantity,
    nullif(btrim(coalesce(p_reason, '')), ''),
    p_reference_order_id,
    p_actor_id
  )
  returning id into v_id;

  return v_id;
end;
$$;

drop function if exists public.update_delivery_status(uuid, text, uuid, text, uuid);
create function public.update_delivery_status(p_delivery_id uuid, p_status text, p_driver_id uuid, p_note text, p_actor_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delivery public.deliveries%rowtype;
  v_status text := lower(btrim(coalesce(p_status, '')));
  v_order_number text;
  v_order_status text;
begin
  if v_status not in ('pending', 'assigned', 'picked_up', 'in_transit', 'delivered', 'failed') then
    raise exception 'Invalid delivery status' using errcode = '22023';
  end if;

  select * into v_delivery
  from public.deliveries
  where id = p_delivery_id
  for update;

  if not found then
    raise exception 'Delivery not found' using errcode = 'P0002';
  end if;

  if p_driver_id is not null and not exists (select 1 from public.delivery_persons where id = p_driver_id) then
    raise exception 'Driver not found' using errcode = 'P0002';
  end if;

  update public.deliveries
    set
      status = v_status,
      driver_id = coalesce(p_driver_id, driver_id),
      assigned_at = case when v_status = 'assigned' then coalesce(assigned_at, now()) else assigned_at end,
      picked_up_at = case when v_status = 'picked_up' then coalesce(picked_up_at, now()) else picked_up_at end,
      delivered_at = case when v_status = 'delivered' then coalesce(delivered_at, now()) else delivered_at end,
      failed_at = case when v_status = 'failed' then coalesce(failed_at, now()) else failed_at end,
      incident_notes = case when v_status = 'failed' and p_note is not null then p_note else incident_notes end
  where id = p_delivery_id;

  insert into public.delivery_events (delivery_id, from_status, to_status, note, actor_id)
  values (p_delivery_id, v_delivery.status, v_status, nullif(btrim(coalesce(p_note, '')), ''), p_actor_id);

  select o.order_number, o.status::text
    into v_order_number, v_order_status
  from public.orders o
  where o.id = v_delivery.order_id;

  return jsonb_build_object(
    'id', p_delivery_id,
    'status', v_status,
    'previousStatus', v_delivery.status,
    'orderNumber', v_order_number,
    'orderStatus', v_order_status
  );
end;
$$;

drop function if exists public.set_scorecard_target(text, numeric, text, text, boolean, text, uuid);
create function public.set_scorecard_target(p_metric_key text, p_target numeric, p_label text, p_unit text, p_lower_is_better boolean, p_period text, p_actor_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_metric_key is null or btrim(p_metric_key) = '' then
    raise exception 'Scorecard metric key is required' using errcode = '22004';
  end if;

  if p_target is null then
    raise exception 'Scorecard target is required' using errcode = '22004';
  end if;

  insert into public.scorecard_targets (
    metric_key, label, target, unit, period, lower_is_better, updated_by, updated_at
  )
  values (
    btrim(p_metric_key),
    coalesce(nullif(btrim(coalesce(p_label, '')), ''), btrim(p_metric_key)),
    p_target,
    coalesce(nullif(btrim(coalesce(p_unit, '')), ''), 'currency'),
    coalesce(nullif(btrim(coalesce(p_period, '')), ''), 'daily'),
    coalesce(p_lower_is_better, false),
    p_actor_id,
    now()
  )
  on conflict (metric_key) do update
    set
      label = excluded.label,
      target = excluded.target,
      unit = excluded.unit,
      period = excluded.period,
      lower_is_better = excluded.lower_is_better,
      updated_by = excluded.updated_by,
      updated_at = now();
end;
$$;

revoke all on function public.analytics_overview(timestamptz, timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.analytics_revenue(timestamptz, timestamptz, timestamptz, timestamptz, text, text) from public, anon, authenticated;
revoke all on function public.analytics_orders(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.analytics_products(timestamptz, timestamptz, integer) from public, anon, authenticated;
revoke all on function public.analytics_customers(timestamptz, timestamptz, integer, integer) from public, anon, authenticated;
revoke all on function public.analytics_inventory(integer, integer) from public, anon, authenticated;
revoke all on function public.analytics_delivery(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.analytics_scorecards(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.analytics_ledger(timestamptz, timestamptz, integer, integer) from public, anon, authenticated;
revoke all on function public.record_financial_entry(text, text, text, numeric, text, timestamptz, uuid) from public, anon, authenticated;
revoke all on function public.delete_financial_entry(uuid, uuid) from public, anon, authenticated;
revoke all on function public.adjust_inventory_stock(uuid, text, integer, text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.update_delivery_status(uuid, text, uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.set_scorecard_target(text, numeric, text, text, boolean, text, uuid) from public, anon, authenticated;

grant execute on function public.analytics_overview(timestamptz, timestamptz, timestamptz, timestamptz) to service_role;
grant execute on function public.analytics_revenue(timestamptz, timestamptz, timestamptz, timestamptz, text, text) to service_role;
grant execute on function public.analytics_orders(timestamptz, timestamptz) to service_role;
grant execute on function public.analytics_products(timestamptz, timestamptz, integer) to service_role;
grant execute on function public.analytics_customers(timestamptz, timestamptz, integer, integer) to service_role;
grant execute on function public.analytics_inventory(integer, integer) to service_role;
grant execute on function public.analytics_delivery(timestamptz, timestamptz) to service_role;
grant execute on function public.analytics_scorecards(timestamptz, timestamptz) to service_role;
grant execute on function public.analytics_ledger(timestamptz, timestamptz, integer, integer) to service_role;
grant execute on function public.record_financial_entry(text, text, text, numeric, text, timestamptz, uuid) to service_role;
grant execute on function public.delete_financial_entry(uuid, uuid) to service_role;
grant execute on function public.adjust_inventory_stock(uuid, text, integer, text, uuid, uuid) to service_role;
grant execute on function public.update_delivery_status(uuid, text, uuid, text, uuid) to service_role;
grant execute on function public.set_scorecard_target(text, numeric, text, text, boolean, text, uuid) to service_role;

