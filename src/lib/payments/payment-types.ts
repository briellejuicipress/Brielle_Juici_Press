export {
  LIFECYCLE_STATES,
  PAYMENT_STATUSES,
  canTransitionPayment,
  isActivePaymentStatus,
  isRetryableFailureStatus,
  isSettledPaymentStatus,
  mapMtnStatusToDbStatus,
  normalizePaymentStatus,
  resolveMtnFailureMapping,
  toLifecycleState,
  type LifecycleState,
  type MtnFailureMapping,
  type PaymentStatus,
} from './payment-state-machine.ts';

export type PaymentEnvironmentMode = 'sandbox' | 'production';
export type StoredPaymentMode = PaymentEnvironmentMode | 'test' | 'live';

export type ActivePaymentMethod = 'mtn_momo' | 'cod';
export type PaymentMethodKey =
  | ActivePaymentMethod
  | 'telecel_cash'
  | 'at_money'
  | 'card'
  | 'bank_transfer';

export type PaymentChannel = 'mobile_money' | 'cod';

export interface ProviderTransactionStatusResponse {
  referenceId: string;
  externalId: string | null;
  financialTransactionId: string | null;
  amount: string | null;
  amountPesewas: number | null;
  currency: string | null;
  payerPartyIdType: string | null;
  payerPartyId: string | null;
  status: string;
  reason: string | null;
  environment: string | null;
  payerMessage: string | null;
  payeeNote: string | null;
  raw: Record<string, unknown>;
}

export interface ExpectedPayment {
  reference: string;
  externalTransactionId?: string | null;
  orderId: string;
  orderNumber: string;
  amountPesewas: number;
  currency: string;
  mode: StoredPaymentMode;
  customerId: string | null;
  payerMsisdn?: string | null;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string | null;
  reference: string;
  providerReference: string | null;
  externalTransactionId: string | null;
  financialTransactionId: string | null;
  provider: string;
  mode: StoredPaymentMode | null;
  channel: string | null;
  method: string | null;
  status: import('./payment-state-machine.ts').PaymentStatus;
  lifecycleState: import('./payment-state-machine.ts').LifecycleState;
  providerStatus: string | null;
  providerEvent: string | null;
  gatewayResponse: string | null;
  displayText: string | null;
  failureReason: string | null;
  amountPesewas: number;
  orderTotalPesewas: number | null;
  feesPesewas: number | null;
  currency: string;
  customerPhoneNumber: string | null;
  maskedPhoneNumber: string | null;
  providerTransactionId: string | null;
  attempt: number;
  initiatedAt: string | null;
  initializedAt: string | null;
  completedAt: string | null;
  paidAt: string | null;
  lastVerifiedAt: string | null;
  verifiedAt: string | null;
  reversedAt: string | null;
  refundedAt: string | null;
  lastCheckedAt: string | null;
  nextCheckAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReconciliationFlagRecord {
  id: number;
  reference: string | null;
  orderId: string | null;
  flagType: string;
  severity: 'low' | 'medium' | 'high';
  detail: string | null;
  expected: Record<string, unknown>;
  actual: Record<string, unknown>;
  status: 'open' | 'investigating' | 'resolved' | 'false_positive';
  resolution: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface PaymentEventAuditRecord {
  id: number;
  paymentId: string | null;
  orderId: string | null;
  reference: string | null;
  provider: string | null;
  eventType: string;
  eventKey: string | null;
  amountPesewas: number | null;
  currency: string | null;
  previousStatus: string | null;
  newStatus: string | null;
  providerStatus: string | null;
  processingResult: string | null;
  eventTimestamp: string | null;
  createdAt: string;
  details: Record<string, unknown>;
}
