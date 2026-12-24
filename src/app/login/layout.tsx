import * as React from 'react';
import type { Metadata } from 'next';
import { buildNoIndexMetadata } from '@/lib/seo/site-config';

export const metadata: Metadata = buildNoIndexMetadata(
  'Customer Sign In',
  'Sign in to access your BRIELLE JUICI PRESS account and order history.'
);

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
