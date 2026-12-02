import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.');
  console.error('Run: node --env-file=.env.local scripts/verify-supabase.mjs');
  process.exit(1);
}

const anon = createClient(url, anonKey, { auth: { persistSession: false } });
const checks = [];

function record(name, passed, detail) {
  checks.push({ name, passed, detail });
  const status = passed ? 'PASS' : 'FAIL';
  console.log(`${status} ${name}${detail ? ` - ${detail}` : ''}`);
}

const { data: products, error: productError } = await anon
  .from('products')
  .select('id, name')
  .eq('is_active', true);

record(
  'Public catalogue is readable',
  !productError && (products?.length ?? 0) >= 8,
  productError?.message ?? `${products?.length ?? 0} active products`
);

const { data: categories, error: categoryError } = await anon.from('categories').select('id');
record(
  'Public categories are readable',
  !categoryError && (categories?.length ?? 0) >= 4,
  categoryError?.message ?? `${categories?.length ?? 0} categories`
);

const { data: coupons, error: couponError } = await anon.from('coupons').select('code');
record(
  'Active coupons are readable',
  !couponError && (coupons ?? []).some((coupon) => coupon.code === 'RESET20'),
  couponError?.message ?? `${coupons?.length ?? 0} coupons`
);

const { data: anonOrders, error: anonOrderError } = await anon.from('orders').select('id').limit(1);
const ordersHidden = Boolean(anonOrderError) || (anonOrders?.length ?? 0) === 0;
record('Orders are not exposed to anonymous users', ordersHidden, anonOrderError?.message ?? 'no rows');

const { data: anonInventory, error: inventoryError } = await anon.from('inventory').select('product_id').limit(1);
const inventoryHidden = Boolean(inventoryError) || (anonInventory?.length ?? 0) === 0;
record('Inventory is not exposed to anonymous users', inventoryHidden, inventoryError?.message ?? 'no rows');

const { data: isStaff, error: staffError } = await anon.rpc('is_staff');
record('Anonymous users are not staff', !staffError && isStaff === false, staffError?.message ?? String(isStaff));

const { data: settingsWrite, error: settingsWriteError } = await anon
  .from('store_settings')
  .update({ business_name: 'unauthorized' })
  .eq('id', true)
  .select('business_name');
const settingsBlocked = Boolean(settingsWriteError) || (settingsWrite?.length ?? 0) === 0;
record(
  'Anonymous users cannot modify store settings',
  settingsBlocked,
  settingsWriteError?.message ?? `${settingsWrite?.length ?? 0} rows updated`
);

const { error: roleWriteError } = await anon
  .from('user_roles')
  .insert({ user_id: '00000000-0000-4000-8000-000000000000', role: 'admin' });
record('Anonymous users cannot grant roles', Boolean(roleWriteError), roleWriteError?.message ?? 'write succeeded');

if (serviceKey) {
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const { count: orderCount, error: orderCountError } = await admin
    .from('orders')
    .select('id', { count: 'exact', head: true });
  record(
    'Legacy orders are present',
    !orderCountError && (orderCount ?? 0) >= 12,
    orderCountError?.message ?? `${orderCount ?? 0} orders`
  );

  const { count: itemCount, error: itemCountError } = await admin
    .from('order_items')
    .select('id', { count: 'exact', head: true });
  record(
    'Legacy order items are present',
    !itemCountError && (itemCount ?? 0) >= 27,
    itemCountError?.message ?? `${itemCount ?? 0} items`
  );

  const { count: couponCount, error: couponCountError } = await admin
    .from('coupons')
    .select('id', { count: 'exact', head: true });
  record(
    'Seed coupons are present',
    !couponCountError && (couponCount ?? 0) >= 4,
    couponCountError?.message ?? `${couponCount ?? 0} coupons`
  );

  const { count: profileCount, error: profileCountError } = await admin
    .from('profiles')
    .select('id', { count: 'exact', head: true });
  record('Service role can read profiles', !profileCountError, profileCountError?.message ?? `${profileCount ?? 0} profiles`);
} else {
  console.log('SKIP service-role checks - SUPABASE_SERVICE_ROLE_KEY is not set.');
}

const failures = checks.filter((check) => !check.passed);
console.log(`\n${checks.length - failures.length}/${checks.length} checks passed.`);
if (failures.length > 0) process.exit(1);
