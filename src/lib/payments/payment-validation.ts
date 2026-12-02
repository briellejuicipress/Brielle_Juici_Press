import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import {
  ONLINE_PAYMENT_METHODS,
  PAYSTACK_MOBILE_MONEY_PROVIDERS,
  normalizePaymentStatus,
  type ExpectedPayment,
  type MobileMoneyMethod,
  type PaymentStatus,
  type PaystackMode,
  type ProviderTransaction,
  type VerificationOutcome,
} from './payment-types.ts';

export const MAX_TRANSACTION_PESEWAS = 100_000_00;

export function ghsToPesewas(value: string | number): number {
  let text: string;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) throw new Error('Invalid GHS amount');
    text = value.toFixed(2);
  } else {
    text = value.trim();
  }

  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) throw new Error('Invalid GHS amount');

  const [whole, fraction = ''] = text.split('.');
  const pesewas = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(pesewas) || pesewas < 0) throw new Error('Invalid GHS amount');
  return pesewas;
}

export function pesewasToGhs(pesewas: number): string {
  if (!Number.isSafeInteger(pesewas) || pesewas < 0) throw new Error('Invalid pesewas amount');
  return `${Math.floor(pesewas / 100)}.${String(pesewas % 100).padStart(2, '0')}`;
}

export function normalizeGhanaPhone(input: string | null | undefined): string | null {
  if (!input) return null;
  const digits = input.replace(/\D/g, '');
  let local: string;
  if (digits.startsWith('233') && digits.length === 12) local = `0${digits.slice(3)}`;
  else if (digits.startsWith('00233') && digits.length === 14) local = `0${digits.slice(5)}`;
  else if (digits.length === 10 && digits.startsWith('0')) local = digits;
  else return null;

  if (!/^0[1-9]\d{8}$/.test(local)) return null;
  return local;
}

export function isMobileMoneyMethod(method: string): method is MobileMoneyMethod {
  return Object.prototype.hasOwnProperty.call(PAYSTACK_MOBILE_MONEY_PROVIDERS, method);
}

export function resolvePaystackProviderCode(method: string): string | null {
  return isMobileMoneyMethod(method) ? PAYSTACK_MOBILE_MONEY_PROVIDERS[method] : null;
}

export function createPaymentReference(orderNumber: string): string {
  const safeOrder = orderNumber.replace(/[^A-Za-z0-9]/g, '').slice(-16).toLowerCase();
  const entropy = randomBytes(8).toString('hex');
  return `brl-${safeOrder}-${entropy}`;
}

export function computeWebhookEventKey(event: string, data: Record<string, unknown>): string {
  const id = typeof data.id === 'string' || typeof data.id === 'number' ? String(data.id) : '';
  const reference = typeof data.reference === 'string' ? data.reference : '';
  const status = typeof data.status === 'string' ? data.status : '';
  const amount = typeof data.amount === 'number' ? data.amount : String(data.amount ?? '');
  const currency = typeof data.currency === 'string' ? data.currency : '';
  return `${event}|${id}|${reference}|${status}|${amount}|${currency}`.slice(0, 500);
}

export function unmatchedWebhookEventKey(bodyHash: string): string {
  return `unmatched:${bodyHash}`.slice(0, 500);
}

const referenceSchema = z.string().trim().regex(/^[A-Za-z0-9._=-]{6,100}$/);

export const initializePaymentSchema = z
  .object({
    orderId: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9_-]+$/),
    channel: z.enum(['card', 'mobile_money']),
    mobileProvider: z.enum(['mtn_momo', 'telecel_cash', 'at_money']).optional(),
    phone: z.string().trim().max(30).optional(),
    idempotencyKey: z.string().trim().min(8).max(100).regex(/^[A-Za-z0-9_-]+$/),
  })
  .strict();

export const verifyPaymentQuerySchema = z
  .object({
    reference: referenceSchema,
  })
  .strict();

export const statusRouteSchema = z
  .object({
    reference: referenceSchema,
  })
  .strict();

const providerDataSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    reference: z.string().optional(),
    status: z.string().optional(),
    amount: z.union([z.number(), z.string()]).optional(),
    currency: z.string().optional(),
    domain: z.string().optional(),
    channel: z.string().optional(),
    gateway_response: z.string().nullable().optional(),
    paid_at: z.string().nullable().optional(),
    transaction_date: z.string().nullable().optional(),
    fees: z.number().nullable().optional(),
    metadata: z.record(z.string(), z.unknown()).nullable().optional(),
    authorization: z.record(z.string(), z.unknown()).nullable().optional(),
    customer: z.record(z.string(), z.unknown()).nullable().optional(),
    display_text: z.string().nullable().optional(),
  })
  .passthrough();

export const webhookEnvelopeSchema = z
  .object({
    event: z.string().trim().min(1).max(120),
    data: providerDataSchema,
  })
  .passthrough();

const FORBIDDEN_CLIENT_MONEY_FIELDS = [
  'amount',
  'amountPesewas',
  'total',
  'currency',
  'payment_status',
  'paymentStatus',
  'status',
  'paid_at',
  'paidAt',
  'fees',
] as const;

export function rejectClientSuppliedMoneyFields(body: unknown): string[] {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return [];
  const record = body as Record<string, unknown>;
  return FORBIDDEN_CLIENT_MONEY_FIELDS.filter((field) => Object.prototype.hasOwnProperty.call(record, field));
}

function providerStatusToPaymentStatus(status: string): PaymentStatus | null {
  switch (status.toLowerCase()) {
    case 'success':
      return 'successful';
    case 'failed':
    case 'timeout':
      return 'failed';
    case 'abandoned':
      return 'abandoned';
    case 'reversed':
      return 'reversed';
    case 'pending':
    case 'ongoing':
    case 'processing':
    case 'queued':
    case 'pay_offline':
      return 'processing';
    default:
      return null;
  }
}

function metadataMatches(metadata: Record<string, unknown> | null | undefined, expected: ExpectedPayment): boolean {
  if (!metadata) return false;
  return metadata.brielleReference === expected.reference && metadata.orderId === expected.orderId;
}

export function verifyProviderTransaction(
  expected: ExpectedPayment,
  transaction: ProviderTransaction
): VerificationOutcome {
  const raw = transaction.raw;
  const providerAmount = raw.amount ?? transaction.amount;
  const providerCurrency = raw.currency ?? transaction.currency;
  const providerReference = raw.reference ?? transaction.reference;
  const providerStatus = raw.status ?? transaction.status;
  const metadata = (raw.metadata ?? transaction.metadata) as Record<string, unknown> | null | undefined;

  if (
    typeof providerAmount !== 'number' ||
    typeof providerCurrency !== 'string' ||
    typeof providerReference !== 'string' ||
    typeof providerStatus !== 'string'
  ) {
    return { ok: false, reason: 'MISSING_FIELD' };
  }

  if (providerReference !== expected.reference) return { ok: false, reason: 'REFERENCE_MISMATCH' };
  if (providerAmount !== expected.amountPesewas) return { ok: false, reason: 'AMOUNT_MISMATCH' };
  if (providerCurrency.toUpperCase() !== expected.currency) return { ok: false, reason: 'CURRENCY_MISMATCH' };

  const domain = typeof raw.domain === 'string' ? raw.domain : transaction.domain;
  if (!domain || domain !== expected.mode) return { ok: false, reason: 'MODE_MISMATCH' };

  if (!metadataMatches(metadata, expected)) return { ok: false, reason: 'METADATA_MISMATCH' };

  const paymentStatus = providerStatusToPaymentStatus(providerStatus);
  if (!paymentStatus) return { ok: false, reason: 'UNKNOWN_STATUS' };
  if (paymentStatus !== 'successful') return { ok: false, reason: 'UNSUCCESSFUL' };

  const paidAt =
    (typeof raw.paid_at === 'string' ? raw.paid_at : null) ??
    (typeof raw.transaction_date === 'string' ? raw.transaction_date : null) ??
    transaction.paidAt ??
    transaction.transactionDate ??
    null;

  return {
    ok: true,
    status: paymentStatus,
    providerStatus,
    paidAt,
    gatewayResponse: typeof raw.gateway_response === 'string' ? raw.gateway_response : null,
    providerReference,
  };
}

export function providerStatusToState(status: string): PaymentStatus | null {
  return providerStatusToPaymentStatus(status);
}

export function deriveEventState(
  currentStatus: string | null | undefined,
  event: string,
  transaction: ProviderTransaction
): { status: PaymentStatus | null; reason?: string } {
  const current = normalizePaymentStatus(currentStatus);

  if (event === 'refund.processed' || event === 'charge.dispute.create') {
    return { status: 'refunded' };
  }

  if (event !== 'charge.success') return { status: null, reason: 'UNSUPPORTED_EVENT' };
  if (current === 'successful' || current === 'reversed' || current === 'refunded') {
    return { status: null, reason: 'ALREADY_SETTLED' };
  }
  return { status: providerStatusToState(transaction.status) };
}

export function isOnlinePaymentMethod(method: string): boolean {
  return (ONLINE_PAYMENT_METHODS as readonly string[]).includes(method);
}

export function assertPaymentMode(mode: string | undefined): PaystackMode {
  return mode === 'live' ? 'live' : 'test';
}
