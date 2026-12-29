import * as React from 'react';
import type { Metadata } from 'next';
import { buildNoIndexMetadata } from '@/lib/seo/site-config';

export const metadata: Metadata = buildNoIndexMetadata(
  'My Orders',
  'Track your cold-pressed juice orders and delivery status.'
);

export default function OrdersLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
