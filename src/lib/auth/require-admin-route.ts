import 'server-only';

import { redirect } from 'next/navigation';
import { getAuthorizationContext } from './get-current-user';
import { hasPermission } from './permissions';
import { getAdminRoutePermission } from './route-permissions';

export async function requireAdminRoute(pathname: string): Promise<void> {
  const context = await getAuthorizationContext();
  if (!context) redirect(`/account?next=${encodeURIComponent(pathname)}`);

  const permission = getAdminRoutePermission(pathname);
  if (!permission || !hasPermission(context.roles, permission)) {
    redirect('/account?error=forbidden');
  }
}
