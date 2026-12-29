import { redirect } from 'next/navigation';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { getConfiguredOwnerServer } from '@/lib/auth/owner';
import { isConfiguredOwnerUser } from '@/lib/auth/owner-policy';
import { getAuthorizationContext, verifyAdminSession } from '@/lib/auth/get-current-user';
import { ADMIN_ROLES, hasAnyRole } from '@/lib/auth/roles';
import { safeRedirectPath } from '@/lib/auth/safe-redirect';
import { AdminLoginView, type AdminLoginFactor } from './view';

export const dynamic = 'force-dynamic';

function resolveReasonNotice(reason: string | undefined): string | null {
  switch (reason) {
    case 'idle_timeout':
      return 'Your admin session timed out after 15 minutes of inactivity. Sign in again to continue.';
    case 'session_expired':
    case 'revoked':
    case 'epoch_mismatch':
      return 'Your admin session expired or was revoked after a security update. Sign in again.';
    case 'session_required':
      return 'Verify your credentials and authenticator code to start a new admin session.';
    case 'signed_out':
      return 'You have been signed out of the administrator console.';
    default:
      return null;
  }
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === 'string' ? params.next : undefined;
  const sanitizedNext = safeRedirectPath(rawNext, '/admin/dashboard');
  const redirectTarget =
    sanitizedNext.startsWith('/admin') && !sanitizedNext.startsWith('/admin/login')
      ? sanitizedNext
      : '/admin/dashboard';

  const existing = await verifyAdminSession({ touchActivity: false });
  if (existing.ok) {
    redirect(redirectTarget);
  }

  const ownerState = await getConfiguredOwnerServer();
  const ownerConfigured = ownerState.configured && !ownerState.mismatch;

  let initialStep: 'credentials' | 'mfa_verify' | 'mfa_enroll' = 'credentials';
  let initialFactors: AdminLoginFactor[] = [];

  if (ownerConfigured) {
    const context = await getAuthorizationContext();
    if (
      context &&
      isConfiguredOwnerUser(context.user.id, ownerState) &&
      hasAnyRole(context.roles, ADMIN_ROLES)
    ) {
      const supabase = await getSupabaseServerClient();
      const { data: factorsData } = supabase
        ? await supabase.auth.mfa.listFactors()
        : { data: null };

      initialFactors = (factorsData?.all ?? [])
        .filter((f) => f.status === 'verified' && (f.factor_type === 'totp' || f.factor_type === 'webauthn'))
        .map((f) => ({
          id: f.id,
          type: f.factor_type,
          friendlyName: f.friendly_name ?? 'Authenticator',
        }));

      initialStep = initialFactors.length > 0 ? 'mfa_verify' : 'mfa_enroll';
    }
  }

  const reason = typeof params.reason === 'string' ? params.reason : undefined;
  const errParam = typeof params.error === 'string' ? params.error : undefined;

  return (
    <AdminLoginView
      ownerConfigured={ownerConfigured}
      initialStep={initialStep}
      initialFactors={initialFactors}
      initialNotice={resolveReasonNotice(reason)}
      initialError={
        errParam === 'auth_unavailable'
          ? 'Authentication backend is temporarily unavailable.'
          : null
      }
      redirectTarget={redirectTarget}
    />
  );
}
