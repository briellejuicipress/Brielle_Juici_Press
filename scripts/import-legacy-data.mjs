import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  console.error('Run: node --env-file=.env.local scripts/import-legacy-data.mjs');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const statusMap = {
  pending: 'pending',
  processing: 'processing',
  shipped: 'shipped',
  delivered: 'delivered',
  cancelled: 'cancelled',
};

function mapStatus(value) {
  return statusMap[String(value ?? '').toLowerCase()] ?? 'pending';
}

function mapPaymentStatus(status) {
  if (status === 'delivered' || status === 'shipped') return 'paid';
  if (status === 'cancelled') return 'refunded';
  return 'pending';
}

function mapPaymentMethod(record) {
  const provider = String(record.paymentProvider ?? '').toLowerCase();
  if (provider === 'mtn_momo' || provider === 'mtn') return 'mtn_momo';
  if (provider === 'telecel' || provider === 'vodafone') return 'telecel_cash';
  if (provider === 'at_money' || provider === 'airteltigo') return 'at_money';
  if (provider === 'card' || /card/i.test(record.payment ?? '')) return 'card';
  if (provider === 'bank_transfer') return 'bank_transfer';
  if (/mobile/i.test(record.payment ?? '')) return 'mtn_momo';
  return null;
}

const file = resolve(process.cwd(), '.data/brielle_all_orders.json');
const legacyOrders = JSON.parse(await readFile(file, 'utf8'));

const { data: products, error: productError } = await supabase.from('products').select('id, name, slug');
if (productError) {
  console.error('Unable to read products:', productError.message);
  process.exit(1);
}

const productByName = new Map((products ?? []).map((product) => [product.name, product]));
let imported = 0;
let importedItems = 0;

for (const record of legacyOrders) {
  const status = mapStatus(record.status);
  const orderRow = {
    order_number: record.id,
    contact_name: record.customer,
    contact_email: record.email ?? null,
    contact_phone: record.phone,
    subtotal: Number(record.total) || 0,
    delivery_fee: 0,
    discount: 0,
    total: Number(record.total) || 0,
    currency: 'GHS',
    status,
    payment_status: mapPaymentStatus(status),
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
    .select('id, order_number')
    .single();

  if (orderError) {
    console.error(`Failed to import ${record.id}:`, orderError.message);
    process.exit(1);
  }

  await supabase.from('order_items').delete().eq('order_id', order.id);

  const itemRows = (record.itemDetails ?? []).map((item) => {
    const product = productByName.get(item.name);
    return {
      order_id: order.id,
      product_id: product?.id ?? null,
      product_name: item.name,
      product_slug: product?.slug ?? null,
      quantity: Number(item.qty) || 1,
      unit_price: Number(item.price) || 0,
      line_total: (Number(item.qty) || 1) * (Number(item.price) || 0),
    };
  });

  if (itemRows.length > 0) {
    const { error: itemError } = await supabase.from('order_items').insert(itemRows);
    if (itemError) {
      console.error(`Failed to import items for ${record.id}:`, itemError.message);
      process.exit(1);
    }
    importedItems += itemRows.length;
  }

  const method = mapPaymentMethod(record);
  if (method && Number(record.total) > 0) {
    await supabase.from('payments').upsert(
      {
        order_id: order.id,
        provider: 'legacy',
        provider_reference: `${record.id}-${method}`,
        amount: Number(record.total),
        currency: 'GHS',
        payment_method: method,
        status: mapPaymentStatus(status) === 'paid' ? 'paid' : 'pending',
        paid_at: mapPaymentStatus(status) === 'paid' ? record.createdAt ?? null : null,
        metadata: { legacyOrderId: record.id, legacyPayment: record.payment ?? null },
      },
      { onConflict: 'provider,provider_reference' }
    );
  }

  imported += 1;
}

console.log(`Imported ${imported} legacy orders and ${importedItems} order items.`);
