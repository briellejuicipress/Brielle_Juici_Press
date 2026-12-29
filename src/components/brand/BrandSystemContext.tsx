'use client';

import * as React from 'react';
import { DEFAULT_BRAND_SETTINGS } from '@/lib/experience/defaults';
import { buildBrandCssVariables } from '@/lib/experience/brand-system';
import type { ExperienceBrandSettingsRecord } from '@/lib/experience/types';

interface BrandSystemContextValue {
  brand: ExperienceBrandSettingsRecord;
  cssVars: Record<string, string>;
}

const BrandSystemContext = React.createContext<BrandSystemContextValue>({
  brand: DEFAULT_BRAND_SETTINGS,
  cssVars: buildBrandCssVariables(DEFAULT_BRAND_SETTINGS),
});

export function BrandSystemProvider({
  children,
  initialBrand,
}: {
  children: React.ReactNode;
  initialBrand?: ExperienceBrandSettingsRecord;
}) {
  const brand = initialBrand ?? DEFAULT_BRAND_SETTINGS;
  const cssVars = React.useMemo(() => buildBrandCssVariables(brand), [brand]);

  const value = React.useMemo(() => ({ brand, cssVars }), [brand, cssVars]);

  return (
    <BrandSystemContext.Provider value={value}>{children}</BrandSystemContext.Provider>
  );
}

export function useBrandSystem(): BrandSystemContextValue {
  return React.useContext(BrandSystemContext);
}
