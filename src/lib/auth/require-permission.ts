import { AuthorizationError } from './auth-error';
import type { AuthorizationContext } from './get-current-user';
import { hasPermission, type Permission } from './permissions';
import { requireAuth } from './require-auth';
import type { AppRole } from './roles';

export async function requirePermission(permission: Permission): Promise<AuthorizationContext> {
  const context = await requireAuth();
  if (!hasPermission(context.roles, permission)) {
    throw new AuthorizationError(403, 'Insufficient permissions');
  }
  return context;
}

export function requirePermissionFromRoles(roles: readonly AppRole[], permission: Permission): void {
  if (!hasPermission(roles, permission)) {
    throw new AuthorizationError(403, 'Insufficient permissions');
  }
}
