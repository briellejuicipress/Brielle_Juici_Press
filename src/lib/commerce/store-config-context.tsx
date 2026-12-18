'use client';

import * as React from 'react';
import {
  DEFAULT_DELIVERY_FEE,
  DEFAULT_FREE_DELIVERY_THRESHOLD,
} from '@/lib/commerce/catalog-constants';

interface StoreConfig {
  deliveryFee: number;
  freeDeliveryThreshold: number;
}

const DEFAULT_CONFIG: StoreConfig = {
  deliveryFee: DEFAULT_DELIVERY_FEE,
  freeDeliveryThreshold: DEFAULT_FREE_DELIVERY_THRESHOLD,
};

const StoreConfigContext = React.createContext<StoreConfig>(DEFAULT_CONFIG);

function numberValue(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function StoreConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = React.useState<StoreConfig>(DEFAULT_CONFIG);

  React.useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        const response = await fetch('/api/store?key=bjp%3Aconfig', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = (await response.json()) as { value?: string | null };
        if (!data.value) return;
        const parsed = JSON.parse(data.value) as Record<string, unknown>;
        setConfig({
          deliveryFee: numberValue(parsed.deliveryFee, DEFAULT_CONFIG.deliveryFee),
          freeDeliveryThreshold: numberValue(
            parsed.freeDeliveryThreshold,
            DEFAULT_CONFIG.freeDeliveryThreshold
          ),
        });
      } catch {
        return;
      }
    })();

    return () => controller.abort();
  }, []);

  return <StoreConfigContext.Provider value={config}>{children}</StoreConfigContext.Provider>;
}

export function useStoreConfig(): StoreConfig {
  return React.useContext(StoreConfigContext);
}
