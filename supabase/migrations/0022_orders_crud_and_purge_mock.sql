-- 0022_orders_crud_and_purge_mock.sql
-- 1) Fixes guard_order_items_writes() BEFORE DELETE trigger return value so cascading
--    and explicit order_items deletes succeed inside trusted server workflows.
-- 2) Purges seeded local_store mock orders from public.orders and recomputes product
--    review counts/ratings from approved public.reviews rows.
-- 3) Adds trusted RPCs: create_manual_brielle_order, update_brielle_order_details,
--    and delete_brielle_orders for full admin Order Management CRUD.

create or replace function public.guard_order_items_writes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_trusted_context() then
    raise exception 'Order items may only be modified through trusted order workflows' using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

-- Purge legacy/seeded mock orders and recompute product review summaries strictly from real reviews.
delete from public.orders
where legacy_source = 'local_store';

update public.products p
set
  review_count = coalesce(r.cnt, 0),
  rating = r.avg_rating
from (
  select
    p2.id,
    count(rev.id)::integer as cnt,
    case
      when count(rev.id) > 0 then round(avg(rev.rating)::numeric, 2)
      else null::numeric
    end as avg_rating
  from public.products p2
  left join public.reviews rev
    on rev.product_id = p2.id
   and rev.moderation_status = 'approved'
  group by p2.id
) r
where r.id = p.id;

drop function if exists public.create_manual_brielle_order(
  uuid, uuid, text, text, text, text, text, text,
  public.order_status, public.payment_method, public.payment_status,
  numeric, numeric, timestamptz, boolean, jsonb
);

create function public.create_manual_brielle_order(
  p_actor_id uuid,
  p_customer_id uuid default null,
  p_contact_name text default '',
  p_contact_email text default null,
  p_contact_phone text default '',
  p_delivery_address text default '',
  p_delivery_area text default '',
  p_delivery_instructions text default '',
  p_status public.order_status default 'pending',
  p_payment_method public.payment_method default 'cod',
  p_payment_status public.payment_status default 'pending',
  p_delivery_fee numeric default 0,
  p_discount numeric default 0,
  p_placed_at timestamptz default null,
  p_deduct_stock boolean default true,
  p_items jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_placed_at timestamptz := coalesce(p_placed_at, now());
  v_paid_at timestamptz;
  v_subtotal numeric(12, 2) := 0;
  v_delivery_fee numeric(12, 2) := round(greatest(coalesce(p_delivery_fee, 0), 0), 2);
  v_discount numeric(12, 2);
  v_total numeric(12, 2);
  v_item jsonb;
  v_prod record;
  v_prod_id uuid;
  v_prod_name text;
  v_prod_slug text;
  v_image_url text;
  v_qty integer;
  v_unit_price numeric(12, 2);
  v_line_total numeric(12, 2);
  v_avail integer;
  v_pay_status text;
begin
  if not (public.is_trusted_context() or public.is_staff()) then
    raise exception 'Only staff can create manual orders' using errcode = '42501';
  end if;

  if btrim(coalesce(p_contact_name, '')) = '' then
    raise exception 'Customer name is required' using errcode = '22004';
  end if;

  if btrim(coalesce(p_contact_phone, '')) = '' then
    raise exception 'Customer phone is required' using errcode = '22004';
  end if;

  if btrim(coalesce(p_delivery_address, '')) = '' then
    raise exception 'Delivery address is required' using errcode = '22004';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'At least one order item is required' using errcode = '22023';
  end if;

  v_paid_at := case when p_payment_status = 'paid' then v_placed_at else null end;

  insert into public.orders (
    customer_id,
    contact_name,
    contact_email,
    contact_phone,
    delivery_address,
    delivery_area,
    delivery_instructions,
    status,
    payment_status,
    subtotal,
    delivery_fee,
    discount,
    total,
    currency,
    placed_at,
    paid_at,
    legacy_source
  )
  values (
    p_customer_id,
    btrim(p_contact_name),
    nullif(lower(btrim(coalesce(p_contact_email, ''))), ''),
    btrim(p_contact_phone),
    btrim(p_delivery_address),
    coalesce(btrim(p_delivery_area), ''),
    coalesce(btrim(p_delivery_instructions), ''),
    p_status,
    p_payment_status,
    0,
    v_delivery_fee,
    0,
    0,
    'GHS',
    v_placed_at,
    v_paid_at,
    'admin_manual'
  )
  returning id, order_number into v_order_id, v_order_number;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    if v_qty <= 0 then
      raise exception 'Item quantity must be at least 1' using errcode = '22023';
    end if;

    v_prod_id := null;
    if coalesce(btrim(v_item->>'productId'), '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_prod_id := (v_item->>'productId')::uuid;
      select id, name, slug, price, image_url
        into v_prod
      from public.products
      where id = v_prod_id;

      if not found then
        raise exception 'Product % not found', v_item->>'productId' using errcode = 'P0002';
      end if;

      v_prod_name := coalesce(nullif(btrim(v_item->>'productName'), ''), v_prod.name);
      v_prod_slug := coalesce(nullif(btrim(v_item->>'productSlug'), ''), v_prod.slug);
      v_image_url := coalesce(nullif(btrim(v_item->>'imageUrl'), ''), v_prod.image_url);
      v_unit_price := coalesce(nullif(v_item->>'unitPrice', '')::numeric, v_prod.price);
    else
      v_prod_name := btrim(coalesce(v_item->>'productName', ''));
      v_prod_slug := nullif(btrim(coalesce(v_item->>'productSlug', '')), '');
      v_image_url := nullif(btrim(coalesce(v_item->>'imageUrl', '')), '');
      v_unit_price := nullif(v_item->>'unitPrice', '')::numeric;
      if v_prod_name = '' or v_unit_price is null or v_unit_price < 0 then
        raise exception 'Manual order items require a product name and valid unit price' using errcode = '22023';
      end if;
    end if;

    v_unit_price := round(greatest(v_unit_price, 0), 2);
    v_line_total := round(v_unit_price * v_qty, 2);
    v_subtotal := v_subtotal + v_line_total;

    insert into public.order_items (
      order_id,
      product_id,
      product_name,
      product_slug,
      image_url,
      quantity,
      unit_price,
      line_total
    )
    values (
      v_order_id,
      v_prod_id,
      v_prod_name,
      v_prod_slug,
      v_image_url,
      v_qty,
      v_unit_price,
      v_line_total
    );

    if p_deduct_stock and p_status <> 'cancelled' and v_prod_id is not null then
      select available_quantity
        into v_avail
      from public.inventory
      where product_id = v_prod_id
      for update;

      if found then
        if v_avail < v_qty then
          raise exception 'Insufficient stock for % (available: %, requested: %)', v_prod_name, v_avail, v_qty using errcode = 'P0001';
        end if;

        insert into public.inventory_movements (
          product_id,
          movement_type,
          quantity,
          reason,
          reference_order_id,
          performed_by
        )
        values (
          v_prod_id,
          'sale',
          v_qty,
          'Manual order ' || v_order_number,
          v_order_id,
          p_actor_id
        );
      end if;
    end if;
  end loop;

  v_discount := round(greatest(least(coalesce(p_discount, 0), v_subtotal), 0), 2);
  v_total := round(greatest(v_subtotal + v_delivery_fee - v_discount, 0), 2);

  update public.orders
  set
    subtotal = v_subtotal,
    delivery_fee = v_delivery_fee,
    discount = v_discount,
    total = v_total,
    paid_at = v_paid_at,
    updated_at = now()
  where id = v_order_id;

  v_pay_status := case
    when p_payment_status = 'paid' then 'successful'
    when p_payment_status = 'refunded' then 'refunded'
    when p_payment_status = 'failed' then 'failed'
    else 'pending'
  end;

  insert into public.payments (
    order_id,
    customer_id,
    reference,
    provider,
    mode,
    payment_method,
    status,
    amount,
    amount_pesewas,
    order_total,
    currency,
    channel,
    paid_at,
    metadata
  )
  values (
    v_order_id,
    p_customer_id,
    'MAN-' || replace(gen_random_uuid()::text, '-', ''),
    case when p_payment_method = 'cod' then 'cod' else 'manual' end,
    'live',
    p_payment_method,
    v_pay_status,
    v_total,
    round(v_total * 100)::bigint,
    v_total,
    'GHS',
    'admin_manual',
    v_paid_at,
    jsonb_build_object('manual', true, 'actorId', p_actor_id)
  );

  return jsonb_build_object(
    'id', v_order_id,
    'orderNumber', v_order_number,
    'status', p_status,
    'paymentStatus', p_payment_status,
    'total', v_total
  );
end;
$$;

drop function if exists public.update_brielle_order_details(
  uuid, uuid, text, text, text, text, text, text, text,
  public.order_status, public.payment_method, public.payment_status,
  numeric, numeric, jsonb
);

create function public.update_brielle_order_details(
  p_actor_id uuid,
  p_order_id uuid default null,
  p_order_number text default null,
  p_contact_name text default null,
  p_contact_email text default null,
  p_contact_phone text default null,
  p_delivery_address text default null,
  p_delivery_area text default null,
  p_delivery_instructions text default null,
  p_status public.order_status default null,
  p_payment_method public.payment_method default null,
  p_payment_status public.payment_status default null,
  p_delivery_fee numeric default null,
  p_discount numeric default null,
  p_items jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_target_status public.order_status;
  v_target_payment_status public.payment_status;
  v_subtotal numeric(12, 2);
  v_delivery_fee numeric(12, 2);
  v_discount numeric(12, 2);
  v_total numeric(12, 2);
  v_paid_at timestamptz;
  v_item jsonb;
  v_prod record;
  v_prod_id uuid;
  v_prod_name text;
  v_prod_slug text;
  v_image_url text;
  v_qty integer;
  v_unit_price numeric(12, 2);
  v_line_total numeric(12, 2);
  v_avail integer;
  v_mov record;
  v_latest_payment public.payments%rowtype;
  v_pay_status text;
begin
  if not (public.is_trusted_context() or public.is_staff()) then
    raise exception 'Only staff can update orders' using errcode = '42501';
  end if;

  select *
    into v_order
  from public.orders
  where (p_order_id is not null and id = p_order_id)
     or (p_order_number is not null and order_number = p_order_number)
  for update;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  v_target_status := coalesce(p_status, v_order.status);
  v_target_payment_status := coalesce(p_payment_status, v_order.payment_status);

  if p_items is not null then
    if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
      raise exception 'Order must contain at least one item' using errcode = '22023';
    end if;

    -- Restore any previous net stock deductions tied to this order before replacing line items.
    for v_mov in
      select
        im.product_id,
        coalesce(sum(
          case
            when im.movement_type = 'sale' then im.quantity
            when im.movement_type = 'return' then -im.quantity
            else 0
          end
        ), 0)::integer as net_deducted
      from public.inventory_movements im
      where im.reference_order_id = v_order.id
        and im.product_id is not null
      group by im.product_id
    loop
      if v_mov.net_deducted > 0 then
        insert into public.inventory_movements (
          product_id, movement_type, quantity, reason, reference_order_id, performed_by
        )
        values (
          v_mov.product_id, 'return', v_mov.net_deducted,
          'Order items updated (' || v_order.order_number || ')', v_order.id, p_actor_id
        );
      end if;
    end loop;

    delete from public.order_items where order_id = v_order.id;

    v_subtotal := 0;
    for v_item in select value from jsonb_array_elements(p_items)
    loop
      v_qty := coalesce((v_item->>'quantity')::integer, 0);
      if v_qty <= 0 then
        raise exception 'Item quantity must be at least 1' using errcode = '22023';
      end if;

      v_prod_id := null;
      if coalesce(btrim(v_item->>'productId'), '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        v_prod_id := (v_item->>'productId')::uuid;
        select id, name, slug, price, image_url
          into v_prod
        from public.products
        where id = v_prod_id;

        if not found then
          raise exception 'Product % not found', v_item->>'productId' using errcode = 'P0002';
        end if;

        v_prod_name := coalesce(nullif(btrim(v_item->>'productName'), ''), v_prod.name);
        v_prod_slug := coalesce(nullif(btrim(v_item->>'productSlug'), ''), v_prod.slug);
        v_image_url := coalesce(nullif(btrim(v_item->>'imageUrl'), ''), v_prod.image_url);
        v_unit_price := coalesce(nullif(v_item->>'unitPrice', '')::numeric, v_prod.price);
      else
        v_prod_name := btrim(coalesce(v_item->>'productName', ''));
        v_prod_slug := nullif(btrim(coalesce(v_item->>'productSlug', '')), '');
        v_image_url := nullif(btrim(coalesce(v_item->>'imageUrl', '')), '');
        v_unit_price := nullif(v_item->>'unitPrice', '')::numeric;
        if v_prod_name = '' or v_unit_price is null or v_unit_price < 0 then
          raise exception 'Order items require a product name and valid unit price' using errcode = '22023';
        end if;
      end if;

      v_unit_price := round(greatest(v_unit_price, 0), 2);
      v_line_total := round(v_unit_price * v_qty, 2);
      v_subtotal := v_subtotal + v_line_total;

      insert into public.order_items (
        order_id, product_id, product_name, product_slug, image_url, quantity, unit_price, line_total
      )
      values (
        v_order.id, v_prod_id, v_prod_name, v_prod_slug, v_image_url, v_qty, v_unit_price, v_line_total
      );

      if v_target_status <> 'cancelled' and v_prod_id is not null then
        select available_quantity into v_avail
        from public.inventory where product_id = v_prod_id for update;

        if found then
          if v_avail < v_qty then
            raise exception 'Insufficient stock for % (available: %, requested: %)', v_prod_name, v_avail, v_qty using errcode = 'P0001';
          end if;

          insert into public.inventory_movements (
            product_id, movement_type, quantity, reason, reference_order_id, performed_by
          )
          values (
            v_prod_id, 'sale', v_qty,
            'Order updated (' || v_order.order_number || ')', v_order.id, p_actor_id
          );
        end if;
      end if;
    end loop;
  else
    select coalesce(sum(line_total), v_order.subtotal)
      into v_subtotal
    from public.order_items
    where order_id = v_order.id;

    if v_target_status = 'cancelled' and v_order.status <> 'cancelled' then
      for v_mov in
        select
          im.product_id,
          coalesce(sum(
            case
              when im.movement_type = 'sale' then im.quantity
              when im.movement_type = 'return' then -im.quantity
              else 0
            end
          ), 0)::integer as net_deducted
        from public.inventory_movements im
        where im.reference_order_id = v_order.id
          and im.product_id is not null
        group by im.product_id
      loop
        if v_mov.net_deducted > 0 then
          insert into public.inventory_movements (
            product_id, movement_type, quantity, reason, reference_order_id, performed_by
          )
          values (
            v_mov.product_id, 'return', v_mov.net_deducted,
            'Order cancelled (' || v_order.order_number || ')', v_order.id, p_actor_id
          );
        end if;
      end loop;
    elsif v_order.status = 'cancelled' and v_target_status <> 'cancelled' then
      for v_mov in
        select oi.product_id, oi.product_name, sum(oi.quantity)::integer as qty
        from public.order_items oi
        where oi.order_id = v_order.id and oi.product_id is not null
        group by oi.product_id, oi.product_name
      loop
        select available_quantity into v_avail
        from public.inventory where product_id = v_mov.product_id for update;

        if found then
          if v_avail < v_mov.qty then
            raise exception 'Insufficient stock for % to reactivate order', v_mov.product_name using errcode = 'P0001';
          end if;

          insert into public.inventory_movements (
            product_id, movement_type, quantity, reason, reference_order_id, performed_by
          )
          values (
            v_mov.product_id, 'sale', v_mov.qty,
            'Order reactivated (' || v_order.order_number || ')', v_order.id, p_actor_id
          );
        end if;
      end loop;
    end if;
  end if;

  v_delivery_fee := coalesce(round(greatest(p_delivery_fee, 0), 2), v_order.delivery_fee);
  v_discount := round(greatest(least(coalesce(p_discount, v_order.discount), v_subtotal), 0), 2);
  v_total := round(greatest(v_subtotal + v_delivery_fee - v_discount, 0), 2);

  v_paid_at := case
    when v_target_payment_status = 'paid' then coalesce(v_order.paid_at, v_order.placed_at, now())
    when v_target_payment_status in ('pending', 'failed') then null
    else v_order.paid_at
  end;

  update public.orders
  set
    contact_name = coalesce(nullif(btrim(p_contact_name), ''), contact_name),
    contact_email = case
      when p_contact_email is not null then nullif(lower(btrim(p_contact_email)), '')
      else contact_email
    end,
    contact_phone = coalesce(nullif(btrim(p_contact_phone), ''), contact_phone),
    delivery_address = coalesce(nullif(btrim(p_delivery_address), ''), delivery_address),
    delivery_area = coalesce(btrim(p_delivery_area), delivery_area),
    delivery_instructions = coalesce(btrim(p_delivery_instructions), delivery_instructions),
    status = v_target_status,
    payment_status = v_target_payment_status,
    subtotal = v_subtotal,
    delivery_fee = v_delivery_fee,
    discount = v_discount,
    total = v_total,
    paid_at = v_paid_at,
    updated_at = now()
  where id = v_order.id;

  v_pay_status := case
    when v_target_payment_status = 'paid' then 'successful'
    when v_target_payment_status = 'refunded' then 'refunded'
    when v_target_payment_status = 'failed' then 'failed'
    else 'pending'
  end;

  select *
    into v_latest_payment
  from public.payments
  where order_id = v_order.id
  order by created_at desc
  limit 1
  for update;

  if found then
    if coalesce(v_latest_payment.provider, '') in ('manual', 'cod', 'legacy') then
      update public.payments
      set
        payment_method = coalesce(p_payment_method, payment_method),
        status = case
          when p_payment_status is not null then v_pay_status
          else status
        end,
        amount = v_total,
        amount_pesewas = round(v_total * 100)::bigint,
        order_total = v_total,
        paid_at = case
          when p_payment_status is not null then v_paid_at
          else paid_at
        end,
        updated_at = now()
      where id = v_latest_payment.id;
    end if;
  elsif p_payment_method is not null or p_payment_status is not null then
    insert into public.payments (
      order_id, customer_id, reference, provider, mode, payment_method,
      status, amount, amount_pesewas, order_total, currency, channel, paid_at, metadata
    )
    values (
      v_order.id,
      v_order.customer_id,
      'MAN-' || replace(gen_random_uuid()::text, '-', ''),
      case when coalesce(p_payment_method, 'cod') = 'cod' then 'cod' else 'manual' end,
      'live',
      coalesce(p_payment_method, 'cod'),
      v_pay_status,
      v_total,
      round(v_total * 100)::bigint,
      v_total,
      'GHS',
      'admin_manual',
      v_paid_at,
      jsonb_build_object('manual', true, 'actorId', p_actor_id)
    );
  end if;

  return jsonb_build_object(
    'id', v_order.id,
    'orderNumber', v_order.order_number,
    'status', v_target_status,
    'paymentStatus', v_target_payment_status,
    'total', v_total
  );
end;
$$;

drop function if exists public.delete_brielle_orders(uuid, text[]);
create function public.delete_brielle_orders(
  p_actor_id uuid,
  p_identifiers text[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order record;
  v_mov record;
  v_ids uuid[] := array[]::uuid[];
  v_numbers text[] := array[]::text[];
  v_deleted integer := 0;
begin
  if not (public.is_trusted_context() or public.is_staff()) then
    raise exception 'Only staff can delete orders' using errcode = '42501';
  end if;

  for v_order in
    select id, order_number, status
    from public.orders
    where id::text = any(coalesce(p_identifiers, array[]::text[]))
       or order_number = any(coalesce(p_identifiers, array[]::text[]))
    order by placed_at asc
    for update
  loop
    v_ids := array_append(v_ids, v_order.id);
    v_numbers := array_append(v_numbers, v_order.order_number);

    if v_order.status <> 'cancelled' then
      for v_mov in
        select
          im.product_id,
          coalesce(sum(
            case
              when im.movement_type = 'sale' then im.quantity
              when im.movement_type = 'return' then -im.quantity
              else 0
            end
          ), 0)::integer as net_deducted
        from public.inventory_movements im
        where im.reference_order_id = v_order.id
          and im.product_id is not null
        group by im.product_id
      loop
        if v_mov.net_deducted > 0 then
          insert into public.inventory_movements (
            product_id, movement_type, quantity, reason, reference_order_id, performed_by
          )
          values (
            v_mov.product_id,
            'return',
            v_mov.net_deducted,
            'Order deleted (' || v_order.order_number || ')',
            null,
            p_actor_id
          );
        end if;
      end loop;
    end if;
  end loop;

  if coalesce(array_length(v_ids, 1), 0) > 0 then
    delete from public.orders
    where id = any(v_ids);
    get diagnostics v_deleted = row_count;
  end if;

  return jsonb_build_object(
    'deletedCount', v_deleted,
    'deletedOrderNumbers', to_jsonb(v_numbers)
  );
end;
$$;

revoke all on function public.guard_order_items_writes() from public, anon, authenticated;
grant execute on function public.guard_order_items_writes() to service_role;

revoke all on function public.create_manual_brielle_order(
  uuid, uuid, text, text, text, text, text, text,
  public.order_status, public.payment_method, public.payment_status,
  numeric, numeric, timestamptz, boolean, jsonb
) from public, anon, authenticated;
grant execute on function public.create_manual_brielle_order(
  uuid, uuid, text, text, text, text, text, text,
  public.order_status, public.payment_method, public.payment_status,
  numeric, numeric, timestamptz, boolean, jsonb
) to service_role;

revoke all on function public.update_brielle_order_details(
  uuid, uuid, text, text, text, text, text, text, text,
  public.order_status, public.payment_method, public.payment_status,
  numeric, numeric, jsonb
) from public, anon, authenticated;
grant execute on function public.update_brielle_order_details(
  uuid, uuid, text, text, text, text, text, text, text,
  public.order_status, public.payment_method, public.payment_status,
  numeric, numeric, jsonb
) to service_role;

revoke all on function public.delete_brielle_orders(uuid, text[])
  from public, anon, authenticated;
grant execute on function public.delete_brielle_orders(uuid, text[])
  to service_role;
