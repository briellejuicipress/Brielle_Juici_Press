import type { AppRole } from './roles';

export const PERMISSIONS = [
  'orders.read',
  'orders.update',
  'products.read',
  'products.create',
  'products.update',
  'products.delete',
  'inventory.read',
  'inventory.adjust',
  'customers.read',
  'payments.read',
  'ledger.read',
  'ledger.manage',
  'analytics.read',
  'settings.manage',
  'users.manage',
  'roles.manage',
  'fulfil.read',
  'fulfil.update',
  'delivery.read',
  'delivery.update',
  'marketing.read',
  'marketing.update',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const STAFF_PERMISSIONS: readonly Permission[] = [
  'orders.read',
  'orders.update',
  'products.read',
  'inventory.read',
  'inventory.adjust',
  'fulfil.read',
  'fulfil.update',
  'delivery.read',
  'delivery.update',
];

const MANAGER_PERMISSIONS: readonly Permission[] = [
  ...STAFF_PERMISSIONS,
  'products.create',
  'products.update',
  'products.delete',
  'customers.read',
  'ledger.read',
  'analytics.read',
  'marketing.read',
  'marketing.update',
];

const ADMIN_PERMISSIONS: readonly Permission[] = [
  ...MANAGER_PERMISSIONS,
  'payments.read',
  'ledger.manage',
  'settings.manage',
  'users.manage',
  'roles.manage',
];

export const ROLE_PERMISSIONS: Record<AppRole, readonly Permission[]> = {
  customer: [],
  staff: STAFF_PERMISSIONS,
  manager: MANAGER_PERMISSIONS,
  admin: ADMIN_PERMISSIONS,
  super_admin: PERMISSIONS,
};

export function hasPermission(roles: readonly AppRole[], permission: Permission): boolean {
  return roles.some((role) => ROLE_PERMISSIONS[role].includes(permission));
}

export function hasAllPermissions(roles: readonly AppRole[], required: readonly Permission[]): boolean {
  return required.every((permission) => hasPermission(roles, permission));
}

export function isPermission(value: unknown): value is Permission {
  return typeof value === 'string' && (PERMISSIONS as readonly string[]).includes(value);
}
