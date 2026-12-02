import 'server-only';
import { createHash } from 'node:crypto';
import { getPaystackSignatureSecrets } from './paystack.ts';
import { verifyPaystackSignature } from './webhook-signature.ts';
import {
  computeWebhookEventKey,
  deriveEventState,
  unmatchedWebhookEventKey,
  verifyProviderTransaction,
  webhookEnvelopeSchema,
} from './payment-validation.ts';
import {
  appendPaymentEvent,
  applyPaymentTransition,
  createReconciliationFlag,
  getPaymentByProviderReference,
  getPaymentByReference,
  recordRejectedWebhook,
  recordWebhookIgnored,
} from './payment-store.ts';
import { HANDLED_WEBHOOK_EVENTS, type ProviderTransaction } from './payment-types.ts';

export interface WebhookProcessingResult {
  status:
    | 'processed'
    | 'duplicate'
    | 'ignored'
    | 'invalid_signature'
    | 'invalid_payload'
    | 'unmatched'
    | 'validation_failed'
    | 'stale'
    | 'config_error';
  httpStatus: number;
  event: string;
  reference: string | null;
  detail: string | null;
}

function toProviderTransaction(data: Record<string, unknown>): ProviderTransaction {
  return {
    reference: typeof data.reference === 'string' ? data.reference : '',
    status: typeof data.status === 'string' ? data.status : '',
    amount: typeof data.amount === 'number' ? data.amount : Number.NaN,
    currency: typeof data.currency === 'string' ? data.currency : '',
    domain: typeof data.domain === 'string' ? data.domain : undefined,
    channel: typeof data.channel === 'string' ? data.channel : undefined,
    gatewayResponse: typeof data.gateway_response === 'string' ? data.gateway_response : null,
    paidAt: typeof data.paid_at === 'string' ? data.paid_at : null,
    transactionDate: typeof data.transaction_date === 'string' ? data.transaction_date : null,
    fees: typeof data.fees === 'number' ? data.fees : null,
    metadata:
      data.metadata && typeof data.metadata === 'object'
        ? (data.metadata as Record<string, unknown>)
        : null,
    raw: data,
  };
}

function bodyHash(body: Buffer): string {
  return createHash('sha256').update(body).digest('hex');
}

function failure(
  status: WebhookProcessingResult['status'],
  httpStatus: number,
  event: string,
  reference: string | null,
  detail: string
): WebhookProcessingResult {
  return { status, httpStatus, event, reference, detail };
}

export async function processPaymentWebhook(input: {
  rawBody: Buffer;
  signatureHeader: string | null;
  legacySignatureHeader: string | null;
}): Promise<WebhookProcessingResult> {
  const hash = bodyHash(input.rawBody);

  let secrets;
  try {
    secrets = getPaystackSignatureSecrets();
  } catch {
    return failure('config_error', 503, '', null, 'Paystack webhook configuration is invalid');
  }

  const signature = verifyPaystackSignature(
    input.rawBody,
    { signing: input.signatureHeader, legacy: input.legacySignatureHeader },
    secrets
  );

  if (!signature.valid) {
    let event = '';
    let reference: string | null = null;
    try {
      const parsed = JSON.parse(input.rawBody.toString('utf8')) as { event?: unknown; data?: { reference?: unknown } };
      if (typeof parsed.event === 'string') event = parsed.event;
      if (typeof parsed.data?.reference === 'string') reference = parsed.data.reference;
    } catch {
      event = 'invalid';
    }

    await recordRejectedWebhook({
      eventKey: `invalid:${hash}:${input.signatureHeader ? 'bad-signature' : 'missing-signature'}`,
      eventType: event || 'invalid',
      reference,
      bodyHash: hash,
      reason: signature.reason,
      signatureMode: signature.mode,
      keyId: signature.keyId,
    });

    return failure(
      'invalid_signature',
      401,
      event,
      reference,
      `Webhook signature verification failed (${signature.reason})`
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(input.rawBody.toString('utf8'));
  } catch {
    return failure('invalid_payload', 400, '', null, 'Webhook body is not valid JSON');
  }

  const parsed = webhookEnvelopeSchema.safeParse(payload);
  if (!parsed.success) {
    return failure('invalid_payload', 400, '', null, 'Webhook payload is malformed');
  }

  const event = parsed.data.event;
  const data = parsed.data.data as Record<string, unknown>;
  const reference = typeof data.reference === 'string' ? data.reference : null;
  const eventKey = computeWebhookEventKey(event, data);

  if (!(HANDLED_WEBHOOK_EVENTS as readonly string[]).includes(event)) {
    await recordWebhookIgnored({
      eventKey,
      eventType: event,
      reference,
      bodyHash: hash,
      signatureMode: signature.mode,
      keyId: signature.keyId,
    });
    return failure('ignored', 200, event, reference, 'Event is not handled by the payment ledger');
  }

  const transaction = toProviderTransaction(data);
  const payment = reference
    ? (await getPaymentByReference(reference)) ?? (await getPaymentByProviderReference(reference))
    : null;

  if (!payment) {
    await recordRejectedWebhook({
      eventKey: unmatchedWebhookEventKey(hash),
      eventType: event,
      reference,
      bodyHash: hash,
      reason: 'unmatched-reference',
      signatureMode: signature.mode,
      keyId: signature.keyId,
    });

    if (reference) {
      await createReconciliationFlag({
        reference,
        orderId: null,
        flagType: 'UNMATCHED_WEBHOOK',
        severity: 'high',
        expected: { reference },
        actual: { event, amount: data.amount ?? null, currency: data.currency ?? null },
        detail: 'A signed Paystack event referenced an unknown BRIELLE payment.',
      });
    }

    return failure('unmatched', 503, event, reference, 'No matching BRIELLE payment record');
  }

  await appendPaymentEvent({
    paymentId: payment.id,
    orderId: payment.orderId,
    reference: payment.reference,
    eventType: 'payment.webhook.received',
    amountPesewas: typeof data.amount === 'number' ? data.amount : payment.amountPesewas,
    currency: typeof data.currency === 'string' ? data.currency : payment.currency,
    previousStatus: payment.status,
    newStatus: payment.status,
    eventTimestamp: new Date().toISOString(),
    processingResult: 'signature-verified',
    details: { event, signatureMode: signature.mode, keyId: signature.keyId },
  });

  if (event === 'charge.success') {
    const outcome = verifyProviderTransaction(
      {
        reference: payment.reference,
        orderId: payment.orderId,
        orderNumber: payment.orderNumber,
        amountPesewas: payment.amountPesewas,
        currency: 'GHS',
        mode: payment.mode ?? 'test',
        customerId: payment.customerId,
      },
      transaction
    );

    if (!outcome.ok) {
      await createReconciliationFlag({
        reference: payment.reference,
        orderId: payment.orderId,
        flagType: `WEBHOOK_${outcome.reason}`,
        severity: 'high',
        expected: {
          reference: payment.reference,
          amountPesewas: payment.amountPesewas,
          currency: 'GHS',
          mode: payment.mode ?? 'test',
          orderId: payment.orderId,
        },
        actual: {
          reference: transaction.reference,
          amountPesewas: transaction.amount,
          currency: transaction.currency,
          domain: transaction.domain ?? null,
          metadata: transaction.metadata,
        },
        detail: 'A signed charge.success event failed local validation; order was not fulfilled.',
      });
      return failure('validation_failed', 200, event, reference, `Webhook validation failed: ${outcome.reason}`);
    }

    const transition = await applyPaymentTransition({
      eventKey,
      eventType: event,
      reference: payment.reference,
      providerReference: outcome.providerReference,
      newStatus: outcome.status,
      providerStatus: outcome.providerStatus,
      amountPesewas: payment.amountPesewas,
      currency: 'GHS',
      verification: data,
      paidAt: outcome.paidAt,
      occurredAt: new Date().toISOString(),
      details: { source: 'webhook', gatewayResponse: outcome.gatewayResponse },
      signatureMode: signature.mode,
      keyId: signature.keyId,
      bodyHash: hash,
    });

    if (transition.stale) {
      return failure('stale', 200, event, reference, 'Older event ignored; current status preserved');
    }

    return {
      status: transition.duplicate ? 'duplicate' : 'processed',
      httpStatus: 200,
      event,
      reference,
      detail: transition.duplicate ? 'Duplicate webhook ignored' : null,
    };
  }

  const derived = deriveEventState(payment.status, event, transaction);
  const status = derived.status;
  if (!status) {
    return failure('ignored', 200, event, reference, derived.reason ?? 'Event does not change payment state');
  }

  const refundAmount = typeof data.amount === 'number' ? data.amount : payment.amountPesewas;
  if (refundAmount > payment.amountPesewas) {
    await createReconciliationFlag({
      reference: payment.reference,
      orderId: payment.orderId,
      flagType: 'REFUND_EXCEEDS_PAYMENT',
      severity: 'high',
      expected: { amountPesewas: payment.amountPesewas },
      actual: { amountPesewas: refundAmount },
      detail: 'A refund or dispute exceeds the verified payment amount.',
    });
  }

  const transition = await applyPaymentTransition({
    eventKey,
    eventType: event,
    reference: payment.reference,
    newStatus: status,
    providerStatus: String(data.status ?? event),
    amountPesewas: payment.amountPesewas,
    currency: 'GHS',
    verification: data,
    occurredAt: new Date().toISOString(),
    details: { source: 'webhook', refundAmount },
    signatureMode: signature.mode,
    keyId: signature.keyId,
    bodyHash: hash,
  });

  if (transition.stale) {
    return failure('stale', 200, event, reference, 'Older event ignored; current status preserved');
  }

  return {
    status: transition.duplicate ? 'duplicate' : 'processed',
    httpStatus: 200,
    event,
    reference,
    detail: transition.duplicate ? 'Duplicate webhook ignored' : null,
  };
}
