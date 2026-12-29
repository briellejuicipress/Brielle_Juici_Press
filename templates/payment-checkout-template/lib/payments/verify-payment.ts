import 'server-only';
import { defaultMtnMoMoProvider } from './mtn-momo.ts';
import type { PaymentProvider } from './payment-provider.ts';
import { isSettledPaymentStatus } from './payment-state-machine.ts';
import {
  applyPaymentTransition,
  createReconciliationFlag,
  getPaymentByReference,
  getPaymentForCustomer,
  PaymentError,
  touchPendingVerificationProbe,
} from './payment-store.ts';
import { computeCallbackEventKey, verifyProviderTransaction } from './payment-validation.ts';

export async function verifyPayment(input: {
  reference: string;
  userId?: string;
  isStaff?: boolean;
  bypassOwnership?: boolean;
  source?: 'verify' | 'callback' | 'reconcile';
  provider?: PaymentProvider;
  callbackDetails?: Record<string, unknown>;
}) {
  const payment = input.bypassOwnership
    ? await getPaymentByReference(input.reference)
    : await getPaymentForCustomer(
        input.reference,
        input.userId ?? '',
        Boolean(input.isStaff)
      );

  if (!payment) {
    throw new PaymentError('PAYMENT_NOT_FOUND', 'Payment reference not found', 404);
  }

  if (payment.provider !== 'mtn_momo') {
    return {
      payment,
      verified: isSettledPaymentStatus(payment.status),
      verification: null,
      transition: null,
      transaction: null,
    };
  }

  if (isSettledPaymentStatus(payment.status)) {
    return {
      payment,
      verified: true,
      verification: null,
      transition: null,
      transaction: null,
    };
  }

  const provider = input.provider ?? defaultMtnMoMoProvider;
  const transaction = await provider.getTransactionStatus(payment.reference);

  const expected = {
    reference: payment.reference,
    externalTransactionId: payment.externalTransactionId,
    orderId: payment.orderId,
    orderNumber: payment.orderNumber,
    amountPesewas: payment.amountPesewas,
    currency: payment.currency,
    mode: payment.mode ?? 'sandbox',
    customerId: payment.customerId,
    payerMsisdn: payment.customerPhoneNumber,
  };

  const outcome = verifyProviderTransaction(expected, transaction);

  if (outcome.mismatch) {
    await createReconciliationFlag({
      reference: payment.reference,
      orderId: payment.orderId,
      flagType: outcome.mismatch,
      severity: 'high',
      detail: outcome.detail,
      expected: {
        reference: expected.reference,
        externalTransactionId: expected.externalTransactionId,
        amountPesewas: expected.amountPesewas,
        currency: expected.currency,
      },
      actual: {
        referenceId: transaction.referenceId,
        externalId: transaction.externalId,
        amountPesewas: transaction.amountPesewas,
        currency: transaction.currency,
        status: transaction.status,
        financialTransactionId: transaction.financialTransactionId,
      },
    });
  }

  const verificationPayload: Record<string, unknown> = {
    verifiedAt: new Date().toISOString(),
    source: input.source ?? 'verify',
    referenceId: transaction.referenceId,
    externalId: transaction.externalId,
    financialTransactionId: transaction.financialTransactionId,
    amount: transaction.amount,
    amountPesewas: transaction.amountPesewas,
    currency: transaction.currency,
    status: transaction.status,
    reason: transaction.reason,
    environment: transaction.environment,
    payerPartyIdType: transaction.payerPartyIdType,
    outcomeOk: outcome.ok,
    mismatch: outcome.mismatch,
  };

  if (outcome.targetStatus === 'pending' && payment.status === 'pending') {
    const probed = await touchPendingVerificationProbe(
      payment.reference,
      transaction.status,
      verificationPayload
    );
    return {
      payment: probed ?? payment,
      verified: false,
      verification: outcome,
      transition: {
        applied: false,
        duplicate: false,
        unmatched: false,
        stale: false,
        previousStatus: payment.status,
        newStatus: 'pending',
        orderNumber: payment.orderNumber,
      },
      transaction,
    };
  }

  const source = input.source ?? 'verify';
  const eventKey = computeCallbackEventKey({
    source,
    referenceId: payment.reference,
    status: outcome.mismatch ? `FLAGGED:${outcome.mismatch}` : transaction.status,
    financialTransactionId: transaction.financialTransactionId,
    reason: transaction.reason,
    amount: transaction.amount,
    currency: transaction.currency,
    externalId: transaction.externalId,
  });

  const settledNow = outcome.ok && outcome.targetStatus === 'successful';
  const transition = await applyPaymentTransition({
    eventKey,
    eventType: `mtn.${source}.${outcome.targetStatus}`,
    reference: payment.reference,
    newStatus: outcome.targetStatus,
    providerReference: payment.reference,
    providerStatus: transaction.status,
    amountPesewas: transaction.amountPesewas,
    currency: transaction.currency,
    paidAt: settledNow ? new Date().toISOString() : null,
    occurredAt: new Date().toISOString(),
    signatureMode: source === 'callback' ? 'mtn_callback_server_verified' : 'mtn_direct_status_api',
    verification: verificationPayload,
    details: {
      financialTransactionId: transaction.financialTransactionId,
      failureReason: outcome.ok ? null : outcome.customerMessage ?? transaction.reason ?? outcome.detail,
      displayText: outcome.customerMessage,
      gatewayResponse: outcome.detail,
      rawPayload: {
        ...transaction.raw,
        ...(input.callbackDetails ? { callbackDetails: input.callbackDetails } : {}),
      },
    },
  });

  const refreshed = (await getPaymentByReference(payment.reference)) ?? payment;

  return {
    payment: refreshed,
    verified: outcome.ok && refreshed.status === 'successful',
    verification: outcome,
    transition,
    transaction,
  };
}
