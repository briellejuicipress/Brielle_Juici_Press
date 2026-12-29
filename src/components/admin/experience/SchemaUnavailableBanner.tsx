'use client';

import * as React from 'react';
import { AlertTriangle } from 'lucide-react';

interface SchemaUnavailableBannerProps {
  visible: boolean;
  moduleName: string;
  migrationHint?: string;
}

/**
 * Explicit unavailable/development notice rendered whenever an Experience or Brand
 * database schema or table dependency is missing or unreachable in the active environment.
 */
export function SchemaUnavailableBanner({
  visible,
  moduleName,
  migrationHint = '0028–0036',
}: SchemaUnavailableBannerProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-100"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="font-bold text-white">
          {moduleName} — Database Schema Unavailable
        </p>
        <p className="text-amber-100/90">
          Required Supabase migrations (<code className="font-mono">{migrationHint}</code>) are not applied on this environment yet. Shown values represent safe read-only fallbacks; database persistence and live publishing remain unavailable until migrations are provisioned.
        </p>
      </div>
    </div>
  );
}
