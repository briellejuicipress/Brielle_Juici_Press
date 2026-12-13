import 'server-only';
import { verifyPaystackTransaction } from './paystack.ts';
import {
  deriveEventState,
  ghsToPesewas,
  providerStatusToState,
  verifyProviderTransaction,
} from './payment-validation.ts';
import {
  PaymentError,
  appendPaymentEvent,
  applyPaymentTransition,
  createReconciliationFlag,
  getAuthoritativeOrder,
  getPaymentByReference,
} from './payment-store.ts';
import { isSettledPaymentStatus, type PaymentRecord, type PaymentStatus } from './payment-types.ts';

export interface VerifyPaymentOptions {
  reference: string;
  customerId: string;
  isStaff: boolean;
}

export interface VerifyPaymentResult {
  reference: string;
  orderNumber: string;
  status: PaymentRecord['status'];
  verified: boolean;
  stale: boolean;
  providerStatus: string | null;
  reason: string | null;
  mode: 'test' | 'live' | null;
  displayText: string | null;
  channel: string | null;
  amountPesewas: number;
  currency: string;
  paidAt: string | null;
  updatedAt: string | null;
}

function toStoredStatus(status: PaymentStatus | null, fallback: PaymentRecord['status']): PaymentRecord['status'] {
  return status ?? fallback;
}

export async function verifyPayment(options: VerifyPaymentOptions): Promise<VerifyPaymentResult> {
  const payment = await getPaymentByReference(options.reference);
  if (!payment) throw new PaymentError('PAYMENT_NOT_FOUND', 'Transaction reference not found', 404);
  if (!options.isStaff && payment.customerId !== options.customerId) {
    throw new PaymentError('PAYMENT_OWNERSHIP', 'This payment does not belong to you', 403);
  }

  const order = await getAuthoritativeOrder(payment.orderId, null);
  if (!order) throw new PaymentError('ORDER_NOT_FOUND', 'Order for this payment was not found', 404);

  let orderPesewas: number;
  try {
    orderPesewas = ghsToPesewas(order.total);
  } catch {
    orderPesewas = -1;
  }

  if (orderPesewas !== payment.amountPesewas || order.currency.toUpperCase() !== 'GHS') {
    await createReconciliationFlag({
      reference: payment.reference,
      orderId: payment.orderId,
      flagType: 'AMOUNT_OR_CURRENCY_MISMATCH',
      severity: 'high',
      expected: { amountPesewas: orderPesewas, currency: order.currency },
      actual: { amountPesewas: payment.amountPesewas, currency: payment.currency },
      detail: 'Local order and payment record disagree; payment verification blocked for admin review.',
    });
    throw new PaymentError(
      'LOCAL_RECONCILIATION_MISMATCH',
      'Payment record does not reconcile with the order; flagged for review',
      409
    );
  }

  const mode = payment.mode ?? 'test';
  const providerTransaction = await verifyPaystackTransaction(payment.reference);
  const outcome = verifyProviderTransaction(
    {
      reference: payment.reference,
      orderId: payment.orderId,
      orderNumber: payment.orderNumber,
      amountPesewas: payment.amountPesewas,
      currency: 'GHS',
      mode,
      customerId: payment.customerId,
    },
    providerTransaction
  );

  await appendPaymentEvent({
    paymentId: payment.id,
    orderId: payment.orderId,
    reference: payment.reference,
    eventType: 'payment.verification.checked',
    amountPesewas: providerTransaction.amount,
    currency: providerTransaction.currency || null,
    previousStatus: payment.status,
    newStatus: payment.status,
    processingResult: outcome.ok ? 'verified' : `rejected:${outcome.reason}`,
    details: {
      providerStatus: String(providerTransaction.status ?? ''),
      providerReference: providerTransaction.reference,
      mode,
    },
  });

  if (outcome.ok && isSettledPaymentStatus(payment.status)) {
    return {
      reference: payment.reference,
      orderNumber: payment.orderNumber,
      status: payment.status,
      verified: true,
      stale: false,
      providerStatus: String(providerTransaction.status ?? ''),
      reason: 'ALREADY_SETTLED',
      mode,
      displayText: payment.displayText,
      channel: payment.channel,
      amountPesewas: payment.amountPesewas,
      currency: payment.currency,
      paidAt: payment.paidAt,
      updatedAt: payment.updatedAt,
    };
  }

  if (!outcome.ok) {
    if (outcome.reason === 'UNSUCCESSFUL' || outcome.reason === 'UNKNOWN_STATUS') {
      const derived = deriveEventState(payment.status, 'charge.success', providerTransaction);
      const nextStatus = outcome.reason === 'UNKNOWN_STATUS' ? null : derived.status ?? providerStatusToState(String(providerTransaction.status));
      if (nextStatus && nextStatus !== 'successful') {
        const transition = await applyPaymentTransition({
          eventKey: `verify:${payment.reference}:${String(providerTransaction.status)}:${providerTransaction.amount}`,
          eventType: 'payment.verification.checked',
          reference: payment.reference,
          providerReference: providerTransaction.reference,
          newStatus: nextStatus,
          providerStatus: String(providerTransaction.status),
          amountPesewas: payment.amountPesewas,
          currency: 'GHS',
          verification: providerTransaction.raw,
          details: { source: 'verification' },
        });
        return {
          reference: payment.reference,
          orderNumber: payment.orderNumber,
          status: toStoredStatus(transition.newStatus as PaymentStatus | null, payment.status),
          verified: false,
          stale: transition.stale || transition.duplicate,
          providerStatus: String(providerTransaction.status),
          reason: outcome.reason,
          mode,
          displayText: payment.displayText,
          channel: payment.channel,
          amountPesewas: payment.amountPesewas,
          currency: payment.currency,
          paidAt: payment.paidAt,
          updatedAt: new Date().toISOString(),
        };
      }
    }

    if (
      outcome.reason === 'AMOUNT_MISMATCH' ||
      outcome.reason === 'CURRENCY_MISMATCH' ||
      outcome.reason === 'REFERENCE_MISMATCH' ||
      outcome.reason === 'MODE_MISMATCH' ||
      outcome.reason === 'METADATA_MISMATCH'
    ) {
      await createReconciliationFlag({
        reference: payment.reference,
        orderId: payment.orderId,
        flagType: outcome.reason,
        severity: 'high',
        expected: {
          reference: payment.reference,
          amountPesewas: payment.amountPesewas,
          currency: 'GHS',
          mode,
          orderId: payment.orderId,
        },
        actual: {
          reference: providerTransaction.reference,
          amountPesewas: providerTransaction.amount,
          currency: providerTransaction.currency,
          domain: providerTransaction.domain ?? null,
          metadata: providerTransaction.metadata ?? null,
        },
        detail: 'Paystack verification disagreed with the stored payment; flagged for authorized review.',
      });
    }

    return {
      reference: payment.reference,
      orderNumber: payment.orderNumber,
      status: payment.status,
      verified: false,
      stale: false,
      providerStatus: String(providerTransaction.status ?? ''),
      reason: outcome.reason,
      mode,
      displayText: payment.displayText,
      channel: payment.channel,
      amountPesewas: payment.amountPesewas,
      currency: payment.currency,
      paidAt: payment.paidAt,
      updatedAt: payment.updatedAt,
    };
  }

  const transition = await applyPaymentTransition({
    eventKey: `verify:${payment.reference}:success:${payment.amountPesewas}`,
    eventType: 'payment.verification.checked',
    reference: payment.reference,
    providerReference: outcome.providerReference,
    newStatus: outcome.status,
    providerStatus: outcome.providerStatus,
    amountPesewas: payment.amountPesewas,
    currency: 'GHS',
    verification: providerTransaction.raw,
    paidAt: outcome.paidAt,
    details: { source: 'verification', gatewayResponse: outcome.gatewayResponse },
  });

  return {
    reference: payment.reference,
    orderNumber: payment.orderNumber,
    status: toStoredStatus(transition.newStatus as PaymentStatus | null, payment.status),
    verified: transition.applied || transition.duplicate,
    stale: transition.stale,
    providerStatus: outcome.providerStatus,
    reason: transition.stale ? 'STALE_EVENT_IGNORED' : null,
    mode,
    displayText: payment.displayText,
    channel: payment.channel,
    amountPesewas: payment.amountPesewas,
    currency: payment.currency,
    paidAt: outcome.paidAt ?? payment.paidAt,
    updatedAt: new Date().toISOString(),
  };
}
