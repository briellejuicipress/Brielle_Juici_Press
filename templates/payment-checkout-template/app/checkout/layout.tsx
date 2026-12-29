import * as React from 'react';
import type { Metadata } from 'next';
import { buildNoIndexMetadata } from '@/lib/seo/site-config';

export const metadata: Metadata = buildNoIndexMetadata(
  'Checkout',
  'Complete your BRIELLE JUICI PRESS delivery details and MTN Mobile Money payment.'
);

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
