import type { Permission } from './permissions';

const ROUTE_PERMISSION_MAP: ReadonlyArray<{ prefix: string; permission: Permission }> = [
  { prefix: '/admin/dashboard', permission: 'analytics.read' },
  { prefix: '/admin/orders', permission: 'orders.read' },
  { prefix: '/admin/fulfil', permission: 'fulfil.read' },
  { prefix: '/admin/products', permission: 'products.read' },
  { prefix: '/admin/inventory', permission: 'inventory.read' },
  { prefix: '/admin/customers', permission: 'customers.read' },
  { prefix: '/admin/delivery', permission: 'delivery.read' },
  { prefix: '/admin/ledger', permission: 'ledger.read' },
  { prefix: '/admin/analytics', permission: 'analytics.read' },
  { prefix: '/admin/marketing', permission: 'marketing.read' },
  { prefix: '/admin/experience', permission: 'experience.read' },
  { prefix: '/admin/payments', permission: 'payments.read' },
  { prefix: '/admin/settings', permission: 'settings.manage' },
];

export function isAdminLoginPath(pathname: string): boolean {
  return pathname === '/admin/login' || pathname.startsWith('/admin/login/');
}

export function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export function isProtectedAdminPath(pathname: string): boolean {
  return isAdminPath(pathname) && !isAdminLoginPath(pathname);
}

export function getAdminRoutePermission(pathname: string): Permission | null {
  if (isAdminLoginPath(pathname)) return null;
  const matched = ROUTE_PERMISSION_MAP.find(
    (entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`)
  );
  if (matched) return matched.permission;
  return pathname === '/admin' ? 'analytics.read' : null;
}
