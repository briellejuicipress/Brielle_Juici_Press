import * as React from 'react';
import type { Metadata } from 'next';
import { buildNoIndexMetadata } from '@/lib/seo/site-config';

export const metadata: Metadata = buildNoIndexMetadata(
  'My Account',
  'Manage your BRIELLE JUICI PRESS profile, saved Accra delivery addresses, and security settings.'
);

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
