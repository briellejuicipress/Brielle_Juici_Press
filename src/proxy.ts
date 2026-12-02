import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { hasPermission } from '@/lib/auth/permissions';
import { getAdminRoutePermission, isAdminPath } from '@/lib/auth/route-permissions';
import { isMutationOriginAllowed } from '@/lib/security/origin';
import { buildContentSecurityPolicy } from '@/lib/security/csp';

function sentryIngestOrigin(): string | null {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN ?? process.env.SENTRY_DSN;
  if (!dsn) return null;

  try {
    const url = new URL(dsn);
    return `${url.protocol}//${url.host}`;
  } catch {
    return null;
  }
}

const sentryOrigin = sentryIngestOrigin();
const isDev = process.env.NODE_ENV === 'development';

export async function proxy(request: NextRequest) {
  const requestId = request.headers.get('x-request-id')?.trim() || globalThis.crypto.randomUUID();
  const nonce = Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(32))).toString('base64');
  const csp = buildContentSecurityPolicy({ nonce, sentryOrigin, isDev });

  request.headers.set('x-nonce', nonce);
  request.headers.set('Content-Security-Policy', csp);

  const respond = (response: NextResponse) => {
    response.headers.set('x-request-id', requestId);
    response.headers.set('Content-Security-Policy', csp);
    return response;
  };

  const { response, user, roles } = await updateSession(request);

  const { pathname } = request.nextUrl;
  if (!isAdminPath(pathname)) {
    if (pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      const isSignatureVerifiedWebhook = pathname === '/api/payments/webhook';
      const originAllowed = isMutationOriginAllowed({
        origin: request.headers.get('origin'),
        secFetchSite: request.headers.get('sec-fetch-site'),
        expectedOrigin: request.nextUrl.origin,
      });
      if (!isSignatureVerifiedWebhook && !originAllowed) {
        return respond(NextResponse.json({ error: 'Invalid request origin' }, { status: 403 }));
      }
    }
    return respond(response);
  }

  if (!isSupabaseConfigured()) {
    const url = request.nextUrl.clone();
    url.pathname = '/account';
    url.search = '';
    url.searchParams.set('error', 'auth_unavailable');
    return respond(NextResponse.redirect(url));
  }

  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = '/account';
    url.search = '';
    url.searchParams.set('next', pathname);
    return respond(NextResponse.redirect(url));
  }

  const requiredPermission = getAdminRoutePermission(pathname);
  if (!requiredPermission || roles.length === 0 || !hasPermission(roles, requiredPermission)) {
    const url = request.nextUrl.clone();
    url.pathname = '/account';
    url.search = '';
    url.searchParams.set('error', 'forbidden');
    return respond(NextResponse.redirect(url));
  }

  return respond(response);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|map)$).*)'],
};
