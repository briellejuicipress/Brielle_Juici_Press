import 'server-only';
import { redirect } from 'next/navigation';
import { verifyAdminSession, type AuthorizationContext } from './get-current-user';
import type { ActiveAdminSession } from './admin-session';
import { safeRedirectPath } from './safe-redirect';

/**
 * Enforces the full single-owner + MFA (AAL2) + server-tracked session guarantee
 * before rendering any protected admin page or layout.
 */
export async function requireOwner(
  pathname = '/admin'
): Promise<{ context: AuthorizationContext; session: ActiveAdminSession }> {
  const nextPath = safeRedirectPath(pathname, '/admin');
  const verification = await verifyAdminSession({ touchActivity: true });

  if (verification.ok) {
    return { context: verification.context, session: verification.session };
  }

  switch (verification.reason) {
    case 'unconfigured':
      redirect('/admin/login?error=auth_unavailable');
    case 'owner_unprovisioned':
      redirect('/admin/login?reason=provisioning_required');
    case 'forbidden':
      redirect('/account?error=forbidden');
    case 'mfa_required': {
      const target = new URLSearchParams({
        step: verification.mfaEnrolled ? 'mfa' : 'mfa_enroll',
        next: nextPath,
      });
      redirect(`/admin/login?${target.toString()}`);
    }
    case 'idle_timeout':
    case 'session_expired':
    case 'revoked':
    case 'epoch_mismatch': {
      const target = new URLSearchParams({
        reason: verification.reason,
        next: nextPath,
      });
      redirect(`/admin/login?${target.toString()}`);
    }
    case 'unauthenticated':
    case 'session_missing':
    default: {
      const target = new URLSearchParams({ next: nextPath });
      redirect(`/admin/login?${target.toString()}`);
    }
  }
}
