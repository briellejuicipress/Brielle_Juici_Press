import * as React from 'react';
import type { Metadata } from 'next';
import { buildNoIndexMetadata } from '@/lib/seo/site-config';

export const metadata: Metadata = buildNoIndexMetadata(
  'Account Verification',
  'Authentication and password management.'
);

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
