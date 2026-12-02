import type { Database } from '@/lib/supabase/database.types';

export type AppRole = Database['public']['Enums']['user_role'];

export const ROLE_RANK: Record<AppRole, number> = {
  customer: 10,
  staff: 20,
  manager: 30,
  admin: 40,
  super_admin: 50,
};

export const STAFF_ROLES: AppRole[] = ['staff', 'manager', 'admin', 'super_admin'];
export const MANAGER_ROLES: AppRole[] = ['manager', 'admin', 'super_admin'];
export const ADMIN_ROLES: AppRole[] = ['admin', 'super_admin'];
export const SUPER_ADMIN_ROLES: AppRole[] = ['super_admin'];

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === 'string' && value in ROLE_RANK;
}

export function hasAnyRole(roles: readonly AppRole[], allowed: readonly AppRole[]): boolean {
  return roles.some((role) => allowed.includes(role));
}

export function pickHighestRoleOrNull(values: readonly unknown[]): AppRole | null {
  let highest: AppRole | null = null;
  for (const value of values) {
    if (!isAppRole(value)) continue;
    if (highest === null || ROLE_RANK[value] > ROLE_RANK[highest]) highest = value;
  }
  return highest;
}

export function pickHighestRole(values: readonly unknown[]): AppRole {
  return pickHighestRoleOrNull(values) ?? 'customer';
}
