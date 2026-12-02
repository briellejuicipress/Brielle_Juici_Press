import { AuthorizationError } from './auth-error';
import { getAuthorizationContext, type AuthorizationContext } from './get-current-user';

export async function requireAuth(): Promise<AuthorizationContext> {
  const context = await getAuthorizationContext();
  if (!context) throw new AuthorizationError(401, 'Authentication required');
  return context;
}
