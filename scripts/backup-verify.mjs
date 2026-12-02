import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

function argument(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`Missing value for ${name}`);
  }
  return value;
}

const markers = [
  { name: 'profiles table', pattern: /create table (?:only )?(?:if not exists )?(?:public\.)?"?profiles"?/i },
  { name: 'orders table', pattern: /create table (?:only )?(?:if not exists )?(?:public\.)?"?orders"?/i },
  { name: 'payments table', pattern: /create table (?:only )?(?:if not exists )?(?:public\.)?"?payments"?/i },
  { name: 'payment_webhook_events table', pattern: /create table (?:only )?(?:if not exists )?(?:public\.)?"?payment_webhook_events"?/i },
  { name: 'payment_reconciliation_flags table', pattern: /create table (?:only )?(?:if not exists )?(?:public\.)?"?payment_reconciliation_flags"?/i },
  { name: 'coupon_redemptions table', pattern: /create table (?:only )?(?:if not exists )?(?:public\.)?"?coupon_redemptions"?/i },
  { name: 'create_brielle_order function', pattern: /create (?:or replace )?function (?:public\.)?"?create_brielle_order"?/i },
  { name: 'apply_payment_transition function', pattern: /create (?:or replace )?function (?:public\.)?"?apply_payment_transition"?/i },
  { name: 'row level security enablement', pattern: /enable row level security/i },
];

function main() {
  const file = argument('--file') ?? process.env.BACKUP_FILE;
  if (!file) {
    throw new Error('Provide --file <path> or set BACKUP_FILE');
  }

  const path = resolve(file);
  const stats = statSync(path);
  if (stats.size === 0) {
    throw new Error(`Backup is empty: ${path}`);
  }

  const contents = readFileSync(path, 'utf8');
  if (contents.trim().length === 0) {
    throw new Error(`Backup contains no text: ${path}`);
  }

  let failures = 0;
  for (const marker of markers) {
    if (marker.pattern.test(contents)) {
      console.log(`PASS  ${marker.name}`);
    } else {
      failures += 1;
      console.error(`FAIL  ${marker.name}`);
    }
  }

  console.log(`Backup size: ${stats.size} bytes`);
  if (failures > 0) {
    throw new Error(`${failures} backup schema marker(s) missing`);
  }

  console.log('PASS  backup verification');
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Backup verification failed');
  process.exit(1);
}
