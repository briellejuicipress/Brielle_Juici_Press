'use client';

import * as React from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import type { CustomerOrderSummary } from '@/lib/commerce/types';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

const EMPTY_SUMMARY: CustomerOrderSummary = {
  pending: 0,
  preparing: 0,
  outForDelivery: 0,
  delivered: 0,
  active: 0,
  total: 0,
};

interface SummaryState {
  summary: CustomerOrderSummary;
  loading: boolean;
  revision: number;
}

const INITIAL_STATE: SummaryState = {
  summary: EMPTY_SUMMARY,
  loading: false,
  revision: 0,
};

let state: SummaryState = INITIAL_STATE;
const listeners = new Set<() => void>();
let activeUserId: string | null = null;
let intervalId: number | null = null;
type OrderChannel = ReturnType<NonNullable<ReturnType<typeof getSupabaseBrowserClient>>['channel']>;
let channel: OrderChannel | null = null;

function update(patch: Partial<SummaryState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

async function refreshShared(): Promise<void> {
  const userId = activeUserId;
  if (!userId) return;

  const response = await fetch('/api/orders/summary', { cache: 'no-store' });
  if (!response.ok) throw new Error('Unable to load order updates');

  const data = (await response.json()) as { summary?: CustomerOrderSummary };
  if (activeUserId !== userId) return;
  update({ summary: data.summary ?? EMPTY_SUMMARY, revision: state.revision + 1 });
}

function stopShared(): void {
  if (intervalId !== null) {
    window.clearInterval(intervalId);
    intervalId = null;
  }
  if (channel) {
    const supabase = getSupabaseBrowserClient();
    if (supabase) void supabase.removeChannel(channel);
    channel = null;
  }
  activeUserId = null;
  update({ summary: EMPTY_SUMMARY, loading: false });
}

function startShared(userId: string): void {
  if (activeUserId === userId) return;
  stopShared();
  activeUserId = userId;
  update({ summary: EMPTY_SUMMARY, loading: true });

  void refreshShared()
    .catch(() => undefined)
    .finally(() => {
      if (activeUserId === userId) update({ loading: false });
    });

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    channel = supabase
      .channel(`customer-orders:${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `customer_id=eq.${userId}`,
        },
        () => {
          void refreshShared().catch(() => undefined);
        }
      )
      .subscribe();
  }

  intervalId = window.setInterval(() => {
    void refreshShared().catch(() => undefined);
  }, 10_000);
}

export function useCustomerOrderSummary() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const subscribe = React.useCallback(
    (callback: () => void) => {
      listeners.add(callback);
      if (userId) startShared(userId);
      return () => {
        listeners.delete(callback);
        if (listeners.size === 0) stopShared();
      };
    },
    [userId]
  );

  const snapshot = React.useCallback(() => state, []);
  const serverSnapshot = React.useCallback(() => INITIAL_STATE, []);
  const current = React.useSyncExternalStore(subscribe, snapshot, serverSnapshot);

  return {
    summary: userId ? current.summary : EMPTY_SUMMARY,
    loading: userId ? current.loading : false,
    refresh: refreshShared,
    revision: current.revision,
  };
}
