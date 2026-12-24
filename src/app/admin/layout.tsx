import * as React from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { requireOwner } from '@/lib/auth/require-owner';
import { buildNoIndexMetadata } from '@/lib/seo/site-config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildNoIndexMetadata('Admin Console', 'Authorized operations console.');

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const requestHeaders = await headers();
  const isLoginRoute = requestHeaders.get('x-bjp-admin-login') === '1';

  if (!isLoginRoute) {
    await requireOwner('/admin');
  }

  return <>{children}</>;
}
