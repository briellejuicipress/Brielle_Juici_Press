'use client';

import * as React from 'react';
import { AuthProvider } from '@/lib/auth/auth-context';
import { StoreConfigProvider } from '@/lib/commerce/store-config-context';
import { MotionEngineProvider } from '@/components/motion/MotionEngineContext';
import { BrandSystemProvider } from '@/components/brand/BrandSystemContext';
import { SmoothScroll } from '@/components/motion/SmoothScroll';
import { BrielleAssistantLauncher } from '@/components/support/BrielleAssistantLauncher';
import { CustomerMobileNav } from '@/components/customer/CustomerMobileNav';
import { GoogleAnalyticsConsent } from '@/components/analytics/GoogleAnalyticsConsent';
import type { ExperienceBrandSettingsRecord } from '@/lib/experience/types';

export function Providers({
  children,
  cspNonce,
  brandSettings,
}: {
  children: React.ReactNode;
  cspNonce?: string;
  brandSettings?: ExperienceBrandSettingsRecord;
}) {
  return (
    <AuthProvider>
      <StoreConfigProvider>
        <BrandSystemProvider initialBrand={brandSettings}>
          <MotionEngineProvider>
            <SmoothScroll />
            {children}
            <GoogleAnalyticsConsent cspNonce={cspNonce} />
            <BrielleAssistantLauncher />
            <CustomerMobileNav />
          </MotionEngineProvider>
        </BrandSystemProvider>
      </StoreConfigProvider>
    </AuthProvider>
  );
}
