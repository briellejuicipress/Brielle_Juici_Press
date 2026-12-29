'use client';

import * as React from 'react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminErrorBanner } from '@/components/analytics/AdminChartPrimitives';
import { SchemaUnavailableBanner } from '@/components/admin/experience/SchemaUnavailableBanner';
import { BrandTemplatesAndAssetsTab } from '@/components/admin/experience/BrandTemplatesAndAssetsTab';
import { Layers, Loader2 } from 'lucide-react';
import type { ExperienceTemplateRecord } from '@/lib/experience/types';

export default function TemplateLibraryView() {
  const [templates, setTemplates] = React.useState<ExperienceTemplateRecord[]>([]);
  const [schemaReady, setSchemaReady] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/experience/templates', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load templates');
        return (await res.json()) as {
          templates?: ExperienceTemplateRecord[];
          schemaReady?: boolean;
        };
      })
      .then((body) => {
        if (cancelled) return;
        setSchemaReady(body.schemaReady !== false);
        setTemplates(Array.isArray(body.templates) ? body.templates : []);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load templates.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const loadTemplates = React.useCallback(async () => {
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  return (
    <AdminPageShell placeholder="Search templates...">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#d9f99d]">
              <Layers className="h-3 w-3" />
              Brand Management &amp; Reusable Blueprints
            </div>
            <h1 className="mt-2 font-serif text-2xl font-bold text-white sm:text-3xl">
              Template Library
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-neutral-400 sm:text-sm">
              Reusable BRIELLE page, hero, promotional banner, campaign, product showcase, and social layout blueprints synced with Landing Page Studio, Homepage Studio, and Page Manager.
            </p>
          </div>

          <AdminErrorBanner message={error} onRetry={loadTemplates} />

          {notice && (
            <div className="rounded-xl border border-[#84cc16]/35 bg-[#84cc16]/10 px-3.5 py-2.5 text-xs text-[#d9f99d]">
              {notice}
            </div>
          )}

          <SchemaUnavailableBanner
            visible={!loading && !schemaReady}
            moduleName="Template Library"
            migrationHint="0028, 0034 & 0038"
          />

          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-16 text-xs text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading template blueprints...
            </div>
          ) : (
            <BrandTemplatesAndAssetsTab
              mode="templates"
              templates={templates}
              assets={[]}
              assetUsages={{}}
              onRefresh={loadTemplates}
              onError={setError}
              onNotice={setNotice}
            />
          )}
        </div>
      </div>
    </AdminPageShell>
  );
}
