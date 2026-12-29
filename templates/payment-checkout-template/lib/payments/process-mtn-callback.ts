import 'server-only';
import { createHash } from 'node:crypto';
import type { PaymentProvider } from './payment-provider.ts';
import { recordPaymentAuditEvent } from './payment-audit.ts';
import { isSettledPaymentStatus } from './payment-state-machine.ts';
import {
  applyPaymentTransition,
  getPaymentByExternalId,
  getPaymentByReference,
  PaymentError,
} from './payment-store.ts';
import { mtnCallbackSchema, unmatchedCallbackEventKey } from './payment-validation.ts';
import { verifyPayment } from './verify-payment.ts';

export async function processMtnCallback(input: {
  rawBody: string;
  queryReference?: string | null;
  headerReference?: string | null;
  provider?: PaymentProvider;
}) {
  if (!input.rawBody || !input.rawBody.trim()) {
    throw new PaymentError('EMPTY_CALLBACK_BODY', 'MTN callback payload cannot be empty', 400);
  }

  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(input.rawBody);
  } catch {
    throw new PaymentError('MALFORMED_CALLBACK_JSON', 'MTN callback body must be valid JSON', 400);
  }

  const parsed = mtnCallbackSchema.safeParse(jsonBody);
  if (!parsed.success) {
    throw new PaymentError('INVALID_CALLBACK_SCHEMA', 'MTN callback payload failed schema validation', 400);
  }

  const payload = parsed.data;
  const candidateReference =
    payload.referenceId?.trim() ||
    input.headerReference?.trim() ||
    input.queryReference?.trim() ||
    '';
  const candidateExternalId = payload.externalId?.trim() || '';

  if (!candidateReference && !candidateExternalId) {
    throw new PaymentError(
      'MISSING_CALLBACK_IDENTIFIER',
      'MTN callback must include a valid referenceId or externalId',
      400
    );
  }

  const bodyHash = createHash('sha256').update(input.rawBody).digest('hex');

  let payment = candidateReference ? await getPaymentByReference(candidateReference) : null;
  if (!payment && candidateExternalId) {
    payment = await getPaymentByExternalId(candidateExternalId);
  }

  if (!payment) {
    const unmatchedKey = unmatchedCallbackEventKey(bodyHash);
    const transition = await applyPaymentTransition({
      eventKey: unmatchedKey,
      eventType: 'mtn.callback.unmatched',
      reference: candidateReference || candidateExternalId || 'unmatched',
      newStatus: 'unknown',
      providerStatus: payload.status ?? 'UNKNOWN',
      currency: payload.currency ?? null,
      signatureMode: 'mtn_callback_untrusted_trigger',
      bodyHash,
      details: {
        externalId: candidateExternalId || null,
        referenceId: candidateReference || null,
        rawPayload: {
          status: payload.status ?? null,
          externalId: payload.externalId ?? null,
          financialTransactionId: payload.financialTransactionId ?? null,
          currency: payload.currency ?? null,
        },
      },
    });

    return {
      accepted: true,
      matched: false,
      duplicate: transition.duplicate,
      verified: false,
      status: 'unmatched' as const,
    };
  }

  await recordPaymentAuditEvent({
    paymentId: payment.id,
    orderId: payment.orderId,
    reference: payment.reference,
    provider: 'mtn_momo',
    eventType: 'mtn.callback.received',
    eventKey: `mtn.cb.rx:${bodyHash}`,
    currency: payload.currency ?? payment.currency,
    previousStatus: payment.status,
    newStatus: payment.status,
    providerStatus: payload.status ?? null,
    processingResult: 'queued_for_server_verification',
    signatureMode: 'mtn_callback_untrusted_trigger',
    bodyHash,
    details: {
      note: 'Callback treated strictly as an untrusted notification; authoritative status verified server-to-server against MTN Collections API.',
      callbackStatus: payload.status ?? null,
      financialTransactionId: payload.financialTransactionId ?? null,
    },
  });

  if (isSettledPaymentStatus(payment.status)) {
    return {
      accepted: true,
      matched: true,
      duplicate: true,
      verified: true,
      reference: payment.reference,
      status: payment.status,
    };
  }

  // Never trust the incoming callback payload alone to change financial state:
  // immediately verify transaction status directly with MTN Collections API.
  try {
    const verification = await verifyPayment({
      reference: payment.reference,
      bypassOwnership: true,
      source: 'callback',
      provider: input.provider,
      callbackDetails: {
        bodyHash,
        callbackStatus: payload.status ?? null,
        callbackFinancialTransactionId: payload.financialTransactionId ?? null,
      },
    });

    return {
      accepted: true,
      matched: true,
      duplicate: Boolean(verification.transition?.duplicate),
      verified: verification.verified,
      reference: payment.reference,
      status: verification.payment.status,
    };
  } catch (err) {
    // Acknowledge receipt cleanly while preserving unresolved state for scheduled reconciliation
    // if MTN status endpoint temporarily errors or times out during callback delivery.
    return {
      accepted: true,
      matched: true,
      duplicate: false,
      verified: false,
      reference: payment.reference,
      status: payment.status,
      deferredToReconciliation: true,
      error: err instanceof Error ? err.message : 'Verification deferred to reconciliation',
    };
  }
}
