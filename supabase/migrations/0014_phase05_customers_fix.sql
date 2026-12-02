create or replace function public.analytics_customers(p_from timestamptz, p_to timestamptz, p_limit integer, p_offset integer)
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
