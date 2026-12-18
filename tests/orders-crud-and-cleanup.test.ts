import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  createManualOrderSchema,
  deleteOrdersBatchSchema,
  updateOrderDetailsSchema,
} from '../src/lib/commerce/schemas.ts';

test('manual order CRUD schemas validate items, payment channels, statuses, and batch deletes', () => {
  const validCreate = createManualOrderSchema.safeParse({
    manual: true,
    customer: 'Ama Boateng',
    email: 'ama@example.com',
    phone: '0241234567',
    address: 'Ring Road Central, Asylum Down',
    area: 'Osu',
    status: 'Processing',
    paymentProvider: 'mtn_momo',
    paymentStatus: 'paid',
    deliveryFee: 10,
    discount: 5,
    deductStock: true,
    items: [
      {
        productId: '00000000-0000-4000-8000-000000000001',
        productName: 'Cool Tropics',
        quantity: 3,
        unitPrice: 20,
      },
    ],
  });
  assert.equal(validCreate.success, true);

  assert.equal(
    createManualOrderSchema.safeParse({
      customer: 'Ama Boateng',
      phone: '0241234567',
      address: 'Ring Road',
      items: [],
    }).success,
    false
  );

  const validUpdate = updateOrderDetailsSchema.safeParse({
    orderId: 'BRL-000027',
    status: 'Delivered',
    paymentProvider: 'cod',
    paymentStatus: 'paid',
    deliveryFee: 0,
    discount: 0,
  });
  assert.equal(validUpdate.success, true);

  assert.equal(deleteOrdersBatchSchema.safeParse({ identifiers: [] }).success, false);
  assert.equal(
    deleteOrdersBatchSchema.safeParse({ identifiers: ['BRL-000027'] }).success,
    true
  );
});

test('Order Management UI exposes Add Order modal, Actions dropdown CRUD, batch delete, and reauth', () => {
  const ordersView = readFileSync(resolve(process.cwd(), 'src/app/admin/orders/view.tsx'), 'utf8');
  const formDialog = readFileSync(resolve(process.cwd(), 'src/components/admin/OrderFormDialog.tsx'), 'utf8');
  const ordersApi = readFileSync(resolve(process.cwd(), 'src/app/api/orders/route.ts'), 'utf8');

  assert.match(ordersView, /Add Order/);
  assert.match(ordersView, /<OrderFormDialog/);
  assert.match(ordersView, /<DropdownMenu>/);
  assert.match(ordersView, /Edit Order/);
  assert.match(ordersView, /Delete Order/);
  assert.match(ordersView, /Delete selected/);
  assert.match(ordersView, /<AdminReauthDialog/);
  assert.match(ordersView, /#84CC16/);
  assert.match(ordersView, /#22C55E/);

  assert.match(formDialog, /Add Manual Order/);
  assert.match(formDialog, /<DialogContent/);
  assert.match(ordersApi, /export async function DELETE/);
  assert.match(ordersApi, /requireRecentReauth:\s*true/);
  assert.match(ordersApi, /deleteOrders/);
  assert.match(ordersApi, /createManualOrder/);
  assert.match(ordersApi, /updateOrderDetails/);
});

test('mock data files and Craft & Blend 3D bottle section are completely removed', () => {
  assert.equal(existsSync(resolve(process.cwd(), 'src/lib/data.ts')), false);
  assert.equal(existsSync(resolve(process.cwd(), 'src/lib/orders.ts')), false);
  assert.equal(existsSync(resolve(process.cwd(), '.data/brielle_all_orders.json')), false);
  assert.equal(existsSync(resolve(process.cwd(), 'src/components/motion/ProductBottleScene.tsx')), false);
  assert.equal(existsSync(resolve(process.cwd(), 'src/components/motion/ProductBottleSceneLoader.tsx')), false);

  const productDetail = readFileSync(resolve(process.cwd(), 'src/app/catalog/[slug]/page.tsx'), 'utf8');
  assert.doesNotMatch(productDetail, /Craft &amp; Blend|Craft & Blend/i);
  assert.doesNotMatch(productDetail, /ProductBottleScene/);
  assert.doesNotMatch(productDetail, /Kwame A\.|Ama M\.|Kofi O\./);
  assert.match(productDetail, /\/api\/reviews\?slug=/);

  const reviewsPage = readFileSync(resolve(process.cwd(), 'src/app/reviews/page.tsx'), 'utf8');
  assert.doesNotMatch(reviewsPage, /12,000|680\+|Kofi Mensah|Dr\. Akosua Prempeh/);
  assert.match(reviewsPage, /\/api\/reviews/);

  const checkoutPage = readFileSync(resolve(process.cwd(), 'src/app/checkout/page.tsx'), 'utf8');
  assert.doesNotMatch(checkoutPage, /useState\('Nana Mensah'\)/);
  assert.doesNotMatch(checkoutPage, /@\/lib\/data/);
});

test('sidebars and drawers bound widths cleanly across TV, desktop, laptop, tablet, and mobile viewports', () => {
  const sheet = readFileSync(resolve(process.cwd(), 'src/components/ui/sheet.tsx'), 'utf8');
  const adminShell = readFileSync(resolve(process.cwd(), 'src/components/layout/AdminPageShell.tsx'), 'utf8');
  const adminHeader = readFileSync(resolve(process.cwd(), 'src/components/layout/AdminHeader.tsx'), 'utf8');
  const cart = readFileSync(resolve(process.cwd(), 'src/components/customer/CartSheet.tsx'), 'utf8');
  const assistant = readFileSync(resolve(process.cwd(), 'src/components/support/BrielleAssistantPanel.tsx'), 'utf8');
  const navbar = readFileSync(resolve(process.cwd(), 'src/components/marketing/Navbar.tsx'), 'utf8');

  assert.doesNotMatch(sheet, /sm:w-3\/4/);
  assert.match(adminShell, /md:hidden/);
  assert.match(adminHeader, /md:hidden/);
  assert.doesNotMatch(cart, /className="[^"]*\bw-full max-w-md\b/);
  assert.doesNotMatch(assistant, /className="[^"]*\bw-full max-w-md\b/);
  assert.match(navbar, /max-w-\[280px\]/);
});
