import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_ROLES, hasAnyRole } from '@/lib/auth/roles';
import { hasPermission } from '@/lib/auth/permissions';
import {
  getAdminRoutePermission,
  isAdminLoginPath,
  isProtectedAdminPath,
} from '@/lib/auth/route-permissions';
import { updateSession } from '@/lib/supabase/middleware';
import { ADMIN_SESSION_COOKIE_NAME } from '@/lib/auth/admin-session-policy';
import { buildContentSecurityPolicy } from '@/lib/security/csp';
import { isMutationOriginAllowed } from '@/lib/security/origin';

function resolveSentryOrigin(): string | null {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN ?? process.env.SENTRY_DSN;
  if (!dsn) return null;
  try {
    return new URL(dsn).origin;
  } catch {
    return null;
  }
}

function resolveExpectedRequestOrigin(request: NextRequest): string {
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '').split(',')[0]?.trim();
  if (host && /^[A-Za-z0-9.\[\]:-]+$/.test(host) && !host.includes('@')) {
    const protoHeader = (request.headers.get('x-forwarded-proto') ?? '').split(',')[0]?.trim().toLowerCase();
    const protocol = protoHeader === 'https' || protoHeader === 'http' ? `${protoHeader}:` : request.nextUrl.protocol;
    try {
      return new URL(`${protocol}//${host}`).origin;
    } catch {
      return request.nextUrl.origin;
    }
  }
  return request.nextUrl.origin;
}

function applySecurityHeaders(
  response: NextResponse,
  csp: string,
  requestId: string,
  noStore = false,
  noIndex = false
): NextResponse {
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('x-request-id', requestId);
  if (noStore) {
    response.headers.set('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    response.headers.set('Pragma', 'no-cache');
  }
  if (noIndex) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

function redirectToAdminLogin(
  request: NextRequest,
  params: Record<string, string>,
  csp: string,
  requestId: string
): NextResponse {
  const target = new URL('/admin/login', request.url);
  for (const [key, value] of Object.entries(params)) {
    if (value) target.searchParams.set(key, value);
  }
  const response = NextResponse.redirect(target);
  if (params.reason === 'idle_timeout' || params.reason === 'session_expired' || params.reason === 'revoked' || params.reason === 'epoch_mismatch') {
    response.cookies.set(ADMIN_SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 0,
    });
  }
  return applySecurityHeaders(response, csp, requestId, true, true);
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const requestId = request.headers.get('x-request-id')?.trim() || crypto.randomUUID();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete('x-bjp-admin-login');
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('x-request-id', requestId);

  const pathname = request.nextUrl.pathname;
  if (isAdminLoginPath(pathname)) {
    requestHeaders.set('x-bjp-admin-login', '1');
  }

  const csp = buildContentSecurityPolicy({
    nonce,
    isDev: process.env.NODE_ENV === 'development',
    sentryOrigin: resolveSentryOrigin(),
    gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
  });
  requestHeaders.set('Content-Security-Policy', csp);

  const session = await updateSession(request, requestHeaders);
  const requiresNoStore =
    isProtectedAdminPath(pathname) ||
    isAdminLoginPath(pathname) ||
    pathname === '/account' ||
    pathname === '/login' ||
    pathname.startsWith('/api/admin') ||
    pathname.startsWith('/api/auth');

  const requiresNoIndex =
    requiresNoStore ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/orders') ||
    pathname.startsWith('/auth') ||
    pathname.startsWith('/api');

  const isApiMutation =
    pathname.startsWith('/api/') &&
    !pathname.startsWith('/api/payments/mtn/callback') &&
    !pathname.startsWith('/api/cron/experience-automation') &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method.toUpperCase());

  if (
    isApiMutation &&
    !isMutationOriginAllowed({
      origin: request.headers.get('origin'),
      secFetchSite: request.headers.get('sec-fetch-site'),
      expectedOrigin: resolveExpectedRequestOrigin(request),
    })
  ) {
    return applySecurityHeaders(
      NextResponse.json({ error: 'Invalid request origin' }, { status: 403 }),
      csp,
      requestId,
      true,
      true
    );
  }

  if (isAdminLoginPath(pathname)) {
    return applySecurityHeaders(session.response, csp, requestId, true, true);
  }

  if (!isProtectedAdminPath(pathname)) {
    return applySecurityHeaders(session.response, csp, requestId, requiresNoStore, requiresNoIndex);
  }

  if (!session.isConfigured) {
    return redirectToAdminLogin(request, { error: 'auth_unavailable' }, csp, requestId);
  }

  if (!session.user) {
    return redirectToAdminLogin(
      request,
      { next: `${pathname}${request.nextUrl.search}` },
      csp,
      requestId
    );
  }

  if (!session.ownerConfigured) {
    return redirectToAdminLogin(request, { reason: 'provisioning_required' }, csp, requestId);
  }

  if (session.profileStatus !== 'active') {
    const accountUrl = new URL('/account', request.url);
    accountUrl.searchParams.set('error', 'account_inactive');
    return applySecurityHeaders(NextResponse.redirect(accountUrl), csp, requestId, true, true);
  }

  if (!session.isOwner || !hasAnyRole(session.roles, ADMIN_ROLES)) {
    const forbiddenUrl = new URL('/account', request.url);
    forbiddenUrl.searchParams.set('error', 'forbidden');
    return applySecurityHeaders(NextResponse.redirect(forbiddenUrl), csp, requestId, true, true);
  }

  if (!session.mfaVerified) {
    return redirectToAdminLogin(
      request,
      { step: 'mfa', next: `${pathname}${request.nextUrl.search}` },
      csp,
      requestId
    );
  }

  if (session.adminSessionReason !== 'ok') {
    return redirectToAdminLogin(
      request,
      {
        reason: session.adminSessionReason === 'session_missing' ? 'session_required' : session.adminSessionReason,
        next: `${pathname}${request.nextUrl.search}`,
      },
      csp,
      requestId
    );
  }

  const requiredPermission = getAdminRoutePermission(pathname);
  if (requiredPermission && !hasPermission(session.roles, requiredPermission)) {
    const forbiddenUrl = new URL('/account', request.url);
    forbiddenUrl.searchParams.set('error', 'forbidden');
    return applySecurityHeaders(NextResponse.redirect(forbiddenUrl), csp, requestId, true, true);
  }

  if (session.refreshedAdminToken && session.adminSessionExpiresAtMs) {
    session.response.cookies.set(ADMIN_SESSION_COOKIE_NAME, session.refreshedAdminToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      expires: new Date(session.adminSessionExpiresAtMs),
    });
  }

  return applySecurityHeaders(session.response, csp, requestId, true, true);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|logo\\.png|robots\\.txt|sitemap\\.xml|llms\\.txt|manifest\\.webmanifest|opengraph-image|twitter-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|map|woff|woff2|xml|txt|webmanifest)$).*)',
  ],
};
