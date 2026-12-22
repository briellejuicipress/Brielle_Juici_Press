import type { MetricDefinition } from '@/lib/analytics/types';
import type { CatalogProduct, CommerceOrder, CustomerOrderSummary } from '@/lib/commerce/types';

export type AssistantMode = 'customer' | 'admin';

export interface AssistantLink {
  label: string;
  href: string;
}

export interface AssistantResponsePayload {
  reply: string;
  links: AssistantLink[];
  mode: AssistantMode;
  authenticated: boolean;
}

export interface OperationalSummarySnapshot {
  overview?: {
    totalSales: number;
    netSales: number;
    orders: number;
    averageOrderValue: number;
    paymentCollectionRate: number;
    deliverySuccessRate: number;
    pendingOrdersCount?: number;
  };
  inventory?: {
    totalProducts: number;
    lowStock: number;
    outOfStock: number;
    lowStockNames: string[];
  };
  delivery?: {
    inTransit: number;
    pending: number;
    delivered: number;
    failed: number;
    successRate: number;
  };
  ledger?: {
    sales: number;
    expenses: number;
    refunds: number;
    net: number;
  };
}

export const ADMIN_MODULE_GUIDES: Array<{
  keywords: string[];
  label: string;
  href: string;
  summary: string;
}> = [
  {
    keywords: ['dashboard', 'overview', 'kpi', 'scorecard'],
    label: 'Dashboard',
    href: '/admin/dashboard',
    summary: 'View live orders, customer volume, revenue scorecards, top blends, and recent operational activity.',
  },
  {
    keywords: ['order', 'queue', 'status', 'cancel'],
    label: 'Orders',
    href: '/admin/orders',
    summary: 'Inspect customer orders, filter by status (Pending, Processing, Shipped, Delivered), and advance fulfilment status.',
  },
  {
    keywords: ['fulfil', 'batch', 'wholesale', 'pack', 'bulk'],
    label: 'Fulfil',
    href: '/admin/fulfil',
    summary: 'Manage cold-press batch fulfilment queues and update bulk size tier pricing.',
  },
  {
    keywords: ['deliver', 'driver', 'dispatch', 'transit', 'eta'],
    label: 'Delivery',
    href: '/admin/delivery',
    summary: 'Assign riders, monitor out-for-delivery runs across Accra, and check delivery completion rates.',
  },
  {
    keywords: ['inventory', 'stock', 'low', 'reorder', 'bottle'],
    label: 'Inventory',
    href: '/admin/inventory',
    summary: 'Track bottle stock levels, audit stock movement logs, and log restock batches.',
  },
  {
    keywords: ['ledger', 'expense', 'profit', 'margin', 'finance'],
    label: 'Ledger',
    href: '/admin/ledger',
    summary: 'Review sales vs. expenses, refunds, fees, and record financial ledger entries.',
  },
  {
    keywords: ['analytics', 'cohort', 'retention', 'chart', 'report'],
    label: 'Analytics',
    href: '/admin/analytics',
    summary: 'Compare 7d/30d/90d revenue curves, flavour category share, customer lifetime value, and scorecards.',
  },
  {
    keywords: ['product', 'catalog', 'ingredient', 'nutrition'],
    label: 'Products',
    href: '/admin/products',
    summary: 'Manage cold-pressed juice blends, ingredients, nutrition metadata, prices, and visibility.',
  },
  {
    keywords: ['payment', 'mtn', 'reconcil', 'momo', 'callback'],
    label: 'Payments',
    href: '/admin/payments',
    summary: 'Inspect MTN Mobile Money Collections transactions, verification status, and run reconciliation checks.',
  },
  {
    keywords: ['marketing', 'campaign', 'coupon', 'promo', 'ad'],
    label: 'Marketing',
    href: '/admin/marketing',
    summary: 'Create promotional discount campaigns, manage coupon codes, and prepare ad creatives.',
  },
  {
    keywords: ['customer', 'crm', 'member'],
    label: 'Customers',
    href: '/admin/customers',
    summary: 'Review customer cohorts, order frequency, and lifetime value.',
  },
  {
    keywords: ['setting', 'security', 'mfa', 'config', 'password'],
    label: 'Settings',
    href: '/admin/settings',
    summary: 'Configure store delivery fees, free-delivery thresholds, authenticator MFA, and owner access controls.',
  },
];

function dedupeLinks(links: AssistantLink[]): AssistantLink[] {
  const seen = new Set<string>();
  return links.filter((link) => {
    if (seen.has(link.href)) return false;
    seen.add(link.href);
    return true;
  });
}

function formatGhs(amount: number): string {
  return `GH₵ ${Number(amount || 0).toFixed(2)}`;
}

export function isOrderStatusQuery(query: string): boolean {
  return (
    /\b(my orders?|order status|track|where is my|last order|latest order|recent order|receipt)\b/i.test(query) ||
    /#?[A-Z]{2,5}-\d{3,}/i.test(query)
  );
}

export function buildCustomerPublicReply(input: {
  prompt: string;
  products: CatalogProduct[];
  deliveryFee: number;
  freeDeliveryThreshold: number;
  whatsappNumber?: string;
}): { reply: string; links: AssistantLink[] } {
  const query = input.prompt.trim().toLowerCase();
  const whatsappDisplay = input.whatsappNumber || '+233 59 395 3835';

  if (!query) {
    return {
      reply:
        'Ask me about BRIELLE cold-pressed blends, ingredients & nutrition facts, GH₵ prices, Accra delivery fees, checkout steps, or checking your order status.',
      links: [
        { label: 'Explore Menu', href: '/menu' },
        { label: 'My Orders', href: '/orders' },
      ],
    };
  }

  if (
    query.includes('checkout') ||
    query.includes('how do i order') ||
    query.includes('promo') ||
    query.includes('coupon') ||
    query.includes('pay') ||
    query.includes('momo') ||
    query.includes('mobile money') ||
    query.includes('mtn') ||
    query.includes('cash')
  ) {
    return {
      reply: [
        'How Checkout & Payment Verification Work:',
        '1. Step 1 — Delivery Details: Confirm your name, phone, Accra neighbourhood, street address, or pick a saved address from your account.',
        '2. Step 2 — Payment Gateway: Choose MTN Mobile Money or Cash on Delivery.',
        '3. Step 3 — Review & Confirm: Apply any valid promo code in the Order Summary panel (discounts & delivery fee recalculate server-side before submission), then confirm your order and approve the MTN MoMo prompt on your handset.',
        `• Delivery in Accra is ${formatGhs(input.deliveryFee)}, or complimentary when your subtotal exceeds ${formatGhs(input.freeDeliveryThreshold)}.`,
        '• MTN Mobile Money payments are verified directly with MTN MoMo Collections before order preparation begins.',
      ].join('\n'),
      links: [
        { label: 'Go to Checkout', href: '/checkout' },
        { label: 'Browse Menu', href: '/menu' },
      ],
    };
  }

  if (
    query.includes('deliver') ||
    query.includes('fee') ||
    query.includes('accra') ||
    query.includes('ship') ||
    query.includes('free delivery')
  ) {
    return {
      reply: [
        'Accra & Greater Accra Delivery:',
        `• Standard chilled dispatch fee: ${formatGhs(input.deliveryFee)}`,
        `• Free delivery threshold: Orders strictly above ${formatGhs(input.freeDeliveryThreshold)} unlock complimentary Accra delivery.`,
        '• Pressed fresh daily and dispatched in insulated chilled packaging.',
        'Visit the menu to add bottles to your bag or open Orders to follow an existing delivery.',
      ].join('\n'),
      links: [
        { label: 'Full Menu', href: '/menu' },
        { label: 'My Orders', href: '/orders' },
      ],
    };
  }

  if (
    query.includes('bulk') ||
    query.includes('wholesale') ||
    query.includes('event') ||
    query.includes('wedding') ||
    query.includes('corporate')
  ) {
    return {
      reply: [
        'Bulk & Event Cold-Pressed Orders:',
        '• Custom multi-case pricing is supported on /order for 250ml, 350ml, and 500ml bottles across tiered bottle volumes.',
        '• Mix available flavours in the Bulk Builder and view live tiered GH₵ quotes before confirming.',
        `• For dedicated event coordination, contact our Accra team on WhatsApp (${whatsappDisplay}) or via the Contact page.`,
      ].join('\n'),
      links: [
        { label: 'Bulk Pack Builder', href: '/order' },
        { label: 'Contact Support', href: '/contact' },
      ],
    };
  }

  if (
    query.includes('account') ||
    query.includes('address') ||
    query.includes('sign in') ||
    query.includes('login') ||
    query.includes('password') ||
    query.includes('support') ||
    query.includes('help') ||
    query.includes('contact')
  ) {
    return {
      reply: [
        'Customer Account & Support Resources:',
        '• Account Profile & Saved Addresses: Manage your name, phone number, saved Accra delivery addresses, and password settings on /account.',
        '• Live Order Tracking: Sign in to view active statuses, order totals, and cancellation options on /orders.',
        `• Direct Dispatch Desk: Visit /contact or reach our Accra dispatch desk on WhatsApp (${whatsappDisplay}).`,
      ].join('\n'),
      links: [
        { label: 'My Account', href: '/account' },
        { label: 'My Orders', href: '/orders' },
        { label: 'Contact Page', href: '/contact' },
      ],
    };
  }

  const activeProducts = input.products.filter((p) => p.isActive);
  if (activeProducts.length > 0) {
    const tokens = query.split(/[^a-z0-9]+/).filter((t) => t.length > 2);
    const scored = activeProducts
      .map((product) => {
        const haystack = [
          product.name,
          product.category,
          product.subtitle,
          product.description,
          ...product.ingredients,
        ]
          .join(' ')
          .toLowerCase();

        const hits = tokens.reduce((count, token) => count + (haystack.includes(token) ? 1 : 0), 0);
        return { product, hits };
      })
      .filter((item) => item.hits > 0)
      .sort((a, b) => b.hits - a.hits || Number(b.product.isBestSeller) - Number(a.product.isBestSeller));

    if (scored.length > 0) {
      const wantsNutrition =
        query.includes('nutrition') ||
        query.includes('calor') ||
        query.includes('carb') ||
        query.includes('protein') ||
        query.includes('sugar') ||
        query.includes('ingredient');

      const lines = scored.slice(0, 4).map(({ product }) => {
        const availability =
          product.stock > 0 ? `In stock (${product.stock})` : 'Out of stock';
        const ingredientsText =
          product.ingredients.length > 0 ? product.ingredients.join(', ') : 'Ingredients listed on product page';
        const nutritionText = wantsNutrition
          ? ` | ${
              product.category.toLowerCase() === 'packages' ? 'Per 350ml serving' : 'Per bottle'
            }: ${product.nutrition.calories} kcal, ${product.nutrition.carbs}g carbs, ${product.nutrition.protein}g protein, ${product.nutrition.fat}g fat`
          : '';
        return `• ${product.name} (${product.subtitle}) — ${formatGhs(product.price)} (${product.category} · ${availability})\n  Ingredients: ${ingredientsText}${nutritionText}`;
      });

      return {
        reply: [
          'Here are verified matches from our live catalog:',
          ...lines,
          '\nTap any product link below to inspect full details or add items to your bag.',
        ].join('\n'),
        links: dedupeLinks([
          ...scored.slice(0, 3).map(({ product }) => ({
            label: product.name,
            href: `/catalog/${product.slug}`,
          })),
          { label: 'Full Menu', href: '/menu' },
        ]),
      };
    }

    if (
      query.includes('best') ||
      query.includes('menu') ||
      query.includes('price') ||
      query.includes('juice') ||
      query.includes('package') ||
      query.includes('box') ||
      query.includes('festive') ||
      query.includes('christmas') ||
      query.includes('holiday') ||
      query.includes('hamper') ||
      query.includes('gift') ||
      query.includes('recommend') ||
      query.includes('sugar') ||
      query.includes('water') ||
      query.includes('cold-pressed') ||
      query.includes('ingredient') ||
      query.includes('nutrition')
    ) {
      const featured = [...activeProducts]
        .sort((a, b) => Number(b.isBestSeller) - Number(a.isBestSeller))
        .slice(0, 4)
        .map((p) => {
          const detail = p.subtitle ? ` (${p.subtitle})` : '';
          const ing = p.ingredients.length > 0 ? ` — ${p.ingredients.join(', ')}` : '';
          return `• ${p.name}${detail} — ${formatGhs(p.price)} (${p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'})${ing}`;
        });

      return {
        reply: [
          '100% Cold-Pressed Promise & Current Favorites:',
          '• Pressed fresh with zero added sugar and zero added water.',
          ...featured,
          `\nOrders above ${formatGhs(input.freeDeliveryThreshold)} qualify for complimentary Accra delivery.`,
        ].join('\n'),
        links: [
          { label: 'Explore Full Menu', href: '/menu' },
          { label: 'Bulk Packs', href: '/order' },
        ],
      };
    }
  }

  return {
    reply: [
      `I can help with live cold-pressed juice blends, verified ingredients & nutrition facts, Accra delivery (free above ${formatGhs(input.freeDeliveryThreshold)}), checkout steps, account settings, and bulk packs.`,
      `To check live order status, sign in first or visit WhatsApp Support (${whatsappDisplay}).`,
    ].join('\n\n'),
    links: [
      { label: 'Browse Menu', href: '/menu' },
      { label: 'My Orders', href: '/orders' },
      { label: 'Help & Contact', href: '/contact' },
    ],
  };
}

export function buildAuthenticatedCustomerOrderReply(input: {
  prompt: string;
  orders: CommerceOrder[];
  summary: CustomerOrderSummary;
}): { reply: string; links: AssistantLink[] } {
  const refMatch = input.prompt.match(/#?([A-Z]{2,6}-\d{3,})/i);
  const requestedRef = refMatch?.[1]?.toUpperCase();

  if (requestedRef) {
    const matched = input.orders.find(
      (order) => order.orderNumber.toUpperCase() === requestedRef || order.id.toUpperCase() === requestedRef
    );
    if (!matched) {
      return {
        reply: [
          `No recent order matching #${requestedRef} was found under your signed-in account.`,
          `You currently have ${input.summary.total} total order(s) (${input.summary.active} active). Open My Orders to browse your complete history.`,
        ].join('\n'),
        links: [{ label: 'View My Orders', href: '/orders' }],
      };
    }

    return {
      reply: [
        `Order #${matched.orderNumber} Status: ${matched.status}`,
        `• Total: ${formatGhs(matched.total)} (${matched.items} bottle${matched.items === 1 ? '' : 's'})`,
        `• Placed: ${matched.date}${matched.time ? ` · ${matched.time}` : ''}`,
        matched.area ? `• Delivery Zone: ${matched.area}` : '',
        `• Payment Method: ${matched.payment}`,
      ]
        .filter(Boolean)
        .join('\n'),
      links: [
        { label: `Open #${matched.orderNumber}`, href: `/orders/${matched.id}` },
        { label: 'All Orders', href: '/orders' },
      ],
    };
  }

  if (input.orders.length === 0) {
    return {
      reply: [
        'Your signed-in account has 0 placed orders so far.',
        'Browse our cold-pressed menu whenever you are ready to place your first Accra order.',
      ].join('\n'),
      links: [
        { label: 'Explore Menu', href: '/menu' },
        { label: 'Bulk Builder', href: '/order' },
      ],
    };
  }

  const lines = input.orders.slice(0, 4).map(
    (order) =>
      `• #${order.orderNumber} — ${order.status} · ${formatGhs(order.total)} (${order.items} item${order.items === 1 ? '' : 's'}, ${order.date})`
  );

  return {
    reply: [
      `Your Order Summary (${input.summary.active} active · ${input.summary.delivered} delivered · ${input.summary.total} total):`,
      ...lines,
    ].join('\n'),
    links: dedupeLinks([
      { label: `Latest #${input.orders[0].orderNumber}`, href: `/orders/${input.orders[0].id}` },
      { label: 'All My Orders', href: '/orders' },
    ]),
  };
}

export function buildAdminAssistantReply(input: {
  prompt: string;
  pathname: string;
  metricDefinitions: MetricDefinition[];
  snapshot: OperationalSummarySnapshot;
}): { reply: string; links: AssistantLink[] } {
  const query = input.prompt.trim().toLowerCase();

  if (
    /\b(refund|delete|cancel order|adjust stock|update status|change role|promote|reset password|execute|mark paid)\b/i.test(
      query
    )
  ) {
    return {
      reply: [
        'Read-Only Safety Guard:',
        'Privileged mutations (order cancellations, stock batch adjustments, financial ledger entries, payment refunds, and role changes) cannot be executed from assistant chat.',
        'Open the corresponding operations screen below where standard confirmation dialogs and AAL2 re-authentication apply.',
      ].join('\n'),
      links: [
        { label: 'Orders', href: '/admin/orders' },
        { label: 'Inventory', href: '/admin/inventory' },
        { label: 'Payments', href: '/admin/payments' },
      ],
    };
  }

  if (
    query.includes('metric') ||
    query.includes('formula') ||
    query.includes('explain') ||
    query.includes('definition') ||
    query.includes('net sales') ||
    query.includes('gross sales') ||
    query.includes('aov') ||
    query.includes('average order value') ||
    query.includes('repeat') ||
    query.includes('collection rate')
  ) {
    const matchedMetrics = input.metricDefinitions.filter(
      (m) =>
        query.includes(m.label.toLowerCase()) ||
        query.includes(m.key.replace(/_/g, ' ')) ||
        (query.includes('aov') && m.key === 'average_order_value')
    );
    const list = matchedMetrics.length > 0 ? matchedMetrics : input.metricDefinitions;
    const lines = list.map(
      (m) => `• ${m.label}: ${m.description}\n  Formula: \`${m.formula}\` (Source: ${m.source})`
    );
    return {
      reply: ['Authoritative BRIELLE Metric Definitions:', ...lines].join('\n'),
      links: [
        { label: 'Analytics & Scorecards', href: '/admin/analytics' },
        { label: 'Dashboard Overview', href: '/admin/dashboard' },
      ],
    };
  }

  if (
    query.includes('stock') ||
    query.includes('inventory') ||
    query.includes('low') ||
    query.includes('out of stock')
  ) {
    const inv = input.snapshot.inventory;
    if (!inv) {
      return {
        reply: 'Your current session does not include inventory summary permissions, or inventory data is unavailable right now.',
        links: [{ label: 'Inventory Module', href: '/admin/inventory' }],
      };
    }
    const lowList =
      inv.lowStockNames.length > 0
        ? `• Blends needing attention: ${inv.lowStockNames.slice(0, 6).join(', ')}`
        : '• No active blends are currently below reorder level.';
    return {
      reply: [
        'Permitted Inventory Snapshot:',
        `• Active SKUs: ${inv.totalProducts}`,
        `• Low-stock blends: ${inv.lowStock}`,
        `• Out-of-stock blends: ${inv.outOfStock}`,
        lowList,
      ].join('\n'),
      links: [
        { label: 'Open Inventory', href: '/admin/inventory' },
        { label: 'Products Catalog', href: '/admin/products' },
      ],
    };
  }

  if (query.includes('deliver') || query.includes('dispatch') || query.includes('driver')) {
    const del = input.snapshot.delivery;
    if (!del) {
      return {
        reply: 'Delivery telemetry is unavailable or outside your active module permissions.',
        links: [{ label: 'Delivery Module', href: '/admin/delivery' }],
      };
    }
    return {
      reply: [
        '7-Day Delivery Snapshot:',
        `• Pending assignment: ${del.pending}`,
        `• In transit: ${del.inTransit}`,
        `• Delivered: ${del.delivered} (Success rate: ${del.successRate.toFixed(1)}%)`,
        `• Failed: ${del.failed}`,
      ].join('\n'),
      links: [
        { label: 'Open Delivery Ops', href: '/admin/delivery' },
        { label: 'Fulfilment Queue', href: '/admin/fulfil' },
      ],
    };
  }

  if (query.includes('ledger') || query.includes('expense') || query.includes('profit') || query.includes('cashflow')) {
    const led = input.snapshot.ledger;
    if (!led) {
      return {
        reply: 'Financial ledger summary is unavailable or outside your active permissions.',
        links: [{ label: 'Financial Ledger', href: '/admin/ledger' }],
      };
    }
    return {
      reply: [
        '7-Day Ledger Summary:',
        `• Recorded Sales: ${formatGhs(led.sales)}`,
        `• Expenses: ${formatGhs(led.expenses)} · Refunds: ${formatGhs(led.refunds)}`,
        `• Net Ledger Balance: ${formatGhs(led.net)}`,
      ].join('\n'),
      links: [
        { label: 'Open Ledger', href: '/admin/ledger' },
        { label: 'MTN MoMo Reconciliation', href: '/admin/payments' },
      ],
    };
  }

  if (query.includes('navigate') || query.includes('module') || query.includes('guide') || query.includes('where')) {
    const lines = ADMIN_MODULE_GUIDES.map((m) => `• ${m.label} (${m.href}): ${m.summary}`);
    return {
      reply: ['BRIELLE Operations Console Navigation:', ...lines].join('\n'),
      links: [
        { label: 'Dashboard', href: '/admin/dashboard' },
        { label: 'Orders', href: '/admin/orders' },
        { label: 'Inventory', href: '/admin/inventory' },
        { label: 'Analytics', href: '/admin/analytics' },
      ],
    };
  }

  const parts: string[] = ['Permitted Operational Summary (Last 7 Days):'];
  const links: AssistantLink[] = [];

  if (input.snapshot.overview) {
    const ov = input.snapshot.overview;
    parts.push(
      `• Net Sales: ${formatGhs(ov.netSales)} (Gross: ${formatGhs(ov.totalSales)})`,
      `• Total Orders: ${ov.orders}${typeof ov.pendingOrdersCount === 'number' ? ` · Currently Pending: ${ov.pendingOrdersCount}` : ''}`,
      `• Average Order Value: ${formatGhs(ov.averageOrderValue)}`,
      `• Payment Collection Rate: ${ov.paymentCollectionRate.toFixed(1)}% · Delivery Success: ${ov.deliverySuccessRate.toFixed(1)}%`
    );
    links.push({ label: 'Dashboard', href: '/admin/dashboard' }, { label: 'Orders Queue', href: '/admin/orders' });
  }
  if (input.snapshot.inventory) {
    parts.push(
      `• Stock Health: ${input.snapshot.inventory.lowStock} low stock, ${input.snapshot.inventory.outOfStock} out of stock (of ${input.snapshot.inventory.totalProducts} products)`
    );
    links.push({ label: 'Inventory', href: '/admin/inventory' });
  }
  if (input.snapshot.ledger) {
    parts.push(`• Net Ledger (7d): ${formatGhs(input.snapshot.ledger.net)}`);
    links.push({ label: 'Ledger', href: '/admin/ledger' });
  }

  if (parts.length === 1) {
    parts.push(
      'I can explain dashboard KPI definitions, guide you across permitted console modules, and summarize live operational metrics without mutating records.'
    );
    links.push(
      { label: 'Dashboard', href: '/admin/dashboard' },
      { label: 'Analytics', href: '/admin/analytics' }
    );
  }

  return {
    reply: parts.join('\n'),
    links: dedupeLinks(links),
  };
}
