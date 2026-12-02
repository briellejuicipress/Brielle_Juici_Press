import { randomUUID } from 'node:crypto';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const baseUrl = process.env.SECURITY_BASE_URL ?? 'http://127.0.0.1:3000';

if (!supabaseUrl || !anonKey || !serviceKey) {
  console.error('Supabase environment variables are required');
  process.exit(1);
}

const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
let passed = 0;
let failed = 0;

function check(name, condition) {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${name}`);
  }
}

function headers(key, token = key) {
  return {
    apikey: key,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function supabaseRequest(path, { method = 'GET', body, key = anonKey, token = key, prefer } = {}) {
  return fetch(`${supabaseUrl}${path}`, {
    method,
    headers: {
      ...headers(key, token),
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function createUser(role) {
  const email = `phase02-${role}-${randomUUID()}@example.test`;
  const password = `Ph02!${randomUUID()}`;
  const response = await supabaseRequest('/auth/v1/admin/users', {
    method: 'POST',
    key: serviceKey,
    body: { email, password, email_confirm: true, user_metadata: { full_name: `Phase02 ${role}` } },
  });
  if (!response.ok) throw new Error(`Unable to create ${role}: ${await response.text()}`);
  const user = await response.json();

  const signIn = await supabaseRequest('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: { email, password },
  });
  if (!signIn.ok) throw new Error(`Unable to sign in ${role}: ${await signIn.text()}`);
  const session = await signIn.json();
  session.expires_at = Math.floor(Date.now() / 1000) + Number(session.expires_in ?? 3600);

  if (role !== 'customer') {
    const roleResponse = await supabaseRequest('/rest/v1/user_roles', {
      method: 'POST',
      key: serviceKey,
      prefer: 'return=minimal',
      body: { user_id: user.id, role },
    });
    if (!roleResponse.ok) throw new Error(`Unable to assign ${role}: ${await roleResponse.text()}`);
  }

  return { id: user.id, email, password, session };
}

function appHeaders(session) {
  if (!session) return {};
  const encoded = `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`;
  return { Cookie: `sb-${projectRef}-auth-token=${encoded}` };
}

async function appRequest(path, { method = 'GET', session, body } = {}) {
  return fetch(`${baseUrl}${path}`, {
    method,
    redirect: 'manual',
    headers: {
      ...appHeaders(session),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function deleteUser(user) {
  if (!user?.id) return;
  await supabaseRequest(`/auth/v1/admin/users/${user.id}`, { method: 'DELETE', key: serviceKey });
}

async function deleteOrder(id) {
  if (!id) return;
  await supabaseRequest(`/rest/v1/orders?id=eq.${id}`, { method: 'DELETE', key: serviceKey, prefer: 'return=minimal' });
}

async function cleanupOrphanUsers() {
  for (let page = 1; page <= 20; page += 1) {
    const response = await supabaseRequest(`/auth/v1/admin/users?page=${page}&per_page=200`, { key: serviceKey });
    if (!response.ok) return;
    const payload = await response.json();
    const orphans = (payload.users ?? []).filter((user) => (user.email ?? '').startsWith('phase02-'));
    for (const orphan of orphans) await deleteUser(orphan);
    if ((payload.users ?? []).length < 200) return;
  }
}

const users = [];
let orderId = null;

await cleanupOrphanUsers();

try {
  const [customer, staff, manager, admin, otherCustomer] = await Promise.all([
    createUser('customer'),
    createUser('staff'),
    createUser('manager'),
    createUser('admin'),
    createUser('customer'),
  ]);
  users.push(customer, staff, manager, admin, otherCustomer);

  const customerDashboard = await appRequest('/admin/dashboard', { session: customer.session });
  check('customer cannot access /admin/dashboard', customerDashboard.status === 307 && (customerDashboard.headers.get('location') ?? '').includes('error=forbidden'));

  const staffSettings = await appRequest('/admin/settings', { session: staff.session });
  check('staff cannot access /admin/settings', staffSettings.status === 307 && (staffSettings.headers.get('location') ?? '').includes('error=forbidden'));

  const managerSettings = await appRequest('/admin/settings', { session: manager.session });
  check('manager cannot access /admin/settings', managerSettings.status === 307 && (managerSettings.headers.get('location') ?? '').includes('error=forbidden'));

  const staffOrders = await appRequest('/admin/orders', { session: staff.session });
  check('staff can access own operational route /admin/orders', staffOrders.status === 200);

  const managerAnalytics = await appRequest('/admin/analytics', { session: manager.session });
  check('manager can access /admin/analytics', managerAnalytics.status === 200);

  const adminSettings = await appRequest('/admin/settings', { session: admin.session });
  check('admin can access /admin/settings', adminSettings.status === 200);

  const customerOrderUpdate = await appRequest('/api/orders', {
    method: 'PATCH',
    session: customer.session,
    body: { orderId: 'does-not-exist', status: 'Delivered' },
  });
  check('customer cannot update order status', customerOrderUpdate.status === 403);

  const staffOrderUpdate = await appRequest('/api/orders', {
    method: 'PATCH',
    session: staff.session,
    body: { orderId: 'does-not-exist', status: 'Delivered' },
  });
  check('staff order update permission passes authorization', staffOrderUpdate.status !== 401 && staffOrderUpdate.status !== 403);

  const managerUserList = await appRequest('/api/admin/users', { session: manager.session });
  check('manager cannot access user management API', managerUserList.status === 403);

  const adminUserList = await appRequest('/api/admin/users', { session: admin.session });
  check('admin can access user management API', adminUserList.status !== 401 && adminUserList.status !== 403);

  const selfElevation = await supabaseRequest('/rest/v1/rpc/assign_user_role', {
    method: 'POST',
    token: customer.session.access_token,
    body: { target_user: customer.id, new_role: 'admin' },
  });
  check('customer cannot grant themselves admin', !selfElevation.ok);

  const orderResponse = await supabaseRequest('/rest/v1/orders', {
    method: 'POST',
    token: customer.session.access_token,
    prefer: 'return=representation',
    body: {
      customer_id: customer.id,
      contact_name: 'Phase02 Customer',
      contact_phone: '+233000000000',
      total: 10,
    },
  });
  if (orderResponse.ok) {
    const created = await orderResponse.json();
    orderId = created[0]?.id ?? null;
  }

  if (orderId) {
    const otherCustomerOrder = await appRequest(`/api/orders?id=${orderId}`, { session: otherCustomer.session });
    check('customer cannot access another customer order', otherCustomerOrder.status === 403);

    const ownerOrder = await appRequest(`/api/orders?id=${orderId}`, { session: customer.session });
    check('customer can access their own DB order', ownerOrder.status !== 401 && ownerOrder.status !== 403);
  } else {
    check('customer order ownership fixture created', false);
  }

  const expiredSession = {
    ...customer.session,
    access_token: 'expired.invalid.token',
    refresh_token: '',
    expires_at: Math.floor(Date.now() / 1000) - 10,
  };
  const expiredResponse = await appRequest('/api/orders', { session: expiredSession });
  check('expired session is rejected', expiredResponse.status === 401 || expiredResponse.status === 503);
} finally {
  await deleteOrder(orderId);
  for (const user of users) await deleteUser(user);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed === 0 ? 0 : 1;
