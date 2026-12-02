'use client';

import * as React from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { AuthProvider } from '@/lib/auth/auth-context';
import { StoreConfigProvider } from '@/lib/commerce/store-config-context';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      forcedTheme="dark"
      disableTransitionOnChange
    >
      <AuthProvider>
        <StoreConfigProvider>{children}</StoreConfigProvider>
      </AuthProvider>
    </NextThemesProvider>
  );
}
