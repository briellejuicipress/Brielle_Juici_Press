import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  canTransitionPayment,
  isSettledPaymentStatus,
  type PaymentRecord,
  type PaymentStatus,
} from './payment-types.ts';
import { isOnlinePaymentMethod } from './payment-validation.ts';

export class PaymentError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

interface PaymentRow {
  id: string;
  order_id: string;
  customer_id: string | null;
  reference: string;
  provider: string;
  provider_reference: string | null;
  provider_transaction_id: string | null;
  amount: number | string;
  amount_pesewas: number | string | null;
  currency: string;
  payment_method: string | null;
  channel: string | null;
  provider_code: string | null;
  status: string;
  provider_status: string | null;
  provider_event: string | null;
  gateway_response: string | null;
  fees_pesewas: number | string | null;
  mode: string | null;
  display_text: string | null;
  initialization: Record<string, unknown> | null;
  verification: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  attempt: number | string;
  initialized_at: string | null;
  verified_at: string | null;
  paid_at: string | null;
  reversed_at: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string | null;
  orders: {
    id: string;
    order_number: string;
    customer_id: string | null;
    total: number | string;
    currency: string;
    status: string;
    payment_status: string;
    contact_email: string | null;
    contact_phone: string | null;
  } | null;
}

export interface AuthoritativeOrder {
  id: string;
  orderNumber: string;
  customerId: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  total: string;
  currency: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  providerReference: string | null;
}

export interface TransitionInput {
  eventKey: string;
  eventType: string;
  reference: string;
  providerReference?: string | null;
  newStatus: PaymentStatus;
  providerStatus: string;
  amountPesewas: number;
  currency: 'GHS';
  verification?: Record<string, unknown>;
  paidAt?: string | null;
  occurredAt?: string;
  details?: Record<string, unknown>;
  signatureMode?: string | null;
  keyId?: string | null;
  bodyHash?: string | null;
}

export interface TransitionResult {
  applied: boolean;
  duplicate: boolean;
  stale: boolean;
  unmatched: boolean;
  previousStatus: string | null;
  newStatus: string | null;
  orderNumber: string | null;
}

const paymentSelect = [
  'id',
  'order_id',
  'customer_id',
  'reference',
  'provider',
  'provider_reference',
  'provider_transaction_id',
  'amount',
  'amount_pesewas',
  'currency',
  'payment_method',
  'channel',
  'provider_code',
  'status',
  'provider_status',
  'provider_event',
  'gateway_response',
  'fees_pesewas',
  'mode',
  'display_text',
  'initialization',
  'verification',
  'metadata',
  'attempt',
  'initialized_at',
  'verified_at',
  'paid_at',
  'reversed_at',
  'refunded_at',
  'created_at',
  'updated_at',
  'orders!inner(id,order_number,customer_id,total,currency,status,payment_status,contact_email,contact_phone)',
].join(',');

function client(): SupabaseClient {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) {
    throw new PaymentError('DATABASE_UNAVAILABLE', 'Payment database is unavailable', 503);
  }
  return supabase;
}

function numeric(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function mapPayment(row: PaymentRow): PaymentRecord {
  const order = row.orders;
  return {
    id: row.id,
    orderId: row.order_id,
    orderNumber: order?.order_number ?? '',
    customerId: row.customer_id,
    reference: row.reference,
    providerReference: row.provider_reference,
    providerTransactionId: row.provider_transaction_id,
    amountPesewas: numeric(row.amount_pesewas ?? numeric(row.amount) * 100),
    currency: row.currency,
    status: row.status as PaymentRecord['status'],
    paymentMethod: row.payment_method as PaymentRecord['paymentMethod'],
    channel: row.channel,
    providerCode: row.provider_code,
    providerStatus: row.provider_status,
    providerEvent: row.provider_event,
    gatewayResponse: row.gateway_response,
    feesPesewas: row.fees_pesewas === null ? null : numeric(row.fees_pesewas),
    mode: row.mode === 'live' ? 'live' : row.mode === 'test' ? 'test' : null,
    displayText: row.display_text,
    initialization: row.initialization,
    verification: row.verification,
    metadata: row.metadata,
    attempt: numeric(row.attempt),
    initializedAt: row.initialized_at,
    verifiedAt: row.verified_at,
    paidAt: row.paid_at,
    reversedAt: row.reversed_at,
    refundedAt: row.refunded_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    orderStatus: order?.status ?? '',
    orderPaymentStatus: order?.payment_status ?? '',
    orderTotal: numeric(order?.total),
  };
}

export async function getPaymentByReference(reference: string): Promise<PaymentRecord | null> {
  const { data, error } = await client()
    .from('payments')
    .select(paymentSelect)
    .eq('reference', reference)
    .maybeSingle();

  if (error) throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to load payment', 503);
  return data ? mapPayment(data as unknown as PaymentRow) : null;
}

export async function getPaymentByProviderReference(providerReference: string): Promise<PaymentRecord | null> {
  const { data, error } = await client()
    .from('payments')
    .select(paymentSelect)
    .eq('provider_transaction_id', providerReference)
    .maybeSingle();

  if (error) throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to load payment', 503);
  return data ? mapPayment(data as unknown as PaymentRow) : null;
}

export async function getPaymentByIdempotencyKey(idempotencyKey: string): Promise<PaymentRecord | null> {
  const { data, error } = await client()
    .from('payments')
    .select(paymentSelect)
    .eq('metadata->>idempotencyKey', idempotencyKey)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to load payment', 503);
  return data ? mapPayment(data as unknown as PaymentRow) : null;
}

export async function getPaymentForCustomer(
  reference: string,
  customerId: string,
  isStaff: boolean
): Promise<PaymentRecord | null> {
  const payment = await getPaymentByReference(reference);
  if (!payment) return null;
  if (isStaff || payment.customerId === customerId) return payment;
  return null;
}

export async function getAuthoritativeOrder(
  orderId: string,
  customerId: string | null
): Promise<AuthoritativeOrder | null> {
  const supabase = client();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId);
  let query = supabase
    .from('orders')
    .select('id,order_number,customer_id,contact_email,contact_phone,total,currency,status,payment_status');
  query = isUuid ? query.eq('id', orderId) : query.eq('order_number', orderId);
  if (customerId) query = query.eq('customer_id', customerId);

  const { data, error } = await query.maybeSingle();
  if (error) throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to load order', 503);
  if (!data) return null;

  const row = data as unknown as {
    id: string;
    order_number: string;
    customer_id: string | null;
    contact_email: string | null;
    contact_phone: string | null;
    total: number | string;
    currency: string;
    status: string;
    payment_status: string;
  };

  const { data: payments, error: paymentError } = await supabase
    .from('payments')
    .select('payment_method,provider_reference,status')
    .eq('order_id', row.id)
    .order('created_at', { ascending: true });

  if (paymentError) throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to load order payment', 503);

  const placeholder = (payments ?? []).find((entry) => {
    const status = (entry as { status?: string }).status;
    return !isSettledPaymentStatus(status);
  }) as { payment_method: string | null; provider_reference: string | null } | undefined;

  return {
    id: row.id,
    orderNumber: row.order_number,
    customerId: row.customer_id,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    total: String(row.total),
    currency: row.currency,
    status: row.status,
    paymentStatus: row.payment_status,
    paymentMethod: placeholder?.payment_method ?? null,
    providerReference: placeholder?.provider_reference ?? null,
  };
}

export interface PreparePaymentInput {
  order: AuthoritativeOrder;
  reference: string;
  amountPesewas: number;
  paymentMethod: string;
  channel: 'card' | 'mobile_money';
  providerCode: string | null;
  phone: string | null;
  mode: 'test' | 'live';
  idempotencyKey: string;
}

export async function preparePendingPayment(input: PreparePaymentInput): Promise<PaymentRecord> {
  const supabase = client();
  const { data: existing, error: lookupError } = await supabase
    .from('payments')
    .select(paymentSelect)
    .eq('order_id', input.order.id)
    .order('created_at', { ascending: true });

  if (lookupError) throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to load order payments', 503);

  const rows = (existing ?? []) as unknown as PaymentRow[];
  const settled = rows.find((row) => isSettledPaymentStatus(row.status));
  if (settled) {
    throw new PaymentError('PAYMENT_ALREADY_SETTLED', 'This order already has a settled payment', 409);
  }

  const reusable = rows.find(
    (row) => row.provider !== 'paystack' || ['pending', 'processing', 'failed', 'abandoned'].includes(row.status)
  );
  if (
    reusable?.payment_method &&
    reusable.payment_method !== input.paymentMethod &&
    isOnlinePaymentMethod(reusable.payment_method) &&
    isOnlinePaymentMethod(input.paymentMethod)
  ) {
    throw new PaymentError(
      'PAYMENT_METHOD_MISMATCH',
      'The selected payment method does not match this order',
      409
    );
  }

  const now = new Date().toISOString();
  const values = {
    order_id: input.order.id,
    customer_id: input.order.customerId,
    reference: input.reference,
    provider: 'paystack',
    provider_reference: input.reference,
    provider_transaction_id: null,
    amount: input.amountPesewas / 100,
    amount_pesewas: input.amountPesewas,
    order_total: input.amountPesewas / 100,
    currency: 'GHS',
    payment_method: input.paymentMethod,
    channel: input.channel,
    provider_code: input.providerCode,
    status: 'pending',
    provider_status: 'initialized',
    provider_event: null,
    gateway_response: null,
    fees_pesewas: null,
    mode: input.mode,
    phone: input.phone,
    display_text: null,
    initialization: null,
    verification: null,
    metadata: {
      orderId: input.order.id,
      orderNumber: input.order.orderNumber,
      brielleReference: input.reference,
      idempotencyKey: input.idempotencyKey,
      phone: input.phone,
      source: 'brielle-checkout',
    },
    attempt: numeric(reusable?.attempt) + 1,
    initialized_at: null,
    verified_at: null,
    reversed_at: null,
    refunded_at: null,
    paid_at: null,
    updated_at: now,
  };

  let row: PaymentRow;
  if (reusable) {
    const { data, error } = await supabase
      .from('payments')
      .update(values)
      .eq('id', reusable.id)
      .select(paymentSelect)
      .single();
    if (error) {
      if (error.message.includes('duplicate') || error.code === '23505') {
        throw new PaymentError('DUPLICATE_REFERENCE', 'Payment reference already exists', 409);
      }
      throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to prepare payment', 503);
    }
    row = data as unknown as PaymentRow;
  } else {
    const { data, error } = await supabase
      .from('payments')
      .insert({ ...values, created_at: now })
      .select(paymentSelect)
      .single();
    if (error) {
      if (error.message.includes('duplicate') || error.code === '23505') {
        throw new PaymentError('DUPLICATE_REFERENCE', 'Payment reference already exists', 409);
      }
      throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to create payment', 503);
    }
    row = data as unknown as PaymentRow;
  }

  await appendPaymentEvent({
    paymentId: row.id,
    orderId: input.order.id,
    reference: input.reference,
    eventType: 'payment.initialized',
    amountPesewas: input.amountPesewas,
    currency: 'GHS',
    previousStatus: reusable?.status ?? null,
    newStatus: 'pending',
    eventTimestamp: now,
    processingResult: 'recorded',
    details: { attempt: values.attempt, channel: input.channel, providerCode: input.providerCode },
  });

  return mapPayment(row);
}

export async function appendPaymentEvent(input: {
  paymentId: string;
  orderId: string;
  reference: string;
  eventType: string;
  amountPesewas?: number | null;
  currency?: string | null;
  previousStatus?: string | null;
  newStatus?: string | null;
  eventTimestamp?: string;
  processingResult: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const { error } = await client().from('payment_events').insert({
    payment_id: input.paymentId,
    order_id: input.orderId,
    reference: input.reference,
    event_type: input.eventType,
    amount_pesewas: input.amountPesewas ?? null,
    currency: input.currency ?? null,
    previous_status: input.previousStatus ?? null,
    new_status: input.newStatus ?? null,
    event_timestamp: input.eventTimestamp ?? new Date().toISOString(),
    processing_result: input.processingResult,
    details: input.details ?? {},
  });

  if (error) throw new PaymentError('AUDIT_WRITE_FAILED', 'Unable to record payment audit event', 503);
}

export async function recordProviderInitialization(input: {
  reference: string;
  eventType: 'payment.initialized.provider' | 'payment.authorization.requested';
  initialization: Record<string, unknown>;
  providerStatus: string;
  displayText?: string | null;
}): Promise<PaymentRecord> {
  const supabase = client();
  const { data, error } = await supabase
    .from('payments')
    .update({
      initialization: input.initialization,
      provider_status: input.providerStatus,
      display_text: input.displayText ?? null,
      initialized_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('reference', input.reference)
    .select(paymentSelect)
    .single();

  if (error || !data) throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to store initialization details', 503);

  const payment = mapPayment(data as unknown as PaymentRow);
  await appendPaymentEvent({
    paymentId: payment.id,
    orderId: payment.orderId,
    reference: payment.reference,
    eventType: input.eventType,
    amountPesewas: payment.amountPesewas,
    currency: payment.currency,
    previousStatus: payment.status,
    newStatus: payment.status,
    processingResult: 'recorded',
    details: { providerStatus: input.providerStatus },
  });

  return payment;
}

export async function applyPaymentTransition(input: TransitionInput): Promise<TransitionResult> {
  const { data, error } = await client().rpc('apply_payment_transition', {
    p_event_key: input.eventKey,
    p_event_type: input.eventType,
    p_reference: input.reference,
    p_provider_reference: input.providerReference ?? null,
    p_new_status: input.newStatus,
    p_provider_status: input.providerStatus,
    p_amount_pesewas: input.amountPesewas,
    p_currency: input.currency,
    p_verification: input.verification ?? {},
    p_paid_at: input.paidAt ?? null,
    p_occurred_at: input.occurredAt ?? new Date().toISOString(),
    p_details: input.details ?? {},
    p_signature_mode: input.signatureMode ?? null,
    p_key_id: input.keyId ?? null,
    p_body_hash: input.bodyHash ?? null,
  });

  if (error) {
    throw new PaymentError('TRANSITION_FAILED', 'Unable to record payment status transition', 503);
  }

  const result = (data ?? {}) as Record<string, unknown>;
  return {
    applied: Boolean(result.applied),
    duplicate: Boolean(result.duplicate),
    stale: Boolean(result.stale),
    unmatched: Boolean(result.unmatched),
    previousStatus: typeof result.previous_status === 'string' ? result.previous_status : null,
    newStatus: typeof result.new_status === 'string' ? result.new_status : null,
    orderNumber: typeof result.order_number === 'string' ? result.order_number : null,
  };
}

export async function recordWebhookIgnored(input: {
  eventKey: string;
  eventType: string;
  reference: string | null;
  bodyHash: string;
  signatureMode: string | null;
  keyId: string | null;
}): Promise<void> {
  const { error } = await client().from('payment_webhook_events').upsert(
    {
      event_key: input.eventKey.slice(0, 500),
      event_type: input.eventType.slice(0, 120),
      reference: input.reference,
      body_hash: input.bodyHash,
      signature_mode: input.signatureMode,
      key_id: input.keyId,
      processing_status: 'ignored',
      result: { reason: 'event-not-handled' },
      received_at: new Date().toISOString(),
      processed_at: new Date().toISOString(),
      attempts: 1,
    },
    { onConflict: 'event_key' }
  );

  if (error) throw new PaymentError('AUDIT_WRITE_FAILED', 'Unable to record ignored webhook', 503);
}

export async function recordRejectedWebhook(input: {
  eventKey: string;
  eventType: string;
  reference: string | null;
  bodyHash: string;
  reason: string;
  signatureMode: string | null;
  keyId: string | null;
}): Promise<void> {
  const { error } = await client().from('payment_webhook_events').upsert(
    {
      event_key: input.eventKey.slice(0, 500),
      event_type: input.eventType.slice(0, 120),
      reference: input.reference,
      body_hash: input.bodyHash,
      signature_mode: input.signatureMode,
      key_id: input.keyId,
      processing_status: 'rejected',
      result: { reason: input.reason },
      received_at: new Date().toISOString(),
      processed_at: new Date().toISOString(),
      attempts: 1,
    },
    { onConflict: 'event_key' }
  );

  if (error) throw new PaymentError('AUDIT_WRITE_FAILED', 'Unable to record webhook rejection', 503);
}

export async function listPaymentsForReconciliation(limit = 500): Promise<PaymentRecord[]> {
  const { data, error } = await client()
    .from('payments')
    .select(paymentSelect)
    .eq('provider', 'paystack')
    .not('reference', 'is', null)
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 1000));

  if (error) throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to load payments for reconciliation', 503);
  return ((data ?? []) as unknown as PaymentRow[]).map(mapPayment);
}

export async function createReconciliationFlag(input: {
  reference: string;
  orderId: string | null;
  flagType: string;
  severity: 'low' | 'medium' | 'high';
  expected: Record<string, unknown>;
  actual: Record<string, unknown>;
  detail: string;
}): Promise<boolean> {
  const { data: existing } = await client()
    .from('payment_reconciliation_flags')
    .select('id')
    .eq('reference', input.reference)
    .eq('flag_type', input.flagType)
    .eq('status', 'open')
    .maybeSingle();

  if (existing && typeof (existing as { id?: unknown }).id === 'number') {
    const { error } = await client()
      .from('payment_reconciliation_flags')
      .update({
        severity: input.severity,
        expected: input.expected,
        actual: input.actual,
        detail: input.detail,
      })
      .eq('id', (existing as { id: number }).id);
    if (error) throw new PaymentError('AUDIT_WRITE_FAILED', 'Unable to update reconciliation flag', 503);
    return false;
  }

  const { error } = await client().from('payment_reconciliation_flags').insert({
    reference: input.reference,
    order_id: input.orderId,
    flag_type: input.flagType,
    severity: input.severity,
    expected: input.expected,
    actual: input.actual,
    detail: input.detail,
    status: 'open',
    created_at: new Date().toISOString(),
  });

  if (error) throw new PaymentError('AUDIT_WRITE_FAILED', 'Unable to create reconciliation flag', 503);
  return true;
}

export async function resolveReconciliationFlag(
  id: number,
  status: 'resolved' | 'dismissed'
): Promise<ReconciliationFlagRecord | null> {
  const { data, error } = await client()
    .from('payment_reconciliation_flags')
    .update({ status })
    .eq('id', id)
    .select('id,reference,order_id,flag_type,severity,detail,status,created_at')
    .maybeSingle();

  if (error) throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to update reconciliation flag', 503);
  if (!data) return null;

  const row = data as Record<string, unknown>;
  return {
    id: numeric(row.id),
    reference: typeof row.reference === 'string' ? row.reference : null,
    orderId: typeof row.order_id === 'string' ? row.order_id : null,
    flagType: String(row.flag_type ?? ''),
    severity: row.severity === 'high' || row.severity === 'medium' ? row.severity : 'low',
    detail: typeof row.detail === 'string' ? row.detail : null,
    status: String(row.status ?? status),
    createdAt: String(row.created_at ?? ''),
  };
}

export interface ReconciliationFlagRecord {
  id: number;
  reference: string | null;
  orderId: string | null;
  flagType: string;
  severity: 'low' | 'medium' | 'high';
  detail: string | null;
  status: string;
  createdAt: string;
}

export async function listReconciliationFlags(limit = 50): Promise<ReconciliationFlagRecord[]> {
  const { data, error } = await client()
    .from('payment_reconciliation_flags')
    .select('id,reference,order_id,flag_type,severity,detail,status,created_at')
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 200));

  if (error) throw new PaymentError('DATABASE_UNAVAILABLE', 'Unable to load reconciliation flags', 503);

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    id: numeric(row.id),
    reference: typeof row.reference === 'string' ? row.reference : null,
    orderId: typeof row.order_id === 'string' ? row.order_id : null,
    flagType: String(row.flag_type ?? ''),
    severity: row.severity === 'high' || row.severity === 'medium' ? row.severity : 'low',
    detail: typeof row.detail === 'string' ? row.detail : null,
    status: String(row.status ?? 'open'),
    createdAt: String(row.created_at ?? ''),
  }));
}

export function transitionAllowed(from: string | null | undefined, to: PaymentStatus): boolean {
  return canTransitionPayment(from, to);
}
