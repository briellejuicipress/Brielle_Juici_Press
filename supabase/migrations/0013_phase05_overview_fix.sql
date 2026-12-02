create or replace function public.analytics_overview(p_from timestamptz, p_to timestamptz, p_previous_from timestamptz, p_previous_to timestamptz)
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
