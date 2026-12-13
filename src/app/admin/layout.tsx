import * as React from 'react';
import { headers } from 'next/headers';
import { requireOwner } from '@/lib/auth/require-owner';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const requestHeaders = await headers();
  const isLoginRoute = requestHeaders.get('x-bjp-admin-login') === '1';

  if (!isLoginRoute) {
    await requireOwner('/admin');
  }

  return <>{children}</>;
}
