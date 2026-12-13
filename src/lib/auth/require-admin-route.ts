import { redirect } from 'next/navigation';
import { hasPermission } from './permissions';
import { getAdminRoutePermission } from './route-permissions';
import { requireOwner } from './require-owner';

/**
 * Guards every administrative page with single-owner, AAL2 MFA, active session,
 * and route-level permission verification.
 */
export async function requireAdminRoute(pathname: string): Promise<void> {
  const { context } = await requireOwner(pathname);
  const permission = getAdminRoutePermission(pathname);

  if (permission && !hasPermission(context.roles, permission)) {
    redirect('/account?error=forbidden');
  }
}
