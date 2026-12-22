import 'server-only';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { Json } from '@/lib/supabase/database.types';
import type { PaymentEventAuditRecord } from './payment-types.ts';

function adminClient() {
  return createSupabaseAdminClient();
}

export async function recordPaymentAuditEvent(input: {
  paymentId?: string | null;
  orderId?: string | null;
  reference?: string | null;
  provider?: string;
  eventType: string;
  eventKey?: string | null;
  amountPesewas?: number | null;
  currency?: string | null;
  previousStatus?: string | null;
  newStatus?: string | null;
  providerStatus?: string | null;
  processingResult?: string | null;
  signatureMode?: string | null;
  keyId?: string | null;
  bodyHash?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  const supabase = adminClient();
  if (!supabase) return;

  await supabase.from('payment_events').insert({
    payment_id: input.paymentId ?? null,
    order_id: input.orderId ?? null,
    reference: input.reference ?? null,
    provider: input.provider ?? 'mtn_momo',
    event_type: input.eventType,
    event_key: input.eventKey ?? null,
    amount_pesewas: input.amountPesewas ?? null,
    currency: input.currency ?? null,
    previous_status: input.previousStatus ?? null,
    new_status: input.newStatus ?? null,
    provider_status: input.providerStatus ?? null,
    provider_event: input.eventType,
    event_timestamp: new Date().toISOString(),
    processing_result: input.processingResult ?? 'recorded',
    signature_mode: input.signatureMode ?? null,
    key_id: input.keyId ?? null,
    body_hash: input.bodyHash ?? null,
    details: (input.details ?? {}) as Json,
  });
}

export async function listPaymentEvents(options: {
  reference?: string | null;
  limit?: number;
} = {}): Promise<PaymentEventAuditRecord[]> {
  const supabase = adminClient();
  if (!supabase) return [];

  const limit = Math.min(100, Math.max(1, Math.floor(options.limit ?? 30)));
  let query = supabase
    .from('payment_events')
    .select(
      'id, payment_id, order_id, reference, provider, event_type, event_key, amount_pesewas, currency, previous_status, new_status, provider_status, processing_result, event_timestamp, created_at, details'
    )
    .order('created_at', { ascending: false })
    .limit(limit);

  if (options.reference) {
    query = query.eq('reference', options.reference);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    paymentId: row.payment_id,
    orderId: row.order_id,
    reference: row.reference,
    provider: row.provider,
    eventType: row.event_type,
    eventKey: row.event_key,
    amountPesewas: row.amount_pesewas,
    currency: row.currency,
    previousStatus: row.previous_status,
    newStatus: row.new_status,
    providerStatus: row.provider_status,
    processingResult: row.processing_result,
    eventTimestamp: row.event_timestamp,
    createdAt: row.created_at,
    details:
      row.details && typeof row.details === 'object' && !Array.isArray(row.details)
        ? (row.details as Record<string, unknown>)
        : {},
  }));
}
