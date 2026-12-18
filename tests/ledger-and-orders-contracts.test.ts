import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  createLedgerEntrySchema,
  deleteLedgerBatchSchema,
  updateLedgerEntrySchema,
} from '../src/lib/analytics/ledger-schemas.ts';

test('ledger schemas enforce valid Sales, Buyer, Qty, Edit, and batch Delete payloads', () => {
  const validSale = createLedgerEntrySchema.safeParse({
    type: 'sale',
    category: 'Golden Passion',
    description: '250 ml Golden Passion × 12 (Max Mart Accra)',
    amount: 240,
    reference: 'Max Mart Accra',
    occurredAt: '2026-12-18T12:00:00.000Z',
    metadata: {
      flavor: 'Golden Passion',
      size: 250,
      quantity: 12,
      unitPrice: 20,
      channel: 'Wholesale',
      buyer: 'Max Mart Accra',
    },
  });
  assert.equal(validSale.success, true);

  const missingBuyer = createLedgerEntrySchema.safeParse({
    type: 'sale',
    category: 'Golden Passion',
    description: '250 ml Golden Passion',
    amount: 240,
    occurredAt: '2026-12-18T12:00:00.000Z',
    metadata: {
      flavor: 'Golden Passion',
      size: 250,
      quantity: 12,
      unitPrice: 20,
      channel: 'Wholesale',
      buyer: '   ',
    },
  });
  assert.equal(missingBuyer.success, false);

  const invalidQty = createLedgerEntrySchema.safeParse({
    type: 'sale',
    category: 'Golden Passion',
    description: '250 ml Golden Passion',
    amount: 20,
    occurredAt: '2026-12-18T12:00:00.000Z',
    metadata: {
      flavor: 'Golden Passion',
      size: 250,
      quantity: 0,
      unitPrice: 20,
      channel: 'Wholesale',
      buyer: 'Max Mart Accra',
    },
  });
  assert.equal(invalidQty.success, false);

  const validUpdate = updateLedgerEntrySchema.safeParse({
    id: '00000000-0000-4000-8000-000000000010',
    type: 'expense',
    category: 'Produce & ingredients',
    description: 'Fresh pineapples 40kg',
    amount: 320,
    occurredAt: '2026-12-18T12:00:00.000Z',
  });
  assert.equal(validUpdate.success, true);

  assert.equal(deleteLedgerBatchSchema.safeParse({ ids: [] }).success, false);
  assert.equal(
    deleteLedgerBatchSchema.safeParse({
      ids: [
        '00000000-0000-4000-8000-000000000010',
        '00000000-0000-4000-8000-000000000011',
      ],
    }).success,
    true
  );
});

test('Ledger view uses centered Sale/Expense popups, manual editing, selectable delete, and removes Clear manual entries', () => {
  const ledger = readFileSync(resolve(process.cwd(), 'src/app/admin/ledger/view.tsx'), 'utf8');

  assert.doesNotMatch(ledger, /Clear manual entries/i);
  assert.doesNotMatch(ledger, /Clear Manual Entries/);
  assert.match(ledger, /Add or Log Sale/);
  assert.match(ledger, /Add or Log Expense/);
  assert.match(ledger, /Edit manual sale/);
  assert.match(ledger, /Edit manual expense/);
  assert.match(ledger, /Select all manual sales/);
  assert.match(ledger, /Select all manual expenses/);
  assert.match(ledger, /Delete selected/);
  assert.match(ledger, /<DialogContent/);
  assert.match(ledger, /<AdminConfirmDialog/);
  assert.match(ledger, /<AdminReauthDialog/);
});

test('Orders pages restore Lime #84CC16 and Green #22C55E color system cleanly', () => {
  const adminOrders = readFileSync(resolve(process.cwd(), 'src/app/admin/orders/view.tsx'), 'utf8');
  const customerOrders = readFileSync(resolve(process.cwd(), 'src/app/orders/page.tsx'), 'utf8');
  const orderDetail = readFileSync(resolve(process.cwd(), 'src/app/orders/[orderId]/page.tsx'), 'utf8');
  const orderSummary = readFileSync(resolve(process.cwd(), 'src/components/customer/OrderStatusSummary.tsx'), 'utf8');

  for (const [label, source] of [
    ['admin orders', adminOrders],
    ['customer orders', customerOrders],
    ['order detail', orderDetail],
    ['order summary', orderSummary],
  ] as const) {
    assert.match(source, /#84CC16/, `${label} must use Lime #84CC16`);
    assert.match(source, /#22C55E/, `${label} must use Green #22C55E`);
  }
});
