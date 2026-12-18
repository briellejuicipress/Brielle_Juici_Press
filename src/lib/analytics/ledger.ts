import { basicRangeArgs, callAnalyticsRpc, callAnalyticsRpcContract } from './client';
import type {
  AnalyticsRange,
  CreateLedgerEntryInput,
  LedgerAnalytics,
  UpdateLedgerEntryInput,
} from './types';

export async function getAnalyticsLedger(
  range: AnalyticsRange,
  limit = 100,
  offset = 0
): Promise<LedgerAnalytics> {
  return callAnalyticsRpcContract<LedgerAnalytics>('analytics_ledger', {
    ...basicRangeArgs(range),
    p_limit: limit,
    p_offset: offset,
  }, 'ledger');
}

export async function createLedgerEntry(input: CreateLedgerEntryInput): Promise<string> {
  const id = await callAnalyticsRpc<unknown>('record_financial_entry', {
    p_type: input.type,
    p_category: input.category,
    p_description: input.description,
    p_amount: input.amount,
    p_reference: input.reference ?? null,
    p_occurred_at: input.occurredAt ?? null,
    p_actor_id: input.actorId,
    p_metadata: input.metadata ?? {},
  });
  if (typeof id !== 'string' || id.length === 0) {
    throw new Error('record_financial_entry did not return a ledger entry id.');
  }
  return id;
}

export async function updateLedgerEntry(input: UpdateLedgerEntryInput): Promise<boolean> {
  const updated = await callAnalyticsRpc<unknown>(
    'update_financial_entry',
    {
      p_id: input.id,
      p_type: input.type,
      p_category: input.category,
      p_description: input.description,
      p_amount: input.amount,
      p_reference: input.reference ?? null,
      p_occurred_at: input.occurredAt ?? null,
      p_actor_id: input.actorId,
      p_metadata: input.metadata ?? {},
    },
    true
  );
  return Boolean(updated);
}

export async function deleteLedgerEntry(id: string, actorId: string): Promise<boolean> {
  const deleted = await callAnalyticsRpc<unknown>(
    'delete_financial_entry',
    {
      p_id: id,
      p_actor_id: actorId,
    },
    true
  );
  return Boolean(deleted);
}

export async function deleteLedgerEntries(ids: string[], actorId: string): Promise<number> {
  const deletedCount = await callAnalyticsRpc<unknown>(
    'delete_financial_entries',
    {
      p_ids: ids,
      p_actor_id: actorId,
    },
    true
  );
  const count = Number(deletedCount);
  return Number.isFinite(count) ? count : 0;
}
