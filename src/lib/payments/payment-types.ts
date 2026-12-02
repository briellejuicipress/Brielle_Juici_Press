export const PAYMENT_STATUSES = [
  'pending',
  'processing',
  'successful',
  'failed',
  'abandoned',
  'reversed',
  'refunded',
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const LEGACY_PAYMENT_STATUS = 'paid';

export type StoredPaymentStatus = PaymentStatus | typeof LEGACY_PAYMENT_STATUS;

export const CHECKOUT_PAYMENT_METHODS = ['mtn_momo', 'telecel_cash', 'at_money', 'card', 'cod'] as const;

export type CheckoutPaymentMethod = (typeof CHECKOUT_PAYMENT_METHODS)[number];

export const ONLINE_PAYMENT_METHODS = ['mtn_momo', 'telecel_cash', 'at_money', 'card'] as const;

export type OnlinePaymentMethod = (typeof ONLINE_PAYMENT_METHODS)[number];

export const PAYSTACK_MOBILE_MONEY_PROVIDERS = {
  mtn_momo: 'mtn',
  telecel_cash: 'vod',
  at_money: 'atl',
} as const;

export type MobileMoneyMethod = keyof typeof PAYSTACK_MOBILE_MONEY_PROVIDERS;

export type PaystackMode = 'test' | 'live';

export type ProviderTransactionStatus =
  | 'success'
  | 'failed'
  | 'abandoned'
  | 'pending'
  | 'ongoing'
  | 'processing'
  | 'queued'
  | 'timeout'
  | 'reversed'
  | 'pay_offline';

export interface ProviderTransaction {
  reference: string;
  status: ProviderTransactionStatus | string;
  amount: number;
  currency: string;
  domain?: string;
  channel?: string;
  gatewayResponse?: string | null;
  paidAt?: string | null;
  transactionDate?: string | null;
  fees?: number | null;
  metadata?: Record<string, unknown> | null;
  authorization?: Record<string, unknown> | null;
  customer?: Record<string, unknown> | null;
  raw: Record<string, unknown>;
}

export interface ExpectedPayment {
  reference: string;
  orderId: string;
  orderNumber: string;
  amountPesewas: number;
  currency: 'GHS';
  mode: PaystackMode;
  customerId: string | null;
}

export type VerificationOutcome =
  | {
      ok: true;
      status: PaymentStatus;
      providerStatus: string;
      paidAt: string | null;
      gatewayResponse: string | null;
      providerReference: string;
    }
  | { ok: false; reason: 'MISSING_FIELD' | 'REFERENCE_MISMATCH' | 'AMOUNT_MISMATCH' | 'CURRENCY_MISMATCH' | 'MODE_MISMATCH' | 'METADATA_MISMATCH' | 'UNKNOWN_STATUS' | 'UNSUCCESSFUL' };

export const HANDLED_WEBHOOK_EVENTS = ['charge.success', 'refund.processed', 'charge.dispute.create'] as const;

export type HandledWebhookEvent = (typeof HANDLED_WEBHOOK_EVENTS)[number];

export const PAYMENT_EVENT_TYPES = [
  'payment.created',
  'payment.initialized',
  'payment.initialized.provider',
  'payment.authorization.requested',
  'payment.verification.checked',
  'payment.status.changed',
  'payment.webhook.received',
  'payment.reconciliation.flagged',
] as const;

export type PaymentEventType = (typeof PAYMENT_EVENT_TYPES)[number];

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string | null;
  reference: string;
  providerReference: string | null;
  providerTransactionId: string | null;
  amountPesewas: number;
  currency: string;
  status: StoredPaymentStatus;
  paymentMethod: CheckoutPaymentMethod | null;
  channel: string | null;
  providerCode: string | null;
  providerStatus: string | null;
  providerEvent: string | null;
  gatewayResponse: string | null;
  feesPesewas: number | null;
  mode: PaystackMode | null;
  displayText: string | null;
  initialization: Record<string, unknown> | null;
  verification: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  attempt: number;
  initializedAt: string | null;
  verifiedAt: string | null;
  paidAt: string | null;
  reversedAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
  orderStatus: string;
  orderPaymentStatus: string;
  orderTotal: number;
}

export function normalizePaymentStatus(status: string | null | undefined): PaymentStatus | null {
  if (status === LEGACY_PAYMENT_STATUS) return 'successful';
  return PAYMENT_STATUSES.find((value) => value === status) ?? null;
}

const ALLOWED_TRANSITIONS: Record<PaymentStatus, readonly PaymentStatus[]> = {
  pending: ['processing', 'successful', 'failed', 'abandoned', 'reversed', 'refunded'],
  processing: ['successful', 'failed', 'abandoned', 'reversed', 'refunded'],
  successful: ['reversed', 'refunded'],
  failed: ['pending', 'processing', 'successful', 'abandoned', 'reversed', 'refunded'],
  abandoned: ['pending', 'processing', 'successful', 'failed', 'reversed', 'refunded'],
  reversed: [],
  refunded: [],
};

export function canTransitionPayment(from: string | null | undefined, to: string | null | undefined): boolean {
  const current = normalizePaymentStatus(from);
  const next = normalizePaymentStatus(to);
  if (!current || !next) return false;
  if (current === next) return true;
  return ALLOWED_TRANSITIONS[current].includes(next);
}

export function isSettledPaymentStatus(status: string | null | undefined): boolean {
  const normalized = normalizePaymentStatus(status);
  return normalized === 'successful' || normalized === 'reversed' || normalized === 'refunded';
}
