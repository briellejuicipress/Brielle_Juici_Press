import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { METRIC_DEFINITIONS } from '@/lib/analytics/metrics';
import { getAuthorizationContext } from '@/lib/auth/get-current-user';
import { hasPermission } from '@/lib/auth/permissions';
import type { AppRole } from '@/lib/auth/roles';
import { rateLimit } from '@/lib/security/rate-limit';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  buildAdminAssistantReply,
  buildAuthenticatedCustomerOrderReply,
  buildCustomerPublicReply,
  isOrderStatusQuery,
  type AssistantResponsePayload,
  type OperationalSummarySnapshot,
} from '@/lib/support/assistant-replies';

export const dynamic = 'force-dynamic';

const requestSchema = z.object({
  prompt: z.string().trim().min(1).max(600),
  mode: z.enum(['customer', 'admin']).default('customer'),
  pathname: z.string().trim().max(120).optional().default('/'),
});

function privateJson(payload: unknown, status = 200) {
  return NextResponse.json(payload, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } catch {
    return fallback;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function promptNeedsCatalogLookup(prompt: string): boolean {
  const q = prompt.toLowerCase();
  if (
    q.includes('checkout') ||
    q.includes('promo') ||
    q.includes('coupon') ||
    q.includes('pay') ||
    q.includes('momo') ||
    q.includes('mobile money') ||
    q.includes('paystack') ||
    q.includes('deliver') ||
    q.includes('fee') ||
    q.includes('accra') ||
    q.includes('bulk') ||
    q.includes('wholesale') ||
    q.includes('account') ||
    q.includes('address') ||
    q.includes('contact')
  ) {
    return false;
  }
  return true;
}

async function loadPermittedAdminSnapshot(roles: readonly AppRole[]) {
  const snapshot: OperationalSummarySnapshot = {};
  const { buildAnalyticsRange } = await import('@/lib/analytics/date-ranges');
  const range = buildAnalyticsRange({ preset: '7d' });

  const tasks: Array<Promise<void>> = [];

  if (hasPermission(roles, 'analytics.read')) {
    tasks.push(
      Promise.all([
        import('@/lib/analytics/revenue').then((m) => m.getAnalyticsOverview(range)),
        hasPermission(roles, 'orders.read')
          ? import('@/lib/commerce/orders')
              .then((m) => m.listOrders({ page: 1, pageSize: 1, status: 'Pending' }))
              .then((r) => r.total)
              .catch(() => undefined)
          : Promise.resolve(undefined),
      ])
        .then(([overview, pendingOrdersCount]) => {
          snapshot.overview = {
            totalSales: overview.kpis.totalSales,
            netSales: overview.kpis.netSales,
            orders: overview.kpis.orders,
            averageOrderValue: overview.kpis.averageOrderValue,
            paymentCollectionRate: overview.kpis.paymentCollectionRate,
            deliverySuccessRate: overview.kpis.deliverySuccessRate,
            pendingOrdersCount,
          };
        })
        .catch(() => undefined)
    );
  }

  if (hasPermission(roles, 'inventory.read')) {
    tasks.push(
      import('@/lib/analytics/inventory')
        .then((m) => m.getAnalyticsInventory(50, 0))
        .then((inventory) => {
          const lowNames = inventory.items
            .filter(
              (item) =>
                item.stock <= item.reorderLevel ||
                item.status === 'Low Stock' ||
                item.status === 'Out of Stock'
            )
            .map((item) => `${item.name} (${item.stock})`);
          snapshot.inventory = {
            totalProducts: inventory.kpis.totalProducts,
            lowStock: inventory.kpis.lowStock,
            outOfStock: inventory.kpis.outOfStock,
            lowStockNames: lowNames,
          };
        })
        .catch(() => undefined)
    );
  }

  if (hasPermission(roles, 'delivery.read')) {
    tasks.push(
      import('@/lib/analytics/delivery')
        .then((m) => m.getAnalyticsDelivery(range))
        .then((delivery) => {
          snapshot.delivery = {
            inTransit: delivery.kpis.inTransit,
            pending: delivery.kpis.pending,
            delivered: delivery.kpis.delivered,
            failed: delivery.kpis.failed,
            successRate: delivery.kpis.successRate,
          };
        })
        .catch(() => undefined)
    );
  }

  if (hasPermission(roles, 'ledger.read')) {
    tasks.push(
      import('@/lib/analytics/ledger')
        .then((m) => m.getAnalyticsLedger(range, 20, 0))
        .then((ledger) => {
          snapshot.ledger = {
            sales: ledger.kpis.sales,
            expenses: ledger.kpis.expenses,
            refunds: ledger.kpis.refunds,
            net: ledger.kpis.net,
          };
        })
        .catch(() => undefined)
    );
  }

  await Promise.all(tasks);
  return snapshot;
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'assistant:chat', 40, 60_000);
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return privateJson({ error: 'Invalid JSON request body' }, 400);
  }

  const parsed = requestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return privateJson({ error: 'Invalid assistant request payload' }, 400);
  }

  const { prompt, mode, pathname } = parsed.data;

  // Fail closed whenever administrative context or metrics are requested.
  if (mode === 'admin') {
    const auth = await authorizeApi({ requireOwner: true });
    if (!auth.ok) {
      auth.response.headers.set('Cache-Control', 'private, no-store');
      return auth.response;
    }

    const snapshot = await loadPermittedAdminSnapshot(auth.context.roles);
    const { reply, links } = buildAdminAssistantReply({
      prompt,
      pathname,
      metricDefinitions: METRIC_DEFINITIONS,
      snapshot,
    });

    const payload: AssistantResponsePayload = {
      reply,
      links,
      mode: 'admin',
      authenticated: true,
    };
    return privateJson(payload);
  }

  const context = isSupabaseConfigured()
    ? await withTimeout(getAuthorizationContext().catch(() => null), 2500, null)
    : null;

  if (isOrderStatusQuery(prompt)) {
    if (!context) {
      const payload: AssistantResponsePayload = {
        reply: [
          'Sign in required to inspect private order details:',
          '• For your security, live order statuses, delivery instructions, and receipts are only shown once you sign in.',
          '• Open Account Sign-In below and return to My Orders to track your deliveries in real time.',
        ].join('\n'),
        links: [
          { label: 'Sign In to Check Orders', href: '/account?next=/orders' },
          { label: 'Help & Contact', href: '/contact' },
        ],
        mode: 'customer',
        authenticated: false,
      };
      return privateJson(payload);
    }

    try {
      const { getCustomerOrderSummary, getOrder, listOrders } = await import('@/lib/commerce/orders');
      const [summary, orderPage] = await Promise.all([
        getCustomerOrderSummary(context.user.id),
        listOrders({ customerId: context.user.id, page: 1, pageSize: 5 }),
      ]);

      const orders = [...orderPage.orders];
      const refMatch = prompt.match(/#?([A-Z]{2,6}-\d{3,})/i);
      const requestedRef = refMatch?.[1];
      if (requestedRef && !orders.some((o) => o.orderNumber.toUpperCase() === requestedRef.toUpperCase())) {
        const directMatch = await getOrder(requestedRef, context.user.id);
        if (directMatch) orders.unshift(directMatch);
      }

      const { reply, links } = buildAuthenticatedCustomerOrderReply({
        prompt,
        orders,
        summary,
      });

      const payload: AssistantResponsePayload = {
        reply,
        links,
        mode: 'customer',
        authenticated: true,
      };
      return privateJson(payload);
    } catch {
      const payload: AssistantResponsePayload = {
        reply:
          'Unable to retrieve your live orders right now. Open My Orders directly to view your latest order status.',
        links: [{ label: 'Open My Orders', href: '/orders' }],
        mode: 'customer',
        authenticated: true,
      };
      return privateJson(payload);
    }
  }

  const configured = isSupabaseConfigured();
  const [storeConfig, catalogProducts] = await Promise.all([
    configured
      ? withTimeout(
          import('@/lib/commerce/config').then((m) => m.getCommerceConfig()).catch(() => null),
          2500,
          null
        )
      : Promise.resolve(null),
    configured && promptNeedsCatalogLookup(prompt)
      ? withTimeout(
          import('@/lib/commerce/catalog').then((m) => m.listProducts()).catch(() => []),
          2500,
          []
        )
      : Promise.resolve([]),
  ]);

  const { reply, links } = buildCustomerPublicReply({
    prompt,
    products: catalogProducts,
    deliveryFee: storeConfig?.deliveryFee ?? 10,
    freeDeliveryThreshold: storeConfig?.freeDeliveryThreshold ?? 150,
    whatsappNumber: storeConfig?.whatsapp ? `+${storeConfig.whatsapp.replace(/^\+/, '')}` : '+233 59 395 3835',
  });

  const payload: AssistantResponsePayload = {
    reply,
    links,
    mode: 'customer',
    authenticated: Boolean(context),
  };

  return privateJson(payload);
}
