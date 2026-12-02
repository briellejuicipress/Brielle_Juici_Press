import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.error('Missing Supabase environment variables.');
  console.error('Run: node --env-file=.env.local scripts/verify-auth.mjs');
  process.exit(1);
}

const productId = 'a0000000-0000-4000-8000-000000000001';
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const anon = createClient(url, anonKey, { auth: { persistSession: false } });
const email = `verify+${Date.now()}@brielle-test.local`;
const password = `Aa1!${randomUUID()}`;
const checks = [];

function record(name, passed, detail) {
  checks.push({ name, passed, detail });
  const status = passed ? 'PASS' : 'FAIL';
  console.log(`${status} ${name}${detail ? ` - ${detail}` : ''}`);
}

const { data: created, error: createError } = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { full_name: 'Verify User', phone: '+233200000000' }
});

if (createError || !created.user) {
  console.error(`FAIL Create test user - ${createError?.message ?? 'unknown error'}`);
  process.exit(1);
}

const userId = created.user.id;
record('Test user created', true, userId);

let orderId = null;
let staffId = null;

try {
  const { data: session, error: signInError } = await anon.auth.signInWithPassword({ email, password });
  record('User can sign in', !signInError && Boolean(session.session), signInError?.message ?? 'session issued');

  const { data: profile, error: profileError } = await anon
    .from('profiles')
    .select('id, full_name, phone, account_status')
    .eq('id', userId)
    .maybeSingle();
  record(
    'Profile is created on sign-up',
    !profileError && profile?.full_name === 'Verify User',
    profileError?.message ?? `${profile?.full_name ?? 'missing'} / ${profile?.account_status ?? 'missing'}`
  );

  const { data: roles, error: roleError } = await anon
    .from('user_roles')
    .select('role')
    .eq('user_id', userId);
  const roleNames = (roles ?? []).map((row) => row.role);
  record('New user receives customer role', !roleError && roleNames.includes('customer'), roleError?.message ?? roleNames.join(', '));

  const { data: roleWrite, error: roleWriteError } = await anon
    .from('user_roles')
    .insert({ user_id: userId, role: 'admin' });
  record(
    'User cannot grant themselves admin',
    Boolean(roleWriteError) || (roleWrite ?? []).length === 0,
    roleWriteError?.message ?? 'write succeeded'
  );

  const { data: profileUpdate, error: profileUpdateError } = await anon
    .from('profiles')
    .update({ full_name: 'Verify User Updated' })
    .eq('id', userId)
    .select('full_name');
  record(
    'User can update their own profile',
    !profileUpdateError && profileUpdate?.[0]?.full_name === 'Verify User Updated',
    profileUpdateError?.message ?? profileUpdate?.[0]?.full_name ?? 'no rows'
  );

  const { error: statusError } = await anon
    .from('profiles')
    .update({ account_status: 'suspended' })
    .eq('id', userId);
  record('User cannot change their own account status', Boolean(statusError), statusError?.message ?? 'write succeeded');

  const { data: visibleProfiles, error: profilesError } = await anon.from('profiles').select('id');
  const onlySelf = !profilesError && (visibleProfiles ?? []).every((row) => row.id === userId);
  record('Profiles are limited to the current user', onlySelf, profilesError?.message ?? `${visibleProfiles?.length ?? 0} profiles`);

  const { data: inventory, error: inventoryError } = await anon.from('inventory').select('product_id').limit(1);
  record(
    'Inventory is hidden from customers',
    Boolean(inventoryError) || (inventory?.length ?? 0) === 0,
    inventoryError?.message ?? 'no rows'
  );

  const { data: settingsWrite, error: settingsError } = await anon
    .from('store_settings')
    .update({ business_name: 'unauthorized' })
    .eq('id', true)
    .select('business_name');
  const settingsBlocked = Boolean(settingsError) || (settingsWrite?.length ?? 0) === 0;
  record(
    'Store settings are not writable by customers',
    settingsBlocked,
    settingsError?.message ?? `${settingsWrite?.length ?? 0} rows updated`
  );

  const spoofedCustomer = randomUUID();
  const { data: order, error: orderError } = await anon
    .from('orders')
    .insert({
      customer_id: spoofedCustomer,
      contact_name: 'Verify User',
      contact_phone: '+233200000000',
      subtotal: 50.5,
      total: 50.5,
      status: 'delivered',
      payment_status: 'paid'
    })
    .select('id, order_number, customer_id, status, payment_status')
    .single();

  orderId = order?.id ?? null;
  const orderGuarded =
    !orderError &&
    order?.status === 'pending' &&
    order?.payment_status === 'pending' &&
    order?.customer_id === userId &&
    /^BRL-\d{6}$/.test(order?.order_number ?? '');
  record(
    'Order insert forces owner, pending status and generated number',
    orderGuarded,
    orderError?.message ?? `${order?.order_number} ${order?.status}/${order?.payment_status}`
  );

  if (orderId) {
    const { data: item, error: itemError } = await anon
      .from('order_items')
      .insert({
        order_id: orderId,
        product_id: productId,
        product_name: 'Verify Item',
        quantity: 2,
        unit_price: 25.25
      })
      .select('id, line_total')
      .single();
    record(
      'Customer can add items to their own order',
      !itemError && Number(item?.line_total) === 50.5,
      itemError?.message ?? `line_total=${item?.line_total}`
    );
  } else {
    record('Customer can add items to their own order', false, 'order insert failed');
  }

  const { data: otherOrders, error: otherOrdersError } = await anon.from('orders').select('id');
  record(
    'Orders are limited to the current user',
    !otherOrdersError && (otherOrders ?? []).every((row) => row.id === orderId),
    otherOrdersError?.message ?? `${otherOrders?.length ?? 0} orders`
  );

  const guest = createClient(url, anonKey, { auth: { persistSession: false } });
  const { error: guestOrderError } = await guest
    .from('orders')
    .insert({ contact_name: 'Guest', contact_phone: '+233200000001', subtotal: 1, total: 1 });
  record('Anonymous guest order insert is rejected', Boolean(guestOrderError), guestOrderError?.message ?? 'write succeeded');

  const staffEmail = `admin+${Date.now()}@brielle-test.local`;
  const staffPassword = `Aa1!${randomUUID()}`;
  const { data: staffCreated, error: staffCreateError } = await admin.auth.admin.createUser({
    email: staffEmail,
    password: staffPassword,
    email_confirm: true,
    user_metadata: { full_name: 'Verify Admin' }
  });

  if (staffCreateError || !staffCreated.user) {
    record('Admin test user created', false, staffCreateError?.message ?? 'unknown error');
  } else {
    staffId = staffCreated.user.id;
    const { error: seedRoleError } = await admin.from('user_roles').insert({ user_id: staffId, role: 'admin' });
    record('Admin role seeded', !seedRoleError, seedRoleError?.message ?? 'admin');

    const staff = createClient(url, anonKey, { auth: { persistSession: false } });
    const { error: staffSignInError } = await staff.auth.signInWithPassword({ email: staffEmail, password: staffPassword });
    record('Admin can sign in', !staffSignInError, staffSignInError?.message ?? 'session issued');

    const { data: staffInventory, error: staffInventoryError } = await staff.from('inventory').select('product_id').limit(20);
    record(
      'Staff can read inventory',
      !staffInventoryError && (staffInventory?.length ?? 0) >= 8,
      staffInventoryError?.message ?? `${staffInventory?.length ?? 0} rows`
    );

    const { data: seedOrder, error: seedOrderError } = await admin
      .from('orders')
      .select('id, status')
      .eq('legacy_source', 'local_store')
      .limit(1)
      .single();

    if (seedOrderError || !seedOrder) {
      record('Staff can update order status', false, seedOrderError?.message ?? 'no seed order');
    } else {
      const { data: updatedOrder, error: updateOrderError } = await staff
        .from('orders')
        .update({ status: 'processing' })
        .eq('id', seedOrder.id)
        .select('status')
        .single();
      record(
        'Staff can update order status',
        !updateOrderError && updatedOrder?.status === 'processing',
        updateOrderError?.message ?? String(updatedOrder?.status)
      );
      await staff.from('orders').update({ status: seedOrder.status }).eq('id', seedOrder.id);
    }

    const { error: promoteError } = await staff.rpc('assign_user_role', { target_user: userId, new_role: 'manager' });
    const { data: promotedRoles } = await admin.from('user_roles').select('role').eq('user_id', userId);
    record(
      'Admin can promote a customer',
      !promoteError && (promotedRoles ?? []).some((row) => row.role === 'manager'),
      promoteError?.message ?? (promotedRoles ?? []).map((row) => row.role).join(', ')
    );

    const { error: superAdminError } = await staff.rpc('assign_user_role', {
      target_user: userId,
      new_role: 'super_admin'
    });
    record('Admin cannot grant super_admin', Boolean(superAdminError), superAdminError?.message ?? 'role granted');

    const { error: staffCleanupError } = await admin.auth.admin.deleteUser(staffId);
    staffId = null;
    record('Admin test user removed', !staffCleanupError, staffCleanupError?.message ?? 'deleted');
  }
} finally {
  if (orderId) {
    await admin.from('order_items').delete().eq('order_id', orderId);
    await admin.from('orders').delete().eq('id', orderId);
  }
  await admin.from('orders').delete().eq('customer_id', userId);
  await admin.from('orders').delete().eq('contact_phone', '+233200000001');
  if (staffId) {
    await admin.auth.admin.deleteUser(staffId);
  }
  const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
  record('Test user removed', !cleanupError, cleanupError?.message ?? 'deleted');
}

const failures = checks.filter((check) => !check.passed);
console.log(`\n${checks.length - failures.length}/${checks.length} checks passed.`);
if (failures.length > 0) process.exit(1);
