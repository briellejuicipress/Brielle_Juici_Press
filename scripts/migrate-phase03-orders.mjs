import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  console.error('Run: node --env-file=.env.local scripts/migrate-phase03-orders.mjs');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const sourcePath = resolve(process.cwd(), '.data/brielle_all_orders.json');
const archivePath = resolve(process.cwd(), '.data/brielle_all_orders.phase03-imported.json');
const reportPath = resolve(process.cwd(), '.data/phase03-order-migration-report.json');

function fail(message, error) {
  console.error(message, error?.message ?? '');
  process.exit(1);
}

function mapStatus(value) {
  const status = String(value ?? '').toLowerCase();
  if (['pending', 'processing', 'shipped', 'delivered', 'cancelled'].includes(status)) return status;
  return 'pending';
}

function mapPaymentStatus(status) {
  if (status === 'delivered' || status === 'shipped') return 'paid';
  if (status === 'cancelled') return 'refunded';
  return 'pending';
}

function mapPaymentMethod(record) {
  const provider = String(record.paymentProvider ?? '').toLowerCase();
  if (provider === 'mtn_momo' || provider === 'mtn' || /mobile money/i.test(record.payment ?? '')) return 'mtn_momo';
  if (provider === 'telecel' || provider === 'vodafone') return 'telecel_cash';
  if (provider === 'at_money' || provider === 'airteltigo') return 'at_money';
  if (provider === 'card' || /card/i.test(record.payment ?? '')) return 'card';
  if (provider === 'cod' || /cash on delivery/i.test(record.payment ?? '')) return 'cod';
  if (provider === 'bank_transfer') return 'bank_transfer';
  return null;
}

const orders = JSON.parse(await readFile(sourcePath, 'utf8'));
if (!Array.isArray(orders)) fail('Legacy order source must be an array.');

await writeFile(archivePath, `${JSON.stringify(orders, null, 2)}\n`);

const { data: products, error: productError } = await supabase.from('products').select('id, name, slug');
if (productError) fail('Unable to read products:', productError);

const productByName = new Map((products ?? []).map((product) => [product.name, product]));
const unmatchedProducts = new Set();
let itemCount = 0;
let paymentCount = 0;

for (const record of orders) {
  const status = mapStatus(record.status);
  const total = Number(record.total) || 0;
  const paymentStatus = mapPaymentStatus(status);

  const orderRow = {
    order_number: record.id,
    contact_name: record.customer,
    contact_email: record.email ?? null,
    contact_phone: record.phone,
    subtotal: total,
    delivery_fee: 0,
    discount: 0,
    total,
    currency: 'GHS',
    status,
    payment_status: paymentStatus,
    delivery_address: record.address ?? null,
    delivery_area: record.area ?? null,
    delivery_instructions: record.notes || null,
    placed_at: record.createdAt ?? new Date().toISOString(),
    legacy_source: 'local_store',
    legacy_id: record.id,
  };

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .upsert(orderRow, { onConflict: 'legacy_source,legacy_id' })
    .select('id')
    .single();

  if (orderError) fail(`Failed to migrate ${record.id}:`, orderError);

  const { error: itemDeleteError } = await supabase.from('order_items').delete().eq('order_id', order.id);
  if (itemDeleteError) fail(`Failed to reset items for ${record.id}:`, itemDeleteError);

  const itemRows = (record.itemDetails ?? []).map((item) => {
    const product = productByName.get(item.name);
    if (!product) unmatchedProducts.add(item.name);
    const quantity = Number(item.qty) || 1;
    const unitPrice = Number(item.price) || 0;
    return {
      order_id: order.id,
      product_id: product?.id ?? null,
      product_name: item.name,
      product_slug: product?.slug ?? null,
      quantity,
      unit_price: unitPrice,
      line_total: Math.round(quantity * unitPrice * 100) / 100,
    };
  });

  if (itemRows.length > 0) {
    const { error: itemError } = await supabase.from('order_items').insert(itemRows);
    if (itemError) fail(`Failed to migrate items for ${record.id}:`, itemError);
    itemCount += itemRows.length;
  }

  const method = mapPaymentMethod(record);
  if (method) {
    const { error: paymentError } = await supabase.from('payments').upsert(
      {
        order_id: order.id,
        provider: 'legacy',
        provider_reference: `${record.id}-${method}`,
        amount: total,
        currency: 'GHS',
        payment_method: method,
        status: paymentStatus === 'paid' ? 'paid' : 'pending',
        paid_at: paymentStatus === 'paid' ? record.createdAt ?? null : null,
        metadata: {
          legacyOrderId: record.id,
          legacyPayment: record.payment ?? null,
          cardLast4: record.cardLast4 ?? null,
        },
      },
      { onConflict: 'provider,provider_reference' }
    );
    if (paymentError) fail(`Failed to migrate payment for ${record.id}:`, paymentError);
    paymentCount += 1;
  }
}

const { data: storedOrders, error: storedError } = await supabase
  .from('orders')
  .select('legacy_id,total,status')
  .eq('legacy_source', 'local_store');

if (storedError) fail('Unable to verify migrated orders:', storedError);

const expectedTotals = new Map(
  orders.map((record) => [record.id, { total: Number(record.total) || 0, status: mapStatus(record.status) }])
);
const mismatches = (storedOrders ?? [])
  .filter((row) => {
    const expected = expectedTotals.get(row.legacy_id);
    return !expected || Number(row.total) !== expected.total || row.status !== expected.status;
  })
  .map((row) => row.legacy_id);

if (unmatchedProducts.size > 0) fail(`Unmatched legacy products: ${[...unmatchedProducts].join(', ')}`);
if ((storedOrders ?? []).length !== orders.length) fail(`Expected ${orders.length} migrated orders, found ${(storedOrders ?? []).length}.`);
if (mismatches.length > 0) fail(`Order verification failed: ${mismatches.join(', ')}`);

const statusDistribution = {};
for (const record of orders) {
  const status = mapStatus(record.status);
  statusDistribution[status] = (statusDistribution[status] ?? 0) + 1;
}

const report = {
  generatedAt: new Date().toISOString(),
  source: '.data/brielle_all_orders.json',
  archive: '.data/brielle_all_orders.phase03-imported.json',
  sourceOrders: orders.length,
  migratedOrders: (storedOrders ?? []).length,
  migratedOrderItems: itemCount,
  migratedPayments: paymentCount,
  totalValue: orders.reduce((sum, record) => sum + (Number(record.total) || 0), 0),
  statusDistribution,
  unmatchedProducts: [],
};

await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Migrated ${report.migratedOrders} orders, ${report.migratedOrderItems} items and ${report.migratedPayments} payments.`);
console.log(`Archive: ${archivePath}`);
console.log(`Report: ${reportPath}`);
