import { AuthorizationError } from './auth-error';
import { requireAuth } from './require-auth';
import { hasAnyRole, type AppRole } from './roles';
import type { AuthorizationContext } from './get-current-user';

export async function requireRole(allowed: readonly AppRole[]): Promise<AuthorizationContext> {
  const context = await requireAuth();
  if (!context.role || !hasAnyRole(context.roles, allowed)) {
    throw new AuthorizationError(403, 'Insufficient permissions');
  }
  return context;
}
