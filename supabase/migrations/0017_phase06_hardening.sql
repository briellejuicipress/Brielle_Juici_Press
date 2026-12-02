do $$
begin
  if not exists (
    select 1
    from public.inventory_movements
    where reference_order_id is not null
      and movement_type = 'return'
    group by reference_order_id, product_id
    having count(*) > 1
  ) then
    create unique index if not exists inventory_movements_one_return_per_order_product
      on public.inventory_movements (reference_order_id, product_id)
      where movement_type = 'return' and reference_order_id is not null;
  end if;
end $$;

create or replace function public.update_brielle_order_status(
  p_order_number text,
  p_new_status public.order_status
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.order_status;
  v_allowed boolean := false;
  v_order_id uuid;
begin
  if not (public.is_trusted_context() or public.is_staff()) then
    raise exception 'Only staff can update order status' using errcode = '42501';
  end if;

  select id, status
    into v_order_id, v_current
  from public.orders
  where order_number = p_order_number
  for update;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  v_allowed :=
    (v_current = 'pending' and p_new_status in ('processing', 'cancelled'))
    or (v_current = 'processing' and p_new_status in ('shipped', 'delivered', 'cancelled'))
    or (v_current = 'shipped' and p_new_status = 'delivered');

  if not v_allowed then
    raise exception 'Invalid order status transition' using errcode = '22023';
  end if;

  update public.orders
    set status = p_new_status
  where id = v_order_id;

  if p_new_status = 'cancelled' and v_current is distinct from 'cancelled' then
    insert into public.inventory_movements (
      product_id,
      movement_type,
      quantity,
      reason,
      reference_order_id,
      performed_by
    )
    select
      sale.product_id,
      'return',
      sum(sale.quantity)::integer,
      'Stock return for cancelled order ' || p_order_number,
      v_order_id,
      auth.uid()
    from public.inventory_movements sale
    where sale.reference_order_id = v_order_id
      and sale.movement_type = 'sale'
      and sale.quantity > 0
      and not exists (
        select 1
        from public.inventory_movements returned
        where returned.reference_order_id = v_order_id
          and returned.product_id = sale.product_id
          and returned.movement_type = 'return'
      )
    group by sale.product_id
    having sum(sale.quantity) > 0;
  end if;

  return jsonb_build_object(
    'id', v_order_id,
    'orderNumber', p_order_number,
    'status', p_new_status
  );
end;
$$;

revoke all on function public.update_brielle_order_status(text, public.order_status) from public, anon, authenticated;
grant execute on function public.update_brielle_order_status(text, public.order_status) to service_role;

drop policy if exists order_items_insert on public.order_items;
drop policy if exists order_items_update_staff on public.order_items;
drop policy if exists order_items_delete_staff on public.order_items;

create or replace function public.guard_order_items_writes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    raise exception 'Order items can only be written by trusted server-side flows' using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

drop trigger if exists order_items_guard_writes on public.order_items;
create trigger order_items_guard_writes
  before insert or update or delete on public.order_items
  for each row execute function public.guard_order_items_writes();

revoke insert, update, delete on table public.order_items from anon, authenticated;

create or replace function public.guard_admin_audit_log_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    raise exception 'Audit log entries are append-only' using errcode = '42501';
  end if;

  if auth.uid() is not null and new.actor_id is distinct from auth.uid() then
    raise exception 'Audit actor must match the authenticated user' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists admin_audit_log_guard_write on public.admin_audit_log;
create trigger admin_audit_log_guard_write
  before insert or update or delete on public.admin_audit_log
  for each row execute function public.guard_admin_audit_log_write();

revoke insert, update, delete on table public.admin_audit_log from anon, authenticated;

revoke all on function public.order_is_unclaimed(uuid) from public, anon, authenticated;
revoke all on function public.current_user_roles() from public, anon, authenticated;
revoke all on function public.has_role(public.user_role[]) from public, anon, authenticated;
revoke all on function public.is_super_admin() from public, anon, authenticated;
revoke all on function public.is_trusted_context() from public, anon, authenticated;
revoke all on function public.is_staff() from public, anon;
revoke all on function public.is_manager() from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.can_access_order(uuid) from public, anon;

grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_manager() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.can_access_order(uuid) to authenticated;

do $$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    insert into supabase_migrations.schema_migrations (version, name, statements)
    values ('0017', 'phase06_hardening', array[]::text[])
    on conflict (version) do nothing;
  end if;
end $$;
