import { NextResponse } from 'next/server';
import { AuthorizationError } from '@/lib/auth/auth-error';
import { getAuthorizationContext, type AuthorizationContext } from '@/lib/auth/get-current-user';
import { hasPermission, type Permission } from '@/lib/auth/permissions';
import { hasAnyRole, type AppRole } from '@/lib/auth/roles';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { logError } from '@/lib/logging';

export interface ApiAuthorizationOptions {
  permission?: Permission;
  roles?: readonly AppRole[];
}

export type ApiAuthorization =
  | { ok: true; context: AuthorizationContext; userId: string; role: AppRole | null }
  | { ok: false; response: NextResponse };

function unavailableResponse(): NextResponse {
  return NextResponse.json(
    { error: 'Authentication service unavailable' },
    { status: 503 }
  );
}

export async function authorizeApi(options: ApiAuthorizationOptions = {}): Promise<ApiAuthorization> {
  if (!isSupabaseConfigured()) {
    return { ok: false, response: unavailableResponse() };
  }

  try {
    const context = await getAuthorizationContext();
    if (!context) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
      };
    }

    if (options.permission && !hasPermission(context.roles, options.permission)) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 }),
      };
    }

    if (options.roles && !(context.role && hasAnyRole(context.roles, options.roles))) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 }),
      };
    }

    return {
      ok: true,
      context,
      userId: context.user.id,
      role: context.role,
    };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return {
        ok: false,
        response: NextResponse.json({ error: error.message }, { status: error.status }),
      };
    }
    logError('Authorization check failed', error, { scope: 'api.authorization' });
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unable to verify authorization' }, { status: 500 }),
    };
  }
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AuthorizationError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  logError('API request failed', error, { scope: 'api' });
  return NextResponse.json({ error: 'Unable to complete request' }, { status: 500 });
}

export function forbiddenResponse(): NextResponse {
  return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
}
