import { existsSync, readFileSync } from 'node:fs';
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

const commerceFiles = [
  'src/lib/commerce/types.ts',
  'src/lib/commerce/catalog.ts',
  'src/lib/commerce/campaigns.ts',
  'src/lib/commerce/pricing.ts',
  'src/lib/commerce/orders.ts',
  'src/lib/commerce/config.ts',
  'src/lib/commerce/schemas.ts',
  'src/lib/commerce/api-error.ts',
  'src/app/api/products/route.ts',
  'src/app/api/products/[id]/route.ts',
  'src/app/api/products/images/route.ts',
  'src/app/api/campaigns/route.ts',
  'src/app/api/campaigns/[id]/route.ts',
  'src/app/api/pricing/quote/route.ts',
  'src/app/api/orders/route.ts',
  'src/app/api/config/route.ts',
  'supabase/migrations/0010_phase03_commerce.sql',
  'scripts/migrate-phase03-orders.mjs',
];
for (const file of commerceFiles) check(`exists: ${file}`, existsSync(join(root, file)));

const migration = read('supabase/migrations/0010_phase03_commerce.sql');
for (const fragment of [
  'public.order_idempotency_keys',
  'public.coupon_redemptions',
  'public.create_brielle_order',
  'public.update_brielle_order_status',
  'for update of i',
  'prevent_product_delete_with_history',
  "delivery_fee = 10",
  'free_delivery_threshold = 150',
  "'product-images'",
  'revoke all on function public.create_brielle_order',
  'revoke all on function public.update_brielle_order_status',
]) check(`migration contains: ${fragment}`, migration.includes(fragment));

const seed = read('supabase/migrations/0005_seed_data.sql');
for (const product of [
  'Watermelon Bliss',
  'Pineapple Glow',
  'Green Detox',
  'Tropical Sunset',
  'Strawberry Boost',
  'Citrus Cleanse',
  'Beet Balance',
  'Herbal Refresh',
]) check(`seed product preserved: ${product}`, seed.includes(`'${product}'`));

for (const coupon of ['RESET20', 'DETOXFREE', 'ACCRAOFFICE', 'GHANA68']) {
  check(`seed coupon preserved: ${coupon}`, seed.includes(`'${coupon}'`));
}

const legacyOrders = JSON.parse(read('.data/brielle_all_orders.json'));
check('legacy order source has 12 orders', legacyOrders.length === 12);
check('legacy order source has order ids', legacyOrders.every((order) => typeof order.id === 'string' && order.id.length > 0));
check('legacy order source has order items', legacyOrders.every((order) => Array.isArray(order.itemDetails) && order.itemDetails.length > 0));

const pricing = read('src/lib/commerce/pricing.ts');
check('pricing uses database products', pricing.includes(".from('products')"));
check('pricing uses database settings', pricing.includes(".from('store_settings')"));
check('pricing validates coupons server-side', pricing.includes('validateCoupon('));
check('pricing caps discounts server-side', pricing.includes('Math.min(discount, rawSubtotal)'));
check('pricing applies configured delivery threshold', pricing.includes('configuredThreshold'));

const ordersDal = read('src/lib/commerce/orders.ts');
check('orders DAL uses transactional RPC', ordersDal.includes("supabase.rpc('create_brielle_order'"));
check('orders DAL uses guarded status RPC', ordersDal.includes("supabase.rpc('update_brielle_order_status'"));
check('orders DAL scopes customer reads', ordersDal.includes("query.eq('customer_id', options.customerId)"));

const ordersApi = read('src/app/api/orders/route.ts');
check('order API parses idempotency key', ordersApi.includes('request.headers.get(\'idempotency-key\')'));
check('order API hashes canonical request', ordersApi.includes("createHash('sha256')"));
check('order API prices server-side', ordersApi.includes('await calculatePricing('));
check('order API uses database order creation', ordersApi.includes('await createOrder('));
check('order API supports customer history', ordersApi.includes("parsed.data.mine === 'true'"));

const productsApi = read('src/app/api/products/route.ts');
check('product API uses catalog DAL', productsApi.includes('listProducts(') && productsApi.includes('createProduct('));

const campaignsApi = read('src/app/api/campaigns/route.ts');
check('campaign API uses campaign DAL', campaignsApi.includes('listCampaigns(') && campaignsApi.includes('createCampaign('));

const apiError = read('src/lib/commerce/api-error.ts');
check('commerce errors are normalized', apiError.includes('Service temporarily unavailable') && apiError.includes('COMMERCE_ERROR'));

const dbBackedUi = [
  'src/app/page.tsx',
  'src/app/menu/page.tsx',
  'src/app/catalog/[slug]/page.tsx',
  'src/app/admin/products/view.tsx',
  'src/app/admin/marketing/view.tsx',
  'src/app/admin/inventory/view.tsx',
];
for (const file of dbBackedUi) {
  const source = read(file);
  check(`${file} no longer imports static catalogue`, !source.includes("from '@/lib/data'"));
  check(`${file} reads database-backed API`, /fetch\(['"`]\/api\//.test(source));
}

const checkout = read('src/app/checkout/page.tsx');
check('checkout requests server pricing quote', checkout.includes("fetch('/api/pricing/quote'"));
check('checkout creates database orders', checkout.includes("fetch('/api/orders'"));
check('checkout does not calculate pricing locally', !checkout.includes('calculateOrderPricing'));

const customerOrders = read('src/app/orders/page.tsx');
check('customer order history reads API', customerOrders.includes("fetch('/api/orders?mine=true'"));

const adminOrders = read('src/app/admin/orders/view.tsx');
check('admin order view reads API', adminOrders.includes("fetch('/api/orders"));

const readme = read('supabase/README.md');
check('README documents Phase 03 migration', readme.includes('0010_phase03_commerce.sql'));
check('README documents order migration script', readme.includes('commerce:migrate-orders'));
check('README documents commerce verification script', readme.includes('commerce:verify'));

const baseUrl = process.env.PHASE03_BASE_URL ?? process.env.SECURITY_BASE_URL ?? 'http://127.0.0.1:3000';
async function request(path, init = {}) {
  return fetch(`${baseUrl}${path}`, { redirect: 'manual', ...init });
}

let runtimeAvailable = true;
try {
  await request('/api/products');
} catch {
  runtimeAvailable = false;
  console.log('SKIP  runtime commerce HTTP checks (start the server with npm run start first)');
}

if (runtimeAvailable) {
  const productsResponse = await request('/api/products');
  const productsBody = productsResponse.status === 200 ? await productsResponse.json() : { products: [] };
  check('public product catalogue returns 200', productsResponse.status === 200);
  check('public product catalogue returns 8 products', productsBody.products?.length === 8);

  const campaignsResponse = await request('/api/campaigns');
  const campaignsBody = campaignsResponse.status === 200 ? await campaignsResponse.json() : { campaigns: [] };
  check('public campaign catalogue returns 200', campaignsResponse.status === 200);
  check('public campaign catalogue returns 4 campaigns', campaignsBody.campaigns?.length === 4);

  const configResponse = await request('/api/config');
  const configPayload = configResponse.status === 200 ? await configResponse.json() : {};
  const configBody = configPayload.config ?? {};
  check('public commerce config returns 200', configResponse.status === 200);
  check('commerce config uses GHS', configBody.currency === 'GHS');
  if (configBody.schemaReady === false) {
    console.log('SKIP  delivery policy values require the 0010 migration on this database');
  } else {
    check('commerce config delivery fee is 10', Number(configBody.deliveryFee) === 10);
    check('commerce config free-delivery threshold is 150', Number(configBody.freeDeliveryThreshold) === 150);
  }

  const firstProduct = productsBody.products?.[0];
  if (firstProduct) {
    const quoteResponse = await request('/api/pricing/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ productId: firstProduct.id, quantity: 1 }] }),
    });
    const quoteBody = quoteResponse.status === 200 ? await quoteResponse.json() : {};
    check('server pricing quote returns 200', quoteResponse.status === 200);
    check('server pricing quote includes GHS total', Number.isFinite(Number(quoteBody.total)));

    const forgedQuoteResponse = await request('/api/pricing/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ productId: firstProduct.id, quantity: 1, price: 1 }] }),
    });
    const forgedQuoteBody = forgedQuoteResponse.status === 200 ? await forgedQuoteResponse.json() : {};
    check('client-supplied item price cannot alter total', Number(forgedQuoteBody.total) === Number(quoteBody.total));
  }

  const anonymousResponses = [
    ['GET /api/products?operational=true', await request('/api/products?operational=true')],
    ['GET /api/campaigns?operational=true', await request('/api/campaigns?operational=true')],
    ['GET /api/orders?mine=true', await request('/api/orders?mine=true')],
    ['PATCH /api/orders', await request('/api/orders', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' })],
    ['POST /api/products', await request('/api/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })],
    ['POST /api/campaigns', await request('/api/campaigns', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })],
  ];
  for (const [name, response] of anonymousResponses) {
    check(`${name} rejected when anonymous`, [401, 403, 503].includes(response.status));
  }

  const forgedHeader = await request('/api/orders?mine=true', { headers: { 'x-user-role': 'super_admin', 'x-user-id': 'forged' } });
  check('forged client authorization headers rejected', [401, 503].includes(forgedHeader.status));
}

console.log(`${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
