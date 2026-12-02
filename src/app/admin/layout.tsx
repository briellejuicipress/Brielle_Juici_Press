import * as React from 'react';
import { redirect } from 'next/navigation';
import { AuthorizationError } from '@/lib/auth/auth-error';
import { requireAuth } from '@/lib/auth/require-auth';
import { hasAnyRole, STAFF_ROLES } from '@/lib/auth/roles';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  try {
    const context = await requireAuth();
    if (!context.role || !hasAnyRole(context.roles, STAFF_ROLES)) {
      redirect('/account?error=forbidden');
    }
  } catch (error) {
    if (error instanceof AuthorizationError) {
      redirect(error.status === 401 ? '/account?next=/admin' : '/account?error=forbidden');
    }
    throw error;
  }

  return <>{children}</>;
}
