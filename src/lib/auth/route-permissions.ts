import type { Permission } from './permissions';

interface RoutePermission {
  prefix: string;
  permission: Permission;
}

const ADMIN_ROUTE_PERMISSIONS: readonly RoutePermission[] = [
  { prefix: '/admin/dashboard', permission: 'analytics.read' },
  { prefix: '/admin/orders', permission: 'orders.read' },
  { prefix: '/admin/products', permission: 'products.read' },
  { prefix: '/admin/inventory', permission: 'inventory.read' },
  { prefix: '/admin/fulfil', permission: 'fulfil.read' },
  { prefix: '/admin/delivery', permission: 'delivery.read' },
  { prefix: '/admin/ledger', permission: 'ledger.read' },
  { prefix: '/admin/payments', permission: 'payments.read' },
  { prefix: '/admin/customers', permission: 'customers.read' },
  { prefix: '/admin/marketing', permission: 'marketing.read' },
  { prefix: '/admin/analytics', permission: 'analytics.read' },
  { prefix: '/admin/settings', permission: 'settings.manage' },
  { prefix: '/admin', permission: 'analytics.read' },
];

export function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export function getAdminRoutePermission(pathname: string): Permission | null {
  const match = ADMIN_ROUTE_PERMISSIONS.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  return match?.permission ?? null;
}
