import 'server-only';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { Database, Json } from '@/lib/supabase/database.types';
import { recordPaymentAuditEvent } from './payment-audit.ts';
import {
  isActivePaymentStatus,
  isSettledPaymentStatus,
  normalizePaymentStatus,
  toLifecycleState,
} from './payment-state-machine.ts';
import type {
  PaymentEnvironmentMode,
  PaymentRecord,
  ReconciliationFlagRecord,
  StoredPaymentMode,
} from './payment-types.ts';
import { ghsToPesewas, maskPhoneForDisplay } from './payment-validation.ts';

type PaymentRow = Database['public']['Tables']['payments']['Row'] & {
  orders?: { order_number?: string | null; total?: number | string | null; currency?: string | null } | null;
};

export class PaymentError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'PaymentError';
    this.code = code;
    this.status = status;
  }
}

export interface OrderForPayment {
  id: string;
  orderNumber: string;
  customerId: string | null;
  customerEmail: string;
  customerPhone: string;
  orderStatus: string;
  orderPaymentStatus: string;
  amountPesewas: number;
  currency: string;
}

export interface PreparedPayment {
  payment: PaymentRecord;
  reused: boolean;
  requiresProviderInit: boolean;
}

export interface TransitionResult {
  applied: boolean;
  duplicate: boolean;
  unmatched: boolean;
  stale: boolean;
  previousStatus: string | null;
  newStatus: string | null;
  orderNumber: string | null;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function adminClient() {
  const client = createSupabaseAdminClient();
  if (!client) {
    throw new PaymentError('DATABASE_UNAVAILABLE', 'Payment ledger database is unavailable', 503);
  }
  return client;
}

function asMode(value: string | null | undefined): StoredPaymentMode | null {
  if (value === 'sandbox' || value === 'production' || value === 'test' || value === 'live') {
    return value;
  }
  return null;
}

function mapPayment(row: PaymentRow): PaymentRecord {
  const amountPesewas =
    typeof row.amount_pesewas === 'number'
      ? row.amount_pesewas
      : ghsToPesewas(row.amount ?? 0);
  const orderTotalPesewas =
    row.order_total !== null && row.order_total !== undefined
      ? ghsToPesewas(row.order_total)
      : row.orders?.total !== null && row.orders?.total !== undefined
      ? ghsToPesewas(row.orders.total)
      : null;

  const status = normalizePaymentStatus(row.status) ?? 'unknown';
  const rawPhone = row.customer_phone_number ?? row.phone ?? null;

  return {
    id: row.id,
    orderId: row.order_id,
    orderNumber: row.orders?.order_number ?? '',
    customerId: row.customer_id,
    reference: row.reference,
    providerReference: row.provider_reference,
    externalTransactionId: row.external_transaction_id,
    financialTransactionId: row.financial_transaction_id,
    provider: row.provider,
    mode: asMode(row.mode),
    channel: row.channel,
    method: row.payment_method,
    status,
    lifecycleState: toLifecycleState(status),
    providerStatus: row.provider_status,
    providerEvent: row.provider_event,
    gatewayResponse: row.gateway_response,
    displayText: row.display_text,
    failureReason: row.failure_reason,
    amountPesewas,
    orderTotalPesewas,
    feesPesewas: row.fees_pesewas,
    currency: row.currency,
    customerPhoneNumber: rawPhone,
    maskedPhoneNumber: maskPhoneForDisplay(rawPhone),
    providerTransactionId: row.provider_transaction_id,
    attempt: row.attempt,
    initiatedAt: row.initiated_at,
    initializedAt: row.initialized_at,
    completedAt: row.completed_at,
    paidAt: row.paid_at,
    lastVerifiedAt: row.last_verified_at,
    verifiedAt: row.verified_at,
    reversedAt: row.reversed_at,
    refundedAt: row.refunded_at,
    lastCheckedAt: row.last_checked_at,
    nextCheckAt: row.next_check_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function loadOrderForPayment(
  orderId: string,
  actorUserId: string,
  isStaff: boolean
): Promise<OrderForPayment> {
  if (!UUID_PATTERN.test(orderId)) {
    throw new PaymentError('INVALID_ORDER_ID', 'Order ID must be a valid UUID', 400);
  }

  const supabase = adminClient();
  const { data: order, error } = await supabase
    .from('orders')
    .select(
      'id, order_number, customer_id, contact_email, contact_phone, status, payment_status, total, currency'
    )
    .eq('id', orderId)
    .maybeSingle();

  if (error) {
    throw new PaymentError('ORDER_LOOKUP_FAILED', 'Unable to look up order for payment', 503);
  }
  if (!order) {
    throw new PaymentError('ORDER_NOT_FOUND', 'Order not found', 404);
  }
  if (!isStaff && order.customer_id !== actorUserId) {
    throw new PaymentError('FORBIDDEN', 'You cannot initiate payment for another customer order', 403);
  }
  if (order.status === 'cancelled') {
    throw new PaymentError('ORDER_CANCELLED', 'Cancelled orders cannot be paid', 409);
  }
  if (order.payment_status === 'paid') {
    throw new PaymentError('ALREADY_PAID', 'This order has already been paid', 409);
  }

  const amountPesewas = ghsToPesewas(order.total);
  if (amountPesewas <= 0) {
    throw new PaymentError('INVALID_AMOUNT', 'Order total must be greater than zero', 400);
  }

  const { data: latestMethodRow } = await supabase
    .from('payments')
    .select('payment_method, provider')
    .eq('order_id', order.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latestMethodRow?.payment_method === 'cod' || latestMethodRow?.provider === 'cod') {
    throw new PaymentError(
      'INVALID_PAYMENT_METHOD',
      'Cash on Delivery orders are settled upon rider arrival and do not trigger MTN MoMo charges.',
      400
    );
  }

  return {
    id: order.id,
    orderNumber: order.order_number,
    customerId: order.customer_id,
    customerEmail: order.contact_email ?? '',
    customerPhone: order.contact_phone,
    orderStatus: order.status,
    orderPaymentStatus: order.payment_status,
    amountPesewas,
    currency: (order.currency || 'GHS').toUpperCase(),
  };
}

export async function preparePendingPayment(input: {
  order: OrderForPayment;
  reference: string;
  externalTransactionId: string;
  mode: PaymentEnvironmentMode;
  gatewayCurrency: string;
  payerMsisdn: string;
  idempotencyKey: string;
}): Promise<PreparedPayment> {
  const supabase = adminClient();
  const { data: existingRows, error } = await supabase
    .from('payments')
    .select('*, orders(order_number, total, currency)')
    .eq('order_id', input.order.id)
    .order('created_at', { ascending: false });

  if (error) {
    throw new PaymentError('PAYMENT_LOOKUP_FAILED', 'Unable to inspect order payment state', 503);
  }

  const rows = (existingRows ?? []) as PaymentRow[];

  const settled = rows.find((row) => isSettledPaymentStatus(row.status));
  if (settled) {
    throw new PaymentError('ALREADY_PAID', 'This order has already been paid', 409);
  }

  const byIdempotencyKey = rows.find((row) => {
    const init = row.initialization as Record<string, unknown> | null;
    return init && init.idempotencyKey === input.idempotencyKey;
  });
  if (byIdempotencyKey) {
    const mapped = mapPayment(byIdempotencyKey);
    return {
      payment: mapped,
      reused: true,
      requiresProviderInit:
        mapped.status === 'created' ||
        (mapped.status === 'initiating' && !mapped.initiatedAt),
    };
  }

  const activeRequestRow = rows.find((row) => {
    const isSentToProvider = Boolean(
      row.initiated_at ||
        row.initialized_at ||
        (row.provider === 'mtn_momo' && UUID_PATTERN.test(row.reference))
    );
    return isSentToProvider && isActivePaymentStatus(row.status);
  });

  if (activeRequestRow) {
    throw new PaymentError(
      'PAYMENT_IN_PROGRESS',
      'An MTN Mobile Money payment prompt is already awaiting approval for this order. Check your handset or verify status before retrying.',
      409
    );
  }

  const uninitializedPlaceholder = rows.find(
    (row) =>
      row.status === 'pending' &&
      !row.initiated_at &&
      !row.initialized_at &&
      !UUID_PATTERN.test(row.reference) &&
      (row.provider_reference === null || row.provider_reference.startsWith('brielle-'))
  );

  const maxAttempt = rows.reduce((max, row) => Math.max(max, Number(row.attempt ?? 0)), 0);
  const nowIso = new Date().toISOString();
  const amountGhs = Number((input.order.amountPesewas / 100).toFixed(2));
  const initPayload = {
    idempotencyKey: input.idempotencyKey,
    gatewayCurrency: input.gatewayCurrency,
    orderCurrency: input.order.currency,
    orderTotalPesewas: input.order.amountPesewas,
  };

  if (uninitializedPlaceholder) {
    const { data: updated, error: updateError } = await supabase
      .from('payments')
      .update({
        reference: input.reference,
        provider_reference: input.reference,
        external_transaction_id: input.externalTransactionId,
        provider: 'mtn_momo',
        mode: input.mode,
        channel: 'mobile_money',
        payment_method: 'mtn_momo',
        status: 'initiating',
        provider_status: 'INITIATING',
        amount: amountGhs,
        amount_pesewas: input.order.amountPesewas,
        order_total: amountGhs,
        currency: input.gatewayCurrency,
        phone: input.payerMsisdn,
        customer_phone_number: input.payerMsisdn,
        attempt: maxAttempt + 1,
        initiated_at: nowIso,
        initialized_at: nowIso,
        initialization: initPayload as Json,
        failure_reason: null,
        display_text: 'Sending MTN Mobile Money prompt to your handset...',
        updated_at: nowIso,
      })
      .eq('id', uninitializedPlaceholder.id)
      .select('*, orders(order_number, total, currency)')
      .single();

    if (updateError || !updated) {
      throw new PaymentError('PAYMENT_PREP_FAILED', 'Unable to prepare payment attempt', 503);
    }

    const mapped = mapPayment(updated as PaymentRow);
    await recordPaymentAuditEvent({
      paymentId: mapped.id,
      orderId: mapped.orderId,
      reference: mapped.reference,
      provider: 'mtn_momo',
      eventType: 'mtn.attempt.created',
      amountPesewas: mapped.amountPesewas,
      currency: mapped.currency,
      previousStatus: 'created',
      newStatus: 'initiating',
      providerStatus: 'INITIATING',
      processingResult: 'prepared',
      details: { attempt: mapped.attempt, externalTransactionId: input.externalTransactionId },
    });

    return { payment: mapped, reused: false, requiresProviderInit: true };
  }

  const { data: inserted, error: insertError } = await supabase
    .from('payments')
    .insert({
      order_id: input.order.id,
      customer_id: input.order.customerId,
      reference: input.reference,
      provider_reference: input.reference,
      external_transaction_id: input.externalTransactionId,
      provider: 'mtn_momo',
      mode: input.mode,
      channel: 'mobile_money',
      payment_method: 'mtn_momo',
      status: 'initiating',
      provider_status: 'INITIATING',
      amount: amountGhs,
      amount_pesewas: input.order.amountPesewas,
      order_total: amountGhs,
      currency: input.gatewayCurrency,
      phone: input.payerMsisdn,
      customer_phone_number: input.payerMsisdn,
      attempt: maxAttempt + 1,
      initiated_at: nowIso,
      initialized_at: nowIso,
      initialization: initPayload as Json,
      display_text: 'Sending MTN Mobile Money prompt to your handset...',
    })
    .select('*, orders(order_number, total, currency)')
    .single();

  if (insertError || !inserted) {
    throw new PaymentError('PAYMENT_CREATE_FAILED', 'Unable to create payment attempt record', 503);
  }

  if (input.order.orderPaymentStatus === 'failed') {
    await supabase
      .from('orders')
      .update({ payment_status: 'pending', updated_at: nowIso })
      .eq('id', input.order.id)
      .neq('payment_status', 'paid');
  }

  const mapped = mapPayment(inserted as PaymentRow);
  await recordPaymentAuditEvent({
    paymentId: mapped.id,
    orderId: mapped.orderId,
    reference: mapped.reference,
    provider: 'mtn_momo',
    eventType: 'mtn.attempt.created',
    amountPesewas: mapped.amountPesewas,
    currency: mapped.currency,
    previousStatus: 'created',
    newStatus: 'initiating',
    providerStatus: 'INITIATING',
    processingResult: 'prepared',
    details: { attempt: mapped.attempt, externalTransactionId: input.externalTransactionId },
  });

  return { payment: mapped, reused: false, requiresProviderInit: true };
}

export async function recordProviderInitializationAccepted(input: {
  reference: string;
  externalId: string;
  environment: string;
  callbackUrlUsed: boolean;
}): Promise<PaymentRecord> {
  const supabase = adminClient();
  const nowIso = new Date().toISOString();
  const nextCheckIso = new Date(Date.now() + 8_000).toISOString();
  const displayText = 'Check your phone and approve the MTN Mobile Money payment request.';

  const { data: current } = await supabase
    .from('payments')
    .select('id, order_id, initialization, amount_pesewas, currency, status')
    .eq('reference', input.reference)
    .single();

  const existingInit =
    current?.initialization && typeof current.initialization === 'object' && !Array.isArray(current.initialization)
      ? (current.initialization as Record<string, unknown>)
      : {};

  const { data: updated, error } = await supabase
    .from('payments')
    .update({
      status: 'pending',
      provider_status: 'PENDING',
      provider_event: 'mtn.request_to_pay.accepted',
      display_text: displayText,
      gateway_response: 'RequestToPay accepted for wallet authorization (HTTP 202)',
      last_checked_at: nowIso,
      next_check_at: nextCheckIso,
      initialization: {
        ...existingInit,
        externalId: input.externalId,
        targetEnvironment: input.environment,
        callbackUrlUsed: input.callbackUrlUsed,
        acceptedAt: nowIso,
      } as Json,
      updated_at: nowIso,
    })
    .eq('reference', input.reference)
    .select('*, orders(order_number, total, currency)')
    .single();

  if (error || !updated) {
    throw new PaymentError('PAYMENT_UPDATE_FAILED', 'Unable to record MTN MoMo request acceptance', 503);
  }

  const mapped = mapPayment(updated as PaymentRow);
  await recordPaymentAuditEvent({
    paymentId: mapped.id,
    orderId: mapped.orderId,
    reference: mapped.reference,
    provider: 'mtn_momo',
    eventType: 'mtn.request_to_pay.accepted',
    amountPesewas: mapped.amountPesewas,
    currency: mapped.currency,
    previousStatus: current?.status ?? 'initiating',
    newStatus: 'pending',
    providerStatus: 'PENDING',
    processingResult: 'accepted_pending_approval',
    details: { externalId: input.externalId, targetEnvironment: input.environment },
  });

  return mapped;
}

export async function recordProviderInitializationFailure(input: {
  reference: string;
  code: string;
  message: string;
  ambiguous: boolean;
}): Promise<PaymentRecord | null> {
  const supabase = adminClient();
  const nowIso = new Date().toISOString();
  const nextStatus = input.ambiguous ? 'unknown' : 'failed';

  const { data: current } = await supabase
    .from('payments')
    .select('id, order_id, status, amount_pesewas, currency')
    .eq('reference', input.reference)
    .maybeSingle();

  if (!current || isSettledPaymentStatus(current.status)) {
    return null;
  }

  const { data: updated, error } = await supabase
    .from('payments')
    .update({
      status: nextStatus,
      provider_status: input.code,
      failure_reason: input.message,
      gateway_response: input.message,
      display_text: input.ambiguous
        ? 'Network timeout reaching MTN Mobile Money. Checking transaction status before retry.'
        : input.message,
      last_checked_at: nowIso,
      next_check_at: input.ambiguous ? new Date(Date.now() + 15_000).toISOString() : null,
      updated_at: nowIso,
    })
    .eq('id', current.id)
    .select('*, orders(order_number, total, currency)')
    .single();

  if (error || !updated) return null;

  const mapped = mapPayment(updated as PaymentRow);
  await recordPaymentAuditEvent({
    paymentId: mapped.id,
    orderId: mapped.orderId,
    reference: mapped.reference,
    provider: 'mtn_momo',
    eventType: input.ambiguous ? 'mtn.request_to_pay.timeout' : 'mtn.request_to_pay.rejected',
    amountPesewas: mapped.amountPesewas,
    currency: mapped.currency,
    previousStatus: current.status,
    newStatus: nextStatus,
    providerStatus: input.code,
    processingResult: input.ambiguous ? 'requires_status_check' : 'failed_initiation',
    details: { code: input.code, message: input.message },
  });

  if (!input.ambiguous) {
    await supabase
      .from('orders')
      .update({ payment_status: 'failed', updated_at: nowIso })
      .eq('id', mapped.orderId)
      .neq('payment_status', 'paid');
  }

  return mapped;
}

export async function getPaymentByReference(reference: string): Promise<PaymentRecord | null> {
  const supabase = adminClient();
  const { data, error } = await supabase
    .from('payments')
    .select('*, orders(order_number, total, currency)')
    .eq('reference', reference)
    .maybeSingle();

  if (error) {
    throw new PaymentError('PAYMENT_LOOKUP_FAILED', 'Unable to look up payment record', 503);
  }
  return data ? mapPayment(data as PaymentRow) : null;
}

export async function getPaymentByExternalId(externalId: string): Promise<PaymentRecord | null> {
  const supabase = adminClient();
  const { data, error } = await supabase
    .from('payments')
    .select('*, orders(order_number, total, currency)')
    .eq('external_transaction_id', externalId)
    .maybeSingle();

  if (error) {
    throw new PaymentError('PAYMENT_LOOKUP_FAILED', 'Unable to look up payment by externalId', 503);
  }
  return data ? mapPayment(data as PaymentRow) : null;
}

export async function getPaymentForCustomer(
  reference: string,
  userId: string,
  isStaff: boolean
): Promise<PaymentRecord | null> {
  const payment = await getPaymentByReference(reference);
  if (!payment) return null;
  if (!isStaff && payment.customerId !== userId) {
    throw new PaymentError('FORBIDDEN', 'You do not have permission to view this payment', 403);
  }
  return payment;
}

export async function touchPendingVerificationProbe(
  reference: string,
  providerStatus: string,
  verificationPayload: Record<string, unknown>
): Promise<PaymentRecord | null> {
  const supabase = adminClient();
  const nowIso = new Date().toISOString();
  const nextCheckIso = new Date(Date.now() + 10_000).toISOString();

  const { data, error } = await supabase
    .from('payments')
    .update({
      provider_status: providerStatus,
      verification: verificationPayload as Json,
      last_checked_at: nowIso,
      last_verified_at: nowIso,
      next_check_at: nextCheckIso,
      updated_at: nowIso,
    })
    .eq('reference', reference)
    .in('status', ['initiating', 'pending', 'processing', 'unknown'])
    .select('*, orders(order_number, total, currency)')
    .maybeSingle();

  if (error) return null;
  return data ? mapPayment(data as PaymentRow) : null;
}

export async function applyPaymentTransition(params: {
  eventKey: string;
  eventType: string;
  reference: string;
  newStatus: string;
  providerReference?: string | null;
  providerStatus?: string | null;
  amountPesewas?: number | null;
  currency?: string | null;
  paidAt?: string | null;
  occurredAt?: string | null;
  signatureMode?: string | null;
  keyId?: string | null;
  bodyHash?: string | null;
  verification?: Record<string, unknown> | null;
  details?: Record<string, unknown>;
}): Promise<TransitionResult> {
  const supabase = adminClient();
  const { data, error } = await supabase.rpc('apply_payment_transition', {
    p_event_key: params.eventKey,
    p_event_type: params.eventType,
    p_reference: params.reference,
    p_new_status: params.newStatus,
    p_provider_reference: params.providerReference ?? undefined,
    p_provider_status: params.providerStatus ?? undefined,
    p_amount_pesewas: params.amountPesewas ?? undefined,
    p_currency: params.currency ?? undefined,
    p_paid_at: params.paidAt ?? undefined,
    p_occurred_at: params.occurredAt ?? undefined,
    p_signature_mode: params.signatureMode ?? undefined,
    p_key_id: params.keyId ?? undefined,
    p_body_hash: params.bodyHash ?? undefined,
    p_verification: (params.verification ?? undefined) as Json | undefined,
    p_details: (params.details ?? {}) as Json,
  });

  if (error) {
    throw new PaymentError(
      'TRANSITION_FAILED',
      `Unable to record payment transition: ${error.message}`,
      503
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  return {
    applied: Boolean(row?.applied),
    duplicate: Boolean(row?.duplicate),
    unmatched: Boolean(row?.unmatched),
    stale: Boolean(row?.stale),
    previousStatus: row?.previous_status ?? null,
    newStatus: row?.new_status ?? null,
    orderNumber: row?.order_number ?? null,
  };
}

export async function createReconciliationFlag(flag: {
  reference?: string | null;
  orderId?: string | null;
  flagType: string;
  severity: 'low' | 'medium' | 'high';
  detail: string;
  expected?: Record<string, unknown>;
  actual?: Record<string, unknown>;
}): Promise<void> {
  const supabase = adminClient();
  const { error } = await supabase.from('payment_reconciliation_flags').insert({
    reference: flag.reference ?? null,
    order_id: flag.orderId ?? null,
    flag_type: flag.flagType,
    severity: flag.severity,
    detail: flag.detail,
    expected: (flag.expected ?? {}) as Json,
    actual: (flag.actual ?? {}) as Json,
    status: 'open',
  });

  if (error) {
    throw new PaymentError('FLAG_CREATE_FAILED', 'Unable to record reconciliation flag', 503);
  }
}

export async function listPaymentsForReconciliation(limit = 40): Promise<PaymentRecord[]> {
  const supabase = adminClient();
  const { data, error } = await supabase
    .from('payments')
    .select('*, orders(order_number, total, currency)')
    .eq('provider', 'mtn_momo')
    .in('status', ['initiating', 'pending', 'processing', 'unknown', 'requires_reconciliation'])
    .order('created_at', { ascending: true })
    .limit(Math.min(100, Math.max(1, limit)));

  if (error) {
    throw new PaymentError('RECONCILE_LIST_FAILED', 'Unable to load payments for reconciliation', 503);
  }
  return ((data ?? []) as PaymentRow[]).map(mapPayment);
}

export async function listPaymentsForAdmin(options: {
  status?: string | null;
  search?: string | null;
  provider?: string | null;
  limit?: number;
} = {}): Promise<PaymentRecord[]> {
  const supabase = adminClient();
  let query = supabase
    .from('payments')
    .select('*, orders(order_number, total, currency)')
    .order('created_at', { ascending: false })
    .limit(Math.min(200, Math.max(1, options.limit ?? 100)));

  if (options.status && options.status !== 'all') {
    query = query.eq('status', options.status);
  }
  if (options.provider && options.provider !== 'all') {
    query = query.eq('provider', options.provider);
  }

  const { data, error } = await query;
  if (error) {
    throw new PaymentError('ADMIN_LIST_FAILED', 'Unable to load payment records', 503);
  }

  const mapped = ((data ?? []) as PaymentRow[]).map(mapPayment);
  const needle = options.search?.trim().toLowerCase() ?? '';
  if (!needle) return mapped;

  return mapped.filter((payment) => {
    const haystack = [
      payment.id,
      payment.reference,
      payment.providerReference ?? '',
      payment.externalTransactionId ?? '',
      payment.financialTransactionId ?? '',
      payment.orderNumber,
      payment.maskedPhoneNumber ?? '',
      payment.provider,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });
}

export async function listReconciliationFlags(): Promise<ReconciliationFlagRecord[]> {
  const supabase = adminClient();
  const { data, error } = await supabase
    .from('payment_reconciliation_flags')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    throw new PaymentError('FLAG_LIST_FAILED', 'Unable to load reconciliation flags', 503);
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    reference: row.reference,
    orderId: row.order_id,
    flagType: row.flag_type,
    severity: row.severity as ReconciliationFlagRecord['severity'],
    detail: row.detail,
    expected:
      row.expected && typeof row.expected === 'object' && !Array.isArray(row.expected)
        ? (row.expected as Record<string, unknown>)
        : {},
    actual:
      row.actual && typeof row.actual === 'object' && !Array.isArray(row.actual)
        ? (row.actual as Record<string, unknown>)
        : {},
    status: row.status as ReconciliationFlagRecord['status'],
    resolution: row.resolution,
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
  }));
}

export async function resolveReconciliationFlag(params: {
  flagId: number;
  status: 'investigating' | 'resolved' | 'false_positive';
  resolution: string;
  actorId: string;
}): Promise<ReconciliationFlagRecord> {
  const reason = params.resolution.trim();
  if (reason.length < 5) {
    throw new PaymentError(
      'REASON_REQUIRED',
      'A clear administrative audit reason (at least 5 characters) is required when updating a reconciliation flag.',
      400
    );
  }

  const supabase = adminClient();
  const { data, error } = await supabase
    .from('payment_reconciliation_flags')
    .update({
      status: params.status,
      resolution: reason,
      resolved_by: params.actorId,
      resolved_at: params.status === 'investigating' ? null : new Date().toISOString(),
    })
    .eq('id', params.flagId)
    .select('*')
    .single();

  if (error || !data) {
    throw new PaymentError('FLAG_UPDATE_FAILED', 'Unable to update reconciliation flag', 404);
  }

  await recordPaymentAuditEvent({
    orderId: data.order_id,
    reference: data.reference,
    provider: 'mtn_momo',
    eventType: 'reconciliation.flag_reviewed',
    processingResult: params.status,
    keyId: params.actorId,
    details: {
      flagId: data.id,
      flagType: data.flag_type,
      reviewStatus: params.status,
      reason,
      note: 'Administrative flag review does not override MTN transaction settlement status.',
    },
  });

  return {
    id: data.id,
    reference: data.reference,
    orderId: data.order_id,
    flagType: data.flag_type,
    severity: data.severity as ReconciliationFlagRecord['severity'],
    detail: data.detail,
    expected:
      data.expected && typeof data.expected === 'object' && !Array.isArray(data.expected)
        ? (data.expected as Record<string, unknown>)
        : {},
    actual:
      data.actual && typeof data.actual === 'object' && !Array.isArray(data.actual)
        ? (data.actual as Record<string, unknown>)
        : {},
    status: data.status as ReconciliationFlagRecord['status'],
    resolution: data.resolution,
    resolvedAt: data.resolved_at,
    createdAt: data.created_at,
  };
}
