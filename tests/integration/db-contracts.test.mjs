import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import pg from 'pg';

const { Client } = pg;
const integration = process.env.RUN_DB_INTEGRATION === '1' ? describe : describe.skip;

function connectionConfig() {
  const url = process.env.SUPABASE_DB_URL?.trim();
  if (url) {
    return { connectionString: url, ssl: { rejectUnauthorized: false } };
  }

  const host = process.env.DB_HOST?.trim();
  const database = process.env.DB_NAME?.trim();
  const user = process.env.DB_USER?.trim();
  const password = process.env.DB_PASSWORD;

  if (!host || !database || !user || !password) {
    throw new Error('Set SUPABASE_DB_URL or DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD.');
  }

  return {
    host,
    port: Number(process.env.DB_PORT?.trim() || '5432'),
    database,
    user,
    password,
    ssl: process.env.DB_SSL === '1' ? { rejectUnauthorized: false } : undefined,
  };
}

integration('database contracts', () => {
  let client;

  before(async () => {
    client = new Client(connectionConfig());
    await client.connect();
  });

  after(async () => {
    if (client) await client.end();
  });

  it('has the required tables', async (t) => {
    const groups = [
      { expected: 'profiles', names: ['profiles'], required: true },
      { expected: 'orders', names: ['orders'], required: true },
      { expected: 'settings', names: ['store_settings', 'settings'], required: true },
      { expected: 'products', names: ['products'], required: true },
      { expected: 'categories', names: ['categories'], required: true },
      { expected: 'bjp_config', names: ['bjp_config'], required: false },
      { expected: 'payments', names: ['payments'], required: true },
      { expected: 'webhook_events', names: ['payment_webhook_events', 'webhook_events'], required: true },
      { expected: 'coupon_redemptions', names: ['coupon_redemptions'], required: true },
      { expected: 'stock_movements', names: ['inventory_movements', 'stock_movements'], required: true },
      { expected: 'reconciliation_flags', names: ['payment_reconciliation_flags', 'reconciliation_flags'], required: true },
    ];
    const names = [...new Set(groups.flatMap((group) => group.names))];
    const result = await client.query(
      `select table_name
       from information_schema.tables
       where table_schema = 'public' and table_name = any($1::text[])`,
      [names]
    );
    const existing = new Set(result.rows.map((row) => row.table_name));

    for (const group of groups) {
      const found = group.names.find((name) => existing.has(name));
      if (found) {
        if (found !== group.expected) t.diagnostic(`${group.expected}: using ${found}`);
        continue;
      }
      if (!group.required) {
        t.skip(`${group.expected} is optional and not present`);
        continue;
      }
      assert.fail(`Missing required table: ${group.expected}`);
    }
  });

  it('has row level security enabled on core tenant tables', async (t) => {
    const groups = [
      { expected: 'profiles', names: ['profiles'] },
      { expected: 'orders', names: ['orders'] },
      { expected: 'settings', names: ['store_settings', 'settings'] },
      { expected: 'products', names: ['products'] },
      { expected: 'categories', names: ['categories'] },
      { expected: 'payments', names: ['payments'] },
      { expected: 'webhook_events', names: ['payment_webhook_events', 'webhook_events'] },
      { expected: 'coupon_redemptions', names: ['coupon_redemptions'] },
      { expected: 'stock_movements', names: ['inventory_movements', 'stock_movements'] },
      { expected: 'reconciliation_flags', names: ['payment_reconciliation_flags', 'reconciliation_flags'] },
    ];
    const names = [...new Set(groups.flatMap((group) => group.names))];
    const result = await client.query(
      `select c.relname as table_name, c.relrowsecurity
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public'
         and c.relkind in ('r', 'p')
         and c.relname = any($1::text[])`,
      [names]
    );
    const byName = new Map(result.rows.map((row) => [row.table_name, row.relrowsecurity === true]));
    const failures = [];

    for (const group of groups) {
      const found = group.names.find((name) => byName.has(name));
      if (!found) {
        failures.push(`${group.expected}: table not found`);
        t.diagnostic(`RLS ${group.expected}: table not found`);
        continue;
      }
      if (!byName.get(found)) {
        failures.push(group.expected);
        t.diagnostic(`RLS disabled: ${group.expected} (${found})`);
      }
    }

    assert.deepEqual(failures, [], `RLS failures: ${failures.join(', ')}`);
  });

  it('has the required database functions', async (t) => {
    const groups = [
      { expected: 'create_brielle_order', aliases: ['validate_coupon_rules'] },
      { expected: 'apply_payment_transition', aliases: ['mark_webhook_event_processed'] },
      { expected: 'update_brielle_order_status', aliases: [] },
      { expected: 'analytics_overview', aliases: ['get_admin_analytics_overview'] },
    ];
    const names = [...new Set(groups.flatMap((group) => [group.expected, ...group.aliases]))];
    const result = await client.query(
      `select p.proname as function_name, count(*)::int as overloads
       from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = any($1::text[])
       group by p.proname`,
      [names]
    );
    const byName = new Map(result.rows.map((row) => [row.function_name, Number(row.overloads)]));
    const failures = [];

    for (const group of groups) {
      if (byName.has(group.expected)) continue;

      const found = group.aliases.filter((name) => byName.has(name));
      const detail = found.length > 0 ? `; aliases present: ${found.join(', ')}` : '';
      t.diagnostic(`${group.expected}: missing required function${detail}`);
      failures.push(group.expected);
    }

    assert.deepEqual(failures, [], `Missing required functions: ${failures.join(', ')}`);
  });

  it('has at least one active admin profile when profile data exists', async (t) => {
    const admins = await client.query(
      `select count(*)::int as count
       from public.profiles p
       join public.user_roles ur on ur.user_id = p.id
       where p.account_status = 'active' and ur.role in ('admin', 'super_admin')`
    );
    const profiles = await client.query('select count(*)::int as count from public.profiles');
    const profileCount = Number(profiles.rows[0]?.count ?? 0);

    if (profileCount === 0) {
      t.diagnostic('No profile data found; skipping active admin assertion.');
      return t.skip('Profile data is intentionally empty.');
    }

    assert.ok(Number(admins.rows[0]?.count ?? 0) > 0, 'No active admin profile found');
  });
});
