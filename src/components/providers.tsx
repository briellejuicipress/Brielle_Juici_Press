'use client';

import * as React from 'react';
import { AuthProvider } from '@/lib/auth/auth-context';
import { StoreConfigProvider } from '@/lib/commerce/store-config-context';
import { SmoothScroll } from '@/components/motion/SmoothScroll';
import { BrielleAssistantLauncher } from '@/components/support/BrielleAssistantLauncher';
import { CustomerMobileNav } from '@/components/customer/CustomerMobileNav';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <StoreConfigProvider>
        <SmoothScroll />
        {children}
        <BrielleAssistantLauncher />
        <CustomerMobileNav />
      </StoreConfigProvider>
    </AuthProvider>
  );
}
