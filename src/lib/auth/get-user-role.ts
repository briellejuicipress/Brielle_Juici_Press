import { getAuthorizationContext } from './get-current-user';
import type { AppRole } from './roles';

export async function getCurrentUserRolesStrict(): Promise<AppRole[]> {
  return (await getAuthorizationContext())?.roles ?? [];
}

export async function getCurrentUserRoleStrict(): Promise<AppRole | null> {
  return (await getAuthorizationContext())?.role ?? null;
}
