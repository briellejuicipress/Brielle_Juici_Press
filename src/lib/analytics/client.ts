import type { AnalyticsPayloadKind } from './contract';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { AnalyticsRange } from './types';

interface AnalyticsRpcResult {
  data: unknown;
  error: { message?: string } | null;
}

interface AnalyticsRpcClient {
  rpc: (name: string, args: Record<string, unknown>) => PromiseLike<AnalyticsRpcResult>;
}

export function getAnalyticsClient(): SupabaseClient | null {
  return createSupabaseAdminClient() as unknown as SupabaseClient | null;
}

export async function callAnalyticsRpc<T>(
  name: string,
  args: Record<string, unknown>,
  allowNullData = false
): Promise<T> {
  const client = getAnalyticsClient();
  if (!client) {
    throw new Error(`Analytics RPC ${name} is unavailable because the Supabase admin client is not configured.`);
  }

  const rpcClient = client as unknown as AnalyticsRpcClient;
  const { data, error } = await rpcClient.rpc(name, args);
  if (error) {
    throw new Error(`Analytics RPC ${name} failed: ${error.message ?? 'unknown error'}`);
  }
  if ((data === null || data === undefined) && !allowNullData) {
    throw new Error(`Analytics RPC ${name} returned no data.`);
  }
  return data as T;
}

export async function callAnalyticsRpcContract<T>(
  name: string,
  args: Record<string, unknown>,
  kind: AnalyticsPayloadKind
): Promise<T> {
  const { assertAnalyticsPayload } = await import('./contract');
  const data = await callAnalyticsRpc<unknown>(name, args);
  assertAnalyticsPayload(data, kind);
  return data as T;
}

export function basicRangeArgs(range: AnalyticsRange): Record<string, string> {
  return {
    p_from: range.from.toISOString(),
    p_to: range.to.toISOString(),
  };
}

export function rangeArgs(range: AnalyticsRange): Record<string, string> {
  return {
    ...basicRangeArgs(range),
    p_previous_from: range.previousFrom.toISOString(),
    p_previous_to: range.previousTo.toISOString(),
  };
}
