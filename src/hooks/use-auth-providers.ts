'use client';

import * as React from 'react';
import {
  DEFAULT_UNCONFIGURED_AUTH_STATUS,
  type AuthProvidersStatus,
} from '@/lib/auth/oauth-providers';

let cachedStatus: AuthProvidersStatus | null = null;
let inflightPromise: Promise<AuthProvidersStatus> | null = null;

export async function getAuthProvidersStatus(): Promise<AuthProvidersStatus> {
  if (cachedStatus) return cachedStatus;
  if (!inflightPromise) {
    inflightPromise = fetch('/api/auth/providers', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) return DEFAULT_UNCONFIGURED_AUTH_STATUS;
        const data = (await response.json()) as AuthProvidersStatus;
        cachedStatus = data;
        return data;
      })
      .catch(() => DEFAULT_UNCONFIGURED_AUTH_STATUS)
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

export function useAuthProviders() {
  const [status, setStatus] = React.useState<AuthProvidersStatus>(
    () => cachedStatus ?? DEFAULT_UNCONFIGURED_AUTH_STATUS
  );
  const [loading, setLoading] = React.useState<boolean>(() => cachedStatus === null);

  React.useEffect(() => {
    if (cachedStatus !== null) return;
    let active = true;

    void getAuthProvidersStatus().then((result) => {
      if (!active) return;
      setStatus(result);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  return { status, loading };
}
