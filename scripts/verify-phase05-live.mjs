import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { createClient } from '@supabase/supabase-js';
import { assertAnalyticsPayload } from '../src/lib/analytics/contract.ts';

const execFileAsync = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const timings = [];
const dbTimings = [];
const maxMs = Number(process.env.VERIFY_MAX_MS?.trim() ?? '1000');

function check(name, passed, detail = '') {
  const status = passed ? 'PASS' : 'FAIL';
  console.log(`${status} ${name}${detail ? ` - ${detail}` : ''}`);
  if (!passed) failures.push(name);
}

function num(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function near(actual, expected, tolerance = 0.02) {
  return Math.abs(num(actual) - num(expected)) <= tolerance;
}

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function readAccessToken() {
  const envPath = path.resolve(root, '.env.local');
  const text = readFileSync(envPath, 'utf8');
  const match = text.match(/^\s*SUPABASE_ACCESS_TOKEN\s*=\s*(.*)$/m);
  const token = match?.[1]?.trim().replace(/^['"]|['"]$/g, '');
  if (!token) throw new Error('SUPABASE_ACCESS_TOKEN is missing from .env.local.');
  return token;
}

const accessToken = readAccessToken();
const supabaseCli = path.resolve(root, 'node_modules/supabase/dist/supabase.js');

async function query(sql, name = 'query') {
  const start = performance.now();
  let stdout = '';
  try {
    ({ stdout } = await execFileAsync(
      process.execPath,
      [supabaseCli, 'db', 'query', `--remote=${process.env.SUPABASE_PROJECT_REF}`, '--yes', '--output-format', 'json', sql],
      {
        cwd: root,
        env: { ...process.env, SUPABASE_ACCESS_TOKEN: accessToken },
        maxBuffer: 50 * 1024 * 1024,
      }
    ));
  } catch (error) {
    throw new Error(`${name}: ${error.stderr || error.stdout || error.message}`);
  }
  const ms = performance.now() - start;
  timings.push({ name, ms });
  const startIndex = stdout.indexOf('[');
  const endIndex = stdout.lastIndexOf(']');
  if (startIndex < 0 || endIndex < startIndex) throw new Error(`Unexpected output from ${name}: ${stdout.slice(0, 200)}`);
  return JSON.parse(stdout.slice(startIndex, endIndex + 1));
}

async function measureRpc(name, expression) {
  const rows = await query(`explain (analyze, buffers, format json) select ${expression}`, `explain:${name}`);
  const ms = num(rows[0]?.['QUERY PLAN']?.[0]?.['Execution Time']);
  dbTimings.push({ name, ms });
  return ms;
}

const to = process.env.VERIFY_TO?.trim() ? new Date(process.env.VERIFY_TO.trim()) : new Date();
const from = process.env.VERIFY_FROM?.trim()
  ? new Date(process.env.VERIFY_FROM.trim())
  : new Date(to.getTime() - 30 * 86_400_000);
if (Number.isNaN(to.getTime()) || Number.isNaN(from.getTime()) || from >= to) {
  throw new Error('Invalid VERIFY_FROM/VERIFY_TO range.');
}
const previousFrom = new Date(from.getTime() - (to.getTime() - from.getTime()));
const range = {
  p_from: from.toISOString(),
  p_to: to.toISOString(),
  p_previous_from: previousFrom.toISOString(),
  p_previous_to: from.toISOString(),
};
const args = [range.p_from, range.p_to, range.p_previous_from, range.p_previous_to].map(sqlString).join(', ');

try {
  const objects = (await query(`
    select
      (to_regclass('public.scorecard_targets') is not null) as scorecard_targets,
      (to_regclass('public.customer_segments') is not null) as customer_segments,
      (to_regclass('public.delivery_persons') is not null) as delivery_persons,
      (to_regclass('public.deliveries') is not null) as deliveries,
      (to_regclass('public.delivery_events') is not null) as delivery_events,
      (to_regclass('public.financial_entries') is not null) as financial_entries,
      (to_regclass('public.financial_audit_log') is not null) as financial_audit_log,
      (to_regclass('public.ingredients') is not null) as ingredients,
      (to_regclass('public.ingredient_inventory') is not null) as ingredient_inventory,
      (to_regclass('public.ingredient_movements') is not null) as ingredient_movements,
      (to_regclass('public.product_ingredient_recipes') is not null) as product_ingredient_recipes,
      (to_regclass('public.phase05_payment_facts') is not null) as payment_facts,
      (to_regclass('public.phase05_revenue_orders') is not null) as revenue_orders,
      (to_regprocedure('public.analytics_overview(timestamptz, timestamptz, timestamptz, timestamptz)') is not null) as overview_fn,
      (to_regprocedure('public.analytics_revenue(timestamptz, timestamptz, timestamptz, timestamptz, text, text)') is not null) as revenue_fn,
      (to_regprocedure('public.analytics_orders(timestamptz, timestamptz)') is not null) as orders_fn,
      (to_regprocedure('public.analytics_products(timestamptz, timestamptz, integer)') is not null) as products_fn,
      (to_regprocedure('public.analytics_customers(timestamptz, timestamptz, integer, integer)') is not null) as customers_fn,
      (to_regprocedure('public.analytics_inventory(integer, integer)') is not null) as inventory_fn,
      (to_regprocedure('public.analytics_delivery(timestamptz, timestamptz)') is not null) as delivery_fn,
      (to_regprocedure('public.analytics_scorecards(timestamptz, timestamptz)') is not null) as scorecards_fn,
      (to_regprocedure('public.analytics_ledger(timestamptz, timestamptz, integer, integer)') is not null) as ledger_fn
  `, 'phase05 objects'))[0] ?? {};
  const missingObjects = Object.entries(objects).filter(([, value]) => value !== true).map(([name]) => name);
  check('Phase 05 objects exist', missingObjects.length === 0, missingObjects.length ? missingObjects.join(', ') : 'all present');

  const columns = await query(`
    select count(*)::int as count
    from information_schema.columns
    where table_schema = 'public'
      and ((table_name = 'order_items' and column_name = 'image_url')
        or (table_name = 'orders' and column_name = 'paid_at'))
  `, 'phase05 columns');
  check('Phase 05 columns exist', num(columns[0]?.count) === 2, `${columns[0]?.count ?? 0}/2 columns`);

  async function callRpc(name, expression, kind) {
    await measureRpc(name, expression);
    const rows = await query(`select ${expression} as payload`, name);
    const payload = rows[0]?.payload;
    try {
      assertAnalyticsPayload(payload, kind);
      check(`${name} payload shape`, true);
    } catch (error) {
      check(`${name} payload shape`, false, error instanceof Error ? error.message : String(error));
    }
    return payload;
  }

  const overview = await callRpc('analytics_overview', `public.analytics_overview(${args})`, 'overview');
  await callRpc('analytics_revenue', `public.analytics_revenue(${args}, 'day', 'category')`, 'revenue');
  const orders = await callRpc('analytics_orders', `public.analytics_orders(${sqlString(range.p_from)}, ${sqlString(range.p_to)})`, 'orders');
  await callRpc('analytics_products', `public.analytics_products(${sqlString(range.p_from)}, ${sqlString(range.p_to)}, 100)`, 'products');
  await callRpc('analytics_customers', `public.analytics_customers(${sqlString(range.p_from)}, ${sqlString(range.p_to)}, 20, 0)`, 'customers');
  const inventory = await callRpc('analytics_inventory', 'public.analytics_inventory(100, 0)', 'inventory');
  const delivery = await callRpc('analytics_delivery', `public.analytics_delivery(${sqlString(range.p_from)}, ${sqlString(range.p_to)})`, 'delivery');
  await callRpc('analytics_scorecards', `public.analytics_scorecards(${sqlString(range.p_from)}, ${sqlString(range.p_to)})`, 'scorecards');
  const ledger = await callRpc('analytics_ledger', `public.analytics_ledger(${sqlString(range.p_from)}, ${sqlString(range.p_to)}, 100, 0)`, 'ledger');

  const revenueRows = await query(`
    select
      coalesce(sum(gross), 0) as gross,
      coalesce(sum(net), 0) as net,
      count(*)::int as orders
    from public.phase05_revenue_orders
    where recognized_at >= ${sqlString(range.p_from)} and recognized_at <= ${sqlString(range.p_to)}
  `, 'revenue reconciliation');
  const revenueIndependent = revenueRows[0] ?? {};
  check('Overview gross sales reconciles', near(overview?.kpis?.totalSales, revenueIndependent.gross), `${overview?.kpis?.totalSales} vs ${revenueIndependent.gross}`);
  check('Overview net sales reconciles', near(overview?.kpis?.netSales, revenueIndependent.net), `${overview?.kpis?.netSales} vs ${revenueIndependent.net}`);
  check('Overview orders reconcile', near(overview?.kpis?.orders, revenueIndependent.orders), `${overview?.kpis?.orders} vs ${revenueIndependent.orders}`);

  const ordersRows = await query(
    `select count(*)::int as total from public.orders where placed_at >= ${sqlString(range.p_from)} and placed_at <= ${sqlString(range.p_to)}`,
    'orders reconciliation'
  );
  check('Orders RPC total reconciles', near(orders?.totals?.total, ordersRows[0]?.total), `${orders?.totals?.total} vs ${ordersRows[0]?.total}`);

  const inventoryRows = await query(`
    with stock as (
      select
        coalesce(inv.available_quantity, 0) as stock,
        coalesce(inv.reorder_level, 0) as reorder_level
      from public.products pr
      left join public.inventory inv on inv.product_id = pr.id
    )
    select
      count(*)::int as total_products,
      count(*) filter (where stock > reorder_level)::int as in_stock,
      count(*) filter (where stock > 0 and stock <= reorder_level)::int as low_stock,
      count(*) filter (where stock <= 0)::int as out_of_stock
    from stock
  `, 'inventory reconciliation');
  const inv = inventoryRows[0] ?? {};
  check('Inventory buckets reconcile',
    near(inventory?.kpis?.totalProducts, inv.total_products)
      && near(inventory?.kpis?.inStock, inv.in_stock)
      && near(inventory?.kpis?.lowStock, inv.low_stock)
      && near(inventory?.kpis?.outOfStock, inv.out_of_stock),
    `${inventory?.kpis?.inStock}/${inventory?.kpis?.lowStock}/${inventory?.kpis?.outOfStock} vs ${inv.in_stock}/${inv.low_stock}/${inv.out_of_stock}`
  );

  const deliveryRows = await query(`
    select
      count(*) filter (where status = 'delivered')::int as delivered,
      count(*) filter (where status in ('delivered', 'failed'))::int as terminal
    from public.deliveries
    where coalesce(delivered_at, failed_at, created_at) >= ${sqlString(range.p_from)}
      and coalesce(delivered_at, failed_at, created_at) <= ${sqlString(range.p_to)}
  `, 'delivery reconciliation');
  const deliveryIndependent = deliveryRows[0] ?? {};
  const expectedDeliveryRate = num(deliveryIndependent.terminal) > 0
    ? (num(deliveryIndependent.delivered) / num(deliveryIndependent.terminal)) * 100
    : 0;
  check('Delivery success rate reconciles', near(delivery?.kpis?.successRate, expectedDeliveryRate), `${delivery?.kpis?.successRate} vs ${expectedDeliveryRate.toFixed(2)}`);

  const ledgerRows = await query(`
    with payment_items as (
      select
        case when pf.is_refund then 'refund' else 'sale' end as entry_type,
        pf.amount
      from public.phase05_payment_facts pf
      where (pf.is_sale or pf.is_refund)
        and not exists (select 1 from public.orders o where o.id = pf.order_id and o.status::text = 'cancelled')
        and pf.occurred_at >= ${sqlString(range.p_from)}
        and pf.occurred_at <= ${sqlString(range.p_to)}
    ),
    all_items as (
      select entry_type, amount from payment_items
      union all
      select fe.entry_type, fe.amount
      from public.financial_entries fe
      where fe.occurred_at >= ${sqlString(range.p_from)}
        and fe.occurred_at <= ${sqlString(range.p_to)}
    )
    select
      coalesce(sum(amount) filter (where entry_type = 'sale'), 0) as sales,
      coalesce(sum(amount) filter (where entry_type = 'expense'), 0) as expenses,
      coalesce(sum(amount) filter (where entry_type = 'refund'), 0) as refunds,
      coalesce(sum(amount) filter (where entry_type = 'payment_fee'), 0) as fees
    from all_items
  `, 'ledger reconciliation');
  const ledgerRow = ledgerRows[0] ?? {};
  const expectedNet = num(ledgerRow.sales) - num(ledgerRow.expenses) - num(ledgerRow.refunds) - num(ledgerRow.fees);
  check('Ledger totals reconcile',
    near(ledger?.kpis?.sales, ledgerRow.sales)
      && near(ledger?.kpis?.expenses, ledgerRow.expenses)
      && near(ledger?.kpis?.refunds, ledgerRow.refunds)
      && near(ledger?.kpis?.fees, ledgerRow.fees)
      && near(ledger?.kpis?.net, expectedNet),
    `net ${ledger?.kpis?.net} vs ${expectedNet.toFixed(2)}`
  );

  const slowestDb = [...dbTimings].sort((a, b) => b.ms - a.ms)[0];
  const slowestEndToEnd = [...timings].sort((a, b) => b.ms - a.ms)[0];
  check('All analytics RPCs under database performance budget', dbTimings.length > 0 && dbTimings.every((entry) => entry.ms <= maxMs), `max ${slowestDb.ms.toFixed(2)}ms (${slowestDb.name}), budget ${maxMs}ms`);
  console.log(`End-to-end CLI max: ${slowestEndToEnd.ms.toFixed(1)}ms (${slowestEndToEnd.name}).`);

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (serviceKey) {
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await admin.rpc('analytics_overview', range);
    check('REST RPC is reachable', !error && Boolean(data), error?.message ?? `${range.p_from} to ${range.p_to}`);
  } else {
    console.log('SKIP REST RPC check - SUPABASE_SERVICE_ROLE_KEY is not set.');
  }
} catch (error) {
  check('Live verification completed', false, error instanceof Error ? error.message : String(error));
}

console.log(`\n${failures.length === 0 ? 'All live checks passed.' : `${failures.length} live check(s) failed.`}`);
if (failures.length > 0) process.exitCode = 1;
