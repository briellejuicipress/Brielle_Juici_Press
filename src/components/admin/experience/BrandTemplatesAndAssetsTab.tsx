'use client';

import * as React from 'react';
import {
  TemplateLibrarySection,
  type TemplateLibrarySectionProps,
} from './TemplateLibrarySection';
import {
  AssetLibrarySection,
  type AssetLibrarySectionProps,
} from './AssetLibrarySection';

interface BrandTemplatesAndAssetsTabProps
  extends TemplateLibrarySectionProps,
    AssetLibrarySectionProps {
  mode: 'templates' | 'assets';
}

export function BrandTemplatesAndAssetsTab({
  mode,
  templates,
  assets,
  assetUsages,
  onRefresh,
  onError,
  onNotice,
}: BrandTemplatesAndAssetsTabProps) {
  if (mode === 'templates') {
    return (
      <TemplateLibrarySection
        templates={templates}
        onRefresh={onRefresh}
        onError={onError}
        onNotice={onNotice}
      />
    );
  }

  return (
    <AssetLibrarySection
      assets={assets}
      assetUsages={assetUsages}
      onRefresh={onRefresh}
      onError={onError}
      onNotice={onNotice}
    />
  );
}
