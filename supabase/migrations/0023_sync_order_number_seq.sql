-- 0023_sync_order_number_seq.sql
-- Advances public.order_number_seq past any existing BRL-NNNNNN order number so
-- future manual or customer checkouts cannot collide with BRL-000027.

select setval(
  'public.order_number_seq',
  greatest(
    coalesce(
      (
        select max((substring(order_number from '^BRL-([0-9]+)$'))::bigint)
        from public.orders
      ),
      1
    ),
    1
  ),
  true
);
