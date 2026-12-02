create or replace function public.analytics_scorecards(p_from timestamptz, p_to timestamptz)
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
