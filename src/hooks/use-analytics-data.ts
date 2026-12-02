'use client';

import * as React from 'react';

export function useAnalyticsData<T>(url: string, deps: unknown[] = []) {
  const [data, setData] = React.useState<T | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [attempt, setAttempt] = React.useState(0);
  const depsKey = JSON.stringify(deps);

  const refresh = React.useCallback(() => setAttempt((value) => value + 1), []);

  React.useEffect(() => {
    const controller = new AbortController();

    Promise.resolve()
      .then(() => {
        if (controller.signal.aborted) return;
        setLoading(true);
        setError(null);
      })
      .then(() =>
        fetch(url, {
          signal: controller.signal,
          credentials: 'same-origin',
          cache: 'no-store',
        })
      )
      .then(async (response) => {
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const body = payload as { error?: unknown } | null;
          const message =
            body && typeof body.error === 'string'
              ? body.error
              : `Unable to load data (${response.status})`;
          throw new Error(message);
        }
        return payload as T;
      })
      .then((payload) => {
        if (!controller.signal.aborted) setData(payload);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setData(null);
        setError(cause instanceof Error ? cause.message : 'Unable to load data');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [url, depsKey, attempt]);

  return { data, error, loading, refresh };
}
