'use client';

import * as React from 'react';
import { AuthProvider } from '@/lib/auth/auth-context';
import { StoreConfigProvider } from '@/lib/commerce/store-config-context';
import { SmoothScroll } from '@/components/motion/SmoothScroll';
import { BrielleAssistantLauncher } from '@/components/support/BrielleAssistantLauncher';
import { CustomerMobileNav } from '@/components/customer/CustomerMobileNav';
import { GoogleAnalyticsConsent } from '@/components/analytics/GoogleAnalyticsConsent';

export function Providers({
  children,
  cspNonce,
}: {
  children: React.ReactNode;
  cspNonce?: string;
}) {
  return (
    <AuthProvider>
      <StoreConfigProvider>
        <SmoothScroll />
        {children}
        <GoogleAnalyticsConsent cspNonce={cspNonce} />
        <BrielleAssistantLauncher />
        <CustomerMobileNav />
      </StoreConfigProvider>
    </AuthProvider>
  );
}
