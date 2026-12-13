import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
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

function read(relativePath) {
  return readFileSync(join(root, relativePath), 'utf8');
}

const authFiles = [
  'src/lib/auth/auth-error.ts',
  'src/lib/auth/permissions.ts',
  'src/lib/auth/get-current-user.ts',
  'src/lib/auth/get-user-role.ts',
  'src/lib/auth/require-auth.ts',
  'src/lib/auth/require-role.ts',
  'src/lib/auth/require-permission.ts',
  'src/lib/auth/route-permissions.ts',
  'src/lib/auth/require-admin-route.ts',
];
for (const file of authFiles) check(`exists: ${file}`, existsSync(join(root, file)));

const permissions = read('src/lib/auth/permissions.ts');
for (const permission of [
  'orders.read', 'orders.update', 'products.read', 'products.create', 'products.update',
  'products.delete', 'inventory.read', 'inventory.adjust', 'customers.read',
  'payments.read', 'ledger.read', 'analytics.read', 'settings.manage',
  'users.manage', 'roles.manage', 'fulfil.read', 'fulfil.update',
  'delivery.read', 'delivery.update', 'marketing.read', 'marketing.update',
]) check(`permission defined: ${permission}`, permissions.includes(`'${permission}'`));

const routePermissions = read('src/lib/auth/route-permissions.ts');
for (const route of [
  '/admin', '/admin/dashboard', '/admin/orders', '/admin/products', '/admin/inventory',
  '/admin/fulfil', '/admin/delivery', '/admin/ledger', '/admin/payments',
  '/admin/customers', '/admin/marketing', '/admin/analytics', '/admin/settings',
]) check(`admin route mapped: ${route}`, routePermissions.includes(`'${route}'`));

const proxy = read('src/proxy.ts');
check('proxy uses centralized permission check', proxy.includes('hasPermission(session.roles, requiredPermission)'));
check('proxy rejects cross-origin mutations', proxy.includes('isMutationOriginAllowed('));
check('proxy fails closed without Supabase', proxy.includes("error: 'auth_unavailable'"));
check('proxy enforces MFA on protected admin routes', proxy.includes('!session.mfaVerified'));
check('proxy has no localStorage trust', !proxy.includes('localStorage'));

const adminLayout = read('src/app/admin/layout.tsx');
check('admin layout independently requires owner auth', adminLayout.includes('requireOwner('));

for (const route of ['dashboard', 'orders', 'products', 'inventory', 'fulfil', 'delivery', 'ledger', 'payments', 'customers', 'marketing', 'analytics', 'settings']) {
  const page = read(`src/app/admin/${route}/page.tsx`);
  check(`${route} page independently requires authorization`, page.includes('requireAdminRoute('));
}

const apiAuth = read('src/lib/api-auth.ts');
check(
  'api auth fails closed without Supabase',
  apiAuth.includes("code: 'AUTH_UNAVAILABLE'") && apiAuth.includes('status: 503')
);
check('api auth enforces owner and MFA on admin operations', apiAuth.includes('verifyAdminSession('));
check('api auth has no demo bypass', !apiAuth.includes('demo: true'));

const ordersApi = read('src/app/api/orders/route.ts');
check('orders read requires authorization', ordersApi.includes('await authorizeApi()'));
check('orders list requires orders.read for staff', ordersApi.includes("customerOnly ? undefined : { permission: 'orders.read' }"));
check('orders list scopes customer history', ordersApi.includes('customerId: customerOnly ? auth.userId : null'));
check('orders update requires orders.update', ordersApi.includes("authorizeApi({ permission: 'orders.update' })"));
check('orders create is rate limited', ordersApi.includes("rateLimit(request, 'orders:create'"));
check('orders create requires authentication', (ordersApi.match(/const auth = await authorizeApi\(\);/g) ?? []).length >= 2);

const storeApi = read('src/app/api/store/route.ts');
check('store config response strips PIN', storeApi.includes('delete merged.pin') && storeApi.includes('delete merged.pin_hash'));
check('store writes are permission checked', storeApi.includes("denyUnless('fulfil.update')"));
check('new order store writes require authentication', storeApi.includes('const auth = await authorizeApi();'));
check('store reads are rate limited', storeApi.includes("rateLimit(request, 'store:read'"));

const productsApi = read('src/app/api/products/route.ts');
const campaignsApi = read('src/app/api/campaigns/route.ts');
check('product writes require permission', productsApi.includes("authorizeApi({ permission: 'products.create' })"));
check('campaign writes require permission', campaignsApi.includes("authorizeApi({ permission: 'marketing.update' })"));

for (const file of [
  'src/app/api/account/profile/route.ts',
  'src/app/api/account/addresses/route.ts',
  'src/app/api/account/route.ts',
  'src/app/api/admin/users/route.ts',
  'src/app/api/admin/users/[id]/role/route.ts',
  'src/app/api/admin/users/[id]/status/route.ts',
  'src/lib/security/audit.ts',
  'src/lib/security/rate-limit.ts',
  'supabase/migrations/0008_phase02_security.sql',
  'supabase/migrations/0009_phase02_least_privilege.sql',
]) check(`exists: ${file}`, existsSync(join(root, file)));

const migration = read('supabase/migrations/0008_phase02_security.sql');
check('audit table migration present', migration.includes('create table if not exists public.admin_audit_log'));
check('self-role escalation trigger present', migration.includes('You cannot assign a role to yourself'));
check('order financial fields protected', migration.includes('Order financial and identity fields are protected'));

const leastPrivilege = read('supabase/migrations/0009_phase02_least_privilege.sql');
check('public function grants revoked', leastPrivilege.includes('from public, anon'));
check('audit table anon grants revoked', leastPrivilege.includes('revoke all on table public.admin_audit_log from public, anon'));

const storage = read('src/lib/storage.ts');
check('client storage never repopulates server silently', !storage.includes("void apiFetch('/api/store'"));

const adminClient = read('src/lib/supabase/admin.ts');
check('service-role client is server-only', adminClient.includes("import 'server-only'"));

const rls = read('supabase/migrations/0003_rls_policies.sql');
for (const policy of [
  'orders_select_own', 'orders_update_staff', 'payments_select_own',
  'payments_admin_update', 'user_roles_select_own', 'user_roles_admin_insert',
  'products_public_read', 'categories_public_read', 'coupons_public_read', 'reviews_public_read',
]) check(`RLS policy defined: ${policy}`, rls.includes(`create policy ${policy}`));

const clientFiles = [
  'src/lib/auth/auth-context.tsx',
  'src/app/account/page.tsx',
  'src/lib/storage.ts',
  'src/hooks/store.ts',
];
for (const file of clientFiles) {
  check(`no service-role client in ${file}`, !read(file).includes('createSupabaseAdminClient'));
}

const accountPage = read('src/app/account/page.tsx');
check('address creation wired', accountPage.includes("fetch('/api/account/addresses'"));
check('account deletion wired', accountPage.includes("fetch('/api/account'"));

const baseUrl = process.env.SECURITY_BASE_URL ?? 'http://127.0.0.1:3000';
async function request(path, init = {}) {
  return fetch(`${baseUrl}${path}`, { redirect: 'manual', ...init });
}

let runtimeAvailable = true;
try {
  await request('/api/products');
} catch {
  runtimeAvailable = false;
  console.log('SKIP  runtime HTTP checks (start the server with npm run start first)');
}

if (runtimeAvailable) {
  const publicProducts = await request('/api/products');
  check('public product catalogue remains available', publicProducts.status === 200);

  const publicCampaigns = await request('/api/campaigns');
  check('public campaign lookup remains available', publicCampaigns.status === 200);

  const config = await request('/api/store?key=bjp%3Aconfig');
  const configBody = config.status === 200 ? await config.json() : {};
  check('public store config is readable', config.status === 200);
  check('public store config has no PIN', config.status !== 200 || !JSON.stringify(configBody).includes('pin'));

  const anonymousResponses = [
    ["GET /api/orders", await request('/api/orders')],
    ["GET /api/orders?id=x", await request('/api/orders?id=x')],
    ["POST /api/orders", await request('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })],
    ["POST /api/store new order key", await request('/api/store', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'bjp:order:anon-test', value: '{}' }) })],
    ["GET /api/store order prefix", await request('/api/store?prefix=bjp%3Aorder%3A')],
    ["PATCH /api/orders", await request('/api/orders', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' })],
    ["PUT /api/store secret", await request('/api/store', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'secret', value: 'x' }) })],
    ["GET /api/admin/users", await request('/api/admin/users')],
    ["POST /api/campaigns", await request('/api/campaigns', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })],
    ["POST /api/products", await request('/api/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })],
  ];
  for (const [name, response] of anonymousResponses) {
    check(`${name} rejected when anonymous`, response.status === 401 || response.status === 403 || response.status === 503);
  }

  const forged = await request('/api/orders', { headers: { 'x-user-role': 'super_admin', 'x-user-id': 'forged' } });
  check('forged client authorization headers rejected', forged.status === 401 || forged.status === 503);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://localhost';
  const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
  const makeSessionCookie = (expiresAt) => {
    const session = {
      access_token: 'forged.access.token',
      refresh_token: 'forged-refresh-token',
      expires_at: expiresAt,
      user: {
        id: 'forged-user',
        role: 'authenticated',
        app_metadata: { role: 'super_admin', roles: ['super_admin'] },
        user_metadata: { role: 'super_admin' },
      },
    };
    return `sb-${projectRef}-auth-token=base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`;
  };

  const forgedSession = makeSessionCookie(Math.floor(Date.now() / 1000) + 3600);
  const forgedApi = await request('/api/orders', { headers: { Cookie: forgedSession } });
  check('forged session cookie rejected by API', forgedApi.status === 401 || forgedApi.status === 503);
  const forgedAdmin = await request('/admin', { headers: { Cookie: forgedSession } });
  check('forged session cookie rejected by admin route', forgedAdmin.status === 307 || forgedAdmin.status === 302);

  const expiredSession = makeSessionCookie(Math.floor(Date.now() / 1000) - 60);
  const expiredApi = await request('/api/orders', { headers: { Cookie: expiredSession } });
  check('expired session rejected by API', expiredApi.status === 401 || expiredApi.status === 503);
  const expiredAdmin = await request('/admin', { headers: { Cookie: expiredSession } });
  check('expired session rejected by admin route', expiredAdmin.status === 307 || expiredAdmin.status === 302);

  const crossOrigin = await request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
    body: '{}',
  });
  check('cross-origin mutation rejected', crossOrigin.status === 403);

  const adminPage = await request('/admin');
  check('anonymous /admin redirected', adminPage.status === 307 || adminPage.status === 302 || adminPage.status === 303);
  const location = adminPage.headers.get('location') ?? '';
  check('anonymous /admin redirect target is /account', location.startsWith('/account'));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed === 0 ? 0 : 1;
