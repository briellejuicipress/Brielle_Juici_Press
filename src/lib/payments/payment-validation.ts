import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  mapMtnStatusToDbStatus,
  resolveMtnFailureMapping,
  type PaymentStatus,
} from './payment-state-machine.ts';
import type {
  ExpectedPayment,
  ProviderTransactionStatusResponse,
} from './payment-types.ts';

const MONEY_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;
const GHANA_SUBSCRIBER_PATTERN = /^(?:2[0345678]|5[0345679])\d{7}$/;

export function ghsToPesewas(value: number | string): number {
  const normalized =
    typeof value === 'number'
      ? Number.isFinite(value)
        ? value.toFixed(2)
        : ''
      : String(value).trim();

  if (!MONEY_PATTERN.test(normalized)) {
    throw new Error('Amount must be a non-negative number with at most two decimal places');
  }

  const [wholePart, fractionPart = ''] = normalized.split('.');
  const pesewas = Number(wholePart) * 100 + Number(fractionPart.padEnd(2, '0'));
  if (!Number.isSafeInteger(pesewas) || pesewas < 0) {
    throw new Error('Amount exceeds safe monetary precision');
  }
  return pesewas;
}

export function mtnAmountToPesewas(value: number | string): number {
  return ghsToPesewas(value);
}

export function pesewasToGhs(pesewas: number): string {
  if (!Number.isSafeInteger(pesewas) || pesewas < 0) {
    throw new Error('Pesewas must be a non-negative integer');
  }
  const whole = Math.floor(pesewas / 100);
  const fraction = String(pesewas % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
}

export function pesewasToMtnAmount(pesewas: number): string {
  if (!Number.isSafeInteger(pesewas) || pesewas <= 0) {
    throw new Error('Payment amount in pesewas must be a positive integer');
  }
  return pesewasToGhs(pesewas);
}

function extractGhanaSubscriberDigits(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[\s().-]/g, '');
  let subscriber = '';

  if (cleaned.startsWith('+233')) {
    subscriber = cleaned.slice(4);
  } else if (cleaned.startsWith('00233')) {
    subscriber = cleaned.slice(5);
  } else if (cleaned.startsWith('233')) {
    subscriber = cleaned.slice(3);
  } else if (cleaned.startsWith('0')) {
    subscriber = cleaned.slice(1);
  } else {
    return null;
  }

  return GHANA_SUBSCRIBER_PATTERN.test(subscriber) ? subscriber : null;
}

export function normalizeGhanaMsisdn(phone: string | null | undefined): string | null {
  const subscriber = extractGhanaSubscriberDigits(phone);
  return subscriber ? `233${subscriber}` : null;
}

export function normalizeGhanaPhone(phone: string | null | undefined): string | null {
  const subscriber = extractGhanaSubscriberDigits(phone);
  return subscriber ? `0${subscriber}` : null;
}

export function isMtnGhanaPrefix(phone: string | null | undefined): boolean {
  const subscriber = extractGhanaSubscriberDigits(phone);
  if (!subscriber) return false;
  const prefix = subscriber.slice(0, 2);
  return prefix === '24' || prefix === '54' || prefix === '55' || prefix === '59' || prefix === '25' || prefix === '53';
}

export function maskPhoneForDisplay(phone: string | null | undefined): string | null {
  const raw = String(phone ?? '').trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7) return '***';
  const head = digits.startsWith('233') ? digits.slice(0, 5) : digits.slice(0, 3);
  const tail = digits.slice(-3);
  const maskedLen = Math.max(3, digits.length - head.length - tail.length);
  return `${head}${'*'.repeat(maskedLen)}${tail}`;
}

export function createMtnReferenceId(): string {
  return randomUUID();
}

export function createExternalTransactionId(orderNumber: string, attempt: number): string {
  const safeOrder = orderNumber.replace(/[^A-Za-z0-9-]/g, '').slice(0, 24) || 'ORDER';
  const safeAttempt = Math.max(1, Math.floor(attempt));
  return `BRL-${safeOrder}-A${safeAttempt}-${randomBytes(3).toString('hex')}`;
}

export function computeCallbackEventKey(parts: {
  source: 'callback' | 'verify' | 'reconcile';
  referenceId: string;
  status: string;
  financialTransactionId?: string | null;
  reason?: string | null;
  amount?: string | number | null;
  currency?: string | null;
  externalId?: string | null;
}): string {
  const normalized = [
    parts.source,
    parts.referenceId.trim().toLowerCase(),
    parts.status.trim().toUpperCase(),
    String(parts.financialTransactionId ?? '').trim(),
    String(parts.reason ?? '').trim().toUpperCase(),
    String(parts.amount ?? '').trim(),
    String(parts.currency ?? '').trim().toUpperCase(),
    String(parts.externalId ?? '').trim(),
  ].join('|');

  return `mtn.${parts.source}:${createHash('sha256').update(normalized).digest('hex')}`;
}

export function unmatchedCallbackEventKey(bodyHash: string): string {
  return `unmatched:${bodyHash}`.slice(0, 500);
}

export const statusRouteSchema = z.object({
  reference: z
    .string()
    .trim()
    .min(10)
    .max(120)
    .regex(/^[A-Za-z0-9._=-]+$/, 'Invalid payment reference'),
});

export const verifyPaymentQuerySchema = z.object({
  reference: z
    .string()
    .trim()
    .min(10)
    .max(120)
    .regex(/^[A-Za-z0-9._=-]+$/, 'Invalid payment reference'),
});

export const initializePaymentSchema = z.object({
  orderId: z.string().uuid(),
  channel: z.enum(['mobile_money']).optional().default('mobile_money'),
  method: z.enum(['mtn_momo']).optional().default('mtn_momo'),
  phone: z.string().trim().min(9, 'Enter a valid Ghanaian Mobile Money number').max(24),
  idempotencyKey: z.string().trim().regex(/^[A-Za-z0-9_-]{8,100}$/, 'Invalid payment idempotency key'),
});

export const mtnCallbackSchema = z
  .object({
    referenceId: z.string().trim().max(120).optional(),
    financialTransactionId: z.union([z.string(), z.number()]).transform(String).optional(),
    externalId: z.string().trim().max(120).optional(),
    amount: z.union([z.string(), z.number()]).transform(String).optional(),
    currency: z.string().trim().max(10).optional(),
    status: z.string().trim().max(40).optional(),
    reason: z
      .union([
        z.string().trim().max(120),
        z.object({ code: z.string().optional(), message: z.string().optional() }),
      ])
      .optional(),
    payer: z
      .object({
        partyIdType: z.string().trim().max(40).optional(),
        partyId: z.string().trim().max(40).optional(),
      })
      .optional(),
    payerMessage: z.string().trim().max(255).optional(),
    payeeNote: z.string().trim().max(255).optional(),
  })
  .strict();

export function rejectClientSuppliedMoneyFields(body: unknown): string | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Invalid request payload';
  }
  const forbidden = [
    'amount',
    'amountPesewas',
    'total',
    'subtotal',
    'deliveryFee',
    'discount',
    'currency',
    'status',
    'paymentStatus',
    'financialTransactionId',
    'providerReference',
    'mode',
  ];
  for (const key of forbidden) {
    if (key in body) {
      return `Field "${key}" is server-derived and cannot be supplied by the client`;
    }
  }
  return null;
}

export interface TransactionVerificationOutcome {
  ok: boolean;
  targetStatus: PaymentStatus;
  mismatch: string | null;
  detail: string;
  customerMessage: string | null;
}

export function verifyProviderTransaction(
  expected: ExpectedPayment,
  actual: ProviderTransactionStatusResponse
): TransactionVerificationOutcome {
  if (actual.referenceId.toLowerCase() !== expected.reference.toLowerCase()) {
    return {
      ok: false,
      targetStatus: 'requires_reconciliation',
      mismatch: 'reference_mismatch',
      detail: `MTN referenceId (${actual.referenceId}) did not match expected payment reference (${expected.reference})`,
      customerMessage: 'Transaction reference verification requires support review.',
    };
  }

  if (
    expected.externalTransactionId &&
    actual.externalId &&
    actual.externalId !== expected.externalTransactionId
  ) {
    return {
      ok: false,
      targetStatus: 'requires_reconciliation',
      mismatch: 'external_id_mismatch',
      detail: `MTN externalId (${actual.externalId}) did not match expected externalTransactionId (${expected.externalTransactionId})`,
      customerMessage: 'External transaction reference verification requires support review.',
    };
  }

  const mappedStatus = mapMtnStatusToDbStatus(actual.status, actual.reason);

  if (
    actual.currency &&
    actual.currency.toUpperCase() !== expected.currency.toUpperCase()
  ) {
    return {
      ok: false,
      targetStatus: mappedStatus === 'successful' ? 'requires_reconciliation' : mappedStatus,
      mismatch: 'currency_mismatch',
      detail: `Expected currency ${expected.currency} but MTN returned ${actual.currency}`,
      customerMessage: 'Transaction currency mismatch detected. Support review requested.',
    };
  }

  if (
    actual.amountPesewas === null ||
    actual.amountPesewas !== expected.amountPesewas
  ) {
    return {
      ok: false,
      targetStatus: mappedStatus === 'successful' ? 'requires_reconciliation' : mappedStatus,
      mismatch: 'amount_mismatch',
      detail: `Expected ${expected.amountPesewas} minor units but MTN returned ${actual.amountPesewas ?? 'missing'}`,
      customerMessage: 'Transaction amount mismatch detected. Support review requested.',
    };
  }

  if (mappedStatus === 'successful') {
    return {
      ok: true,
      targetStatus: 'successful',
      mismatch: null,
      detail: 'MTN MoMo transaction verified directly with Collections status endpoint',
      customerMessage: 'Payment verified and confirmed.',
    };
  }

  if (mappedStatus === 'pending') {
    return {
      ok: false,
      targetStatus: 'pending',
      mismatch: null,
      detail: 'MTN MoMo payment is still awaiting subscriber PIN approval',
      customerMessage: 'Check your phone and approve the MTN Mobile Money payment request.',
    };
  }

  if (mappedStatus === 'failed' || mappedStatus === 'cancelled' || mappedStatus === 'expired') {
    const reasonMapping = resolveMtnFailureMapping(actual.reason);
    return {
      ok: false,
      targetStatus: mappedStatus,
      mismatch: null,
      detail: actual.reason
        ? `MTN MoMo status ${actual.status}: ${actual.reason}`
        : `MTN MoMo returned terminal status ${actual.status}`,
      customerMessage: reasonMapping.customerMessage,
    };
  }

  return {
    ok: false,
    targetStatus: 'unknown',
    mismatch: null,
    detail: `Unrecognized MTN MoMo status "${actual.status}" queued for verification`,
    customerMessage: 'Payment verification is pending. Please check status shortly.',
  };
}
