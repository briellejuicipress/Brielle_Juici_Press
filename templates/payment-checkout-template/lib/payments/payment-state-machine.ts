export const LIFECYCLE_STATES = [
  'CREATED',
  'INITIATING',
  'PENDING',
  'SUCCESSFUL',
  'FAILED',
  'CANCELLED',
  'EXPIRED',
  'UNKNOWN',
  'REQUIRES_RECONCILIATION',
] as const;

export type LifecycleState = (typeof LIFECYCLE_STATES)[number];

export const PAYMENT_STATUSES = [
  'created',
  'initiating',
  'pending',
  'processing',
  'successful',
  'failed',
  'cancelled',
  'expired',
  'abandoned',
  'unknown',
  'requires_reconciliation',
  'reversed',
  'refunded',
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

const STATUS_ALIASES: Readonly<Record<string, PaymentStatus>> = {
  paid: 'successful',
  success: 'successful',
  settled: 'successful',
  timeout: 'expired',
  timed_out: 'expired',
  canceled: 'cancelled',
};

const DB_TO_LIFECYCLE: Readonly<Record<PaymentStatus, LifecycleState>> = {
  created: 'CREATED',
  initiating: 'INITIATING',
  pending: 'PENDING',
  processing: 'PENDING',
  successful: 'SUCCESSFUL',
  failed: 'FAILED',
  cancelled: 'CANCELLED',
  expired: 'EXPIRED',
  abandoned: 'CANCELLED',
  unknown: 'UNKNOWN',
  requires_reconciliation: 'REQUIRES_RECONCILIATION',
  reversed: 'SUCCESSFUL',
  refunded: 'SUCCESSFUL',
};

export interface MtnFailureMapping {
  status: 'failed' | 'cancelled' | 'expired' | 'requires_reconciliation';
  customerMessage: string;
}

const MTN_REASON_MAP: Readonly<Record<string, MtnFailureMapping>> = {
  REJECTED: {
    status: 'cancelled',
    customerMessage: 'The payment prompt was declined on your MTN Mobile Money handset.',
  },
  APPROVAL_REJECTED: {
    status: 'cancelled',
    customerMessage: 'The payment prompt was declined on your MTN Mobile Money handset.',
  },
  CANCELLED: {
    status: 'cancelled',
    customerMessage: 'The MTN Mobile Money payment was cancelled before approval.',
  },
  EXPIRED: {
    status: 'expired',
    customerMessage: 'Your MTN Mobile Money approval prompt expired before it was approved.',
  },
  TRANSACTION_TIMED_OUT: {
    status: 'expired',
    customerMessage: 'The MTN Mobile Money request timed out awaiting wallet approval.',
  },
  NOT_ENOUGH_FUNDS: {
    status: 'failed',
    customerMessage: 'Insufficient MTN Mobile Money wallet balance for this payment.',
  },
  LOW_BALANCE_OR_PAYER_LIMIT_REACHED_OR_NOT_ALLOWED: {
    status: 'failed',
    customerMessage: 'Insufficient MTN MoMo balance or wallet transaction limit reached.',
  },
  PAYER_LIMIT_REACHED: {
    status: 'failed',
    customerMessage: 'Your MTN Mobile Money wallet limit was reached for this transaction.',
  },
  PAYER_NOT_FOUND: {
    status: 'failed',
    customerMessage: 'This phone number is not active on MTN Mobile Money.',
  },
  PAYEE_NOT_ALLOWED_TO_RECEIVE: {
    status: 'requires_reconciliation',
    customerMessage: 'Merchant collection wallet could not receive this transfer.',
  },
  NOT_ALLOWED: {
    status: 'failed',
    customerMessage: 'MTN Mobile Money rejected this payment request.',
  },
  NOT_ALLOWED_TARGET_ENVIRONMENT: {
    status: 'requires_reconciliation',
    customerMessage: 'Gateway environment mismatch prevented processing this request.',
  },
  INTERNAL_PROCESSING_ERROR: {
    status: 'failed',
    customerMessage: 'MTN Mobile Money experienced a temporary processing error. You can retry safely.',
  },
  COULD_NOT_PERFORM_TRANSACTION: {
    status: 'failed',
    customerMessage: 'MTN Mobile Money could not complete the transaction. No charge was captured.',
  },
};

export function normalizePaymentStatus(status: string | null | undefined): PaymentStatus | null {
  if (typeof status !== 'string') return null;
  const cleaned = status.trim();
  if (!cleaned) return null;
  if (cleaned in STATUS_ALIASES) {
    return STATUS_ALIASES[cleaned];
  }
  if ((PAYMENT_STATUSES as readonly string[]).includes(cleaned)) {
    return cleaned as PaymentStatus;
  }
  return null;
}

export function toLifecycleState(status: string | null | undefined): LifecycleState {
  return DB_TO_LIFECYCLE[normalizePaymentStatus(status) ?? 'unknown'];
}

export function isSettledPaymentStatus(status: string | null | undefined): boolean {
  const normalized = normalizePaymentStatus(status);
  return normalized === 'successful' || normalized === 'reversed' || normalized === 'refunded';
}

export function isActivePaymentStatus(status: string | null | undefined): boolean {
  const normalized = normalizePaymentStatus(status);
  return normalized === 'initiating' || normalized === 'pending' || normalized === 'processing';
}

export function isRetryableFailureStatus(status: string | null | undefined): boolean {
  const normalized = normalizePaymentStatus(status);
  return (
    normalized === 'failed' ||
    normalized === 'cancelled' ||
    normalized === 'expired' ||
    normalized === 'abandoned'
  );
}

export function canTransitionPayment(
  fromStatus: string | null | undefined,
  toStatus: string | null | undefined
): boolean {
  const from = normalizePaymentStatus(fromStatus);
  const to = normalizePaymentStatus(toStatus);

  if (!from || !to) return false;
  if (from === to) return true;
  if (from === 'reversed' || from === 'refunded') return false;

  if (to === 'reversed' || to === 'refunded') {
    return (
      from === 'successful' ||
      from === 'pending' ||
      from === 'processing' ||
      from === 'failed' ||
      from === 'cancelled' ||
      from === 'expired' ||
      from === 'abandoned' ||
      from === 'unknown' ||
      from === 'requires_reconciliation'
    );
  }

  if (from === 'successful') return false;

  if (to === 'successful') {
    return (
      from === 'initiating' ||
      from === 'pending' ||
      from === 'processing' ||
      from === 'failed' ||
      from === 'cancelled' ||
      from === 'expired' ||
      from === 'abandoned' ||
      from === 'unknown' ||
      from === 'requires_reconciliation'
    );
  }

  if (from === 'created') {
    return (
      to === 'initiating' ||
      to === 'pending' ||
      to === 'failed' ||
      to === 'cancelled' ||
      to === 'abandoned'
    );
  }

  if (from === 'initiating') {
    return (
      to === 'pending' ||
      to === 'processing' ||
      to === 'failed' ||
      to === 'cancelled' ||
      to === 'expired' ||
      to === 'abandoned' ||
      to === 'unknown' ||
      to === 'requires_reconciliation'
    );
  }

  if (
    from === 'pending' ||
    from === 'processing' ||
    from === 'unknown' ||
    from === 'requires_reconciliation'
  ) {
    return (
      to === 'pending' ||
      to === 'processing' ||
      to === 'failed' ||
      to === 'cancelled' ||
      to === 'expired' ||
      to === 'abandoned' ||
      to === 'unknown' ||
      to === 'requires_reconciliation'
    );
  }

  if (from === 'failed' || from === 'cancelled' || from === 'expired' || from === 'abandoned') {
    return to === 'requires_reconciliation';
  }

  return false;
}

export function resolveMtnFailureMapping(reason: string | null | undefined): MtnFailureMapping {
  const key = String(reason ?? '').trim().toUpperCase();
  if (key && key in MTN_REASON_MAP) {
    return MTN_REASON_MAP[key];
  }
  return {
    status: 'failed',
    customerMessage: 'The MTN Mobile Money payment did not complete. No funds were captured.',
  };
}

export function mapMtnStatusToDbStatus(
  providerStatus: string | null | undefined,
  reason?: string | null
): PaymentStatus {
  const normalized = String(providerStatus ?? '').trim().toUpperCase();
  switch (normalized) {
    case 'SUCCESSFUL':
      return 'successful';
    case 'PENDING':
    case 'CREATED':
    case 'INITIATED':
    case 'IN_PROGRESS':
      return 'pending';
    case 'FAILED':
      return resolveMtnFailureMapping(reason).status;
    case 'REJECTED':
    case 'CANCELLED':
      return 'cancelled';
    case 'EXPIRED':
    case 'TIMEOUT':
    case 'TIMED_OUT':
      return 'expired';
    default:
      return 'unknown';
  }
}
