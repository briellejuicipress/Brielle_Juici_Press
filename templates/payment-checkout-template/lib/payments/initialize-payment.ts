import 'server-only';
import { getMtnMoMoConfig } from './mtn-momo-config.ts';
import { defaultMtnMoMoProvider } from './mtn-momo.ts';
import { PaymentProviderError, type PaymentProvider } from './payment-provider.ts';
import {
  getPaymentByReference,
  loadOrderForPayment,
  PaymentError,
  preparePendingPayment,
  recordProviderInitializationAccepted,
  recordProviderInitializationFailure,
} from './payment-store.ts';
import {
  createExternalTransactionId,
  createMtnReferenceId,
  initializePaymentSchema,
  normalizeGhanaMsisdn,
  rejectClientSuppliedMoneyFields,
} from './payment-validation.ts';

export async function initializePayment(input: {
  rawBody: unknown;
  userId: string;
  isStaff: boolean;
  provider?: PaymentProvider;
}) {
  const moneyFieldError = rejectClientSuppliedMoneyFields(input.rawBody);
  if (moneyFieldError) {
    throw new PaymentError('UNTRUSTED_AMOUNT_FIELD', moneyFieldError, 400);
  }

  const parsed = initializePaymentSchema.safeParse(input.rawBody);
  if (!parsed.success) {
    throw new PaymentError(
      'INVALID_PAYMENT_REQUEST',
      parsed.error.issues[0]?.message ?? 'Invalid MTN Mobile Money payment details',
      400
    );
  }

  const body = parsed.data;
  const payerMsisdn = normalizeGhanaMsisdn(body.phone);
  if (!payerMsisdn) {
    throw new PaymentError(
      'INVALID_PHONE',
      'Enter a valid Ghanaian mobile money number (e.g. 0245678901, 054..., 055..., 059..., 020..., 050...)',
      400
    );
  }

  const provider = input.provider ?? defaultMtnMoMoProvider;
  const config = getMtnMoMoConfig();
  const order = await loadOrderForPayment(body.orderId, input.userId, input.isStaff);

  const reference = createMtnReferenceId();
  const externalTransactionId = createExternalTransactionId(order.orderNumber, Date.now() % 10_000);

  const prepared = await preparePendingPayment({
    order,
    reference,
    externalTransactionId,
    mode: config.environment,
    gatewayCurrency: config.currency,
    payerMsisdn,
    idempotencyKey: body.idempotencyKey,
  });

  if (prepared.reused && !prepared.requiresProviderInit) {
    return {
      kind: 'mobile_money' as const,
      reference: prepared.payment.reference,
      externalTransactionId: prepared.payment.externalTransactionId,
      orderNumber: order.orderNumber,
      mode: config.environment,
      currency: prepared.payment.currency,
      amountPesewas: prepared.payment.amountPesewas,
      status: prepared.payment.status,
      lifecycleState: prepared.payment.lifecycleState,
      displayText:
        prepared.payment.displayText ??
        'Check your phone and approve the MTN Mobile Money payment request.',
      reused: true,
    };
  }

  const targetReference = prepared.payment.reference;
  const targetExternalId =
    prepared.payment.externalTransactionId ?? externalTransactionId;

  try {
    const requestResult = await provider.requestToPay({
      referenceId: targetReference,
      externalId: targetExternalId,
      amountPesewas: prepared.payment.amountPesewas,
      currency: config.currency,
      payerMsisdn,
      payerMessage: `BRIELLE Juici Press Order ${order.orderNumber}`,
      payeeNote: `Order ${order.orderNumber}`,
    });

    const updated = await recordProviderInitializationAccepted({
      reference: requestResult.referenceId,
      externalId: requestResult.externalId,
      environment: requestResult.environment,
      callbackUrlUsed: requestResult.callbackUrlUsed,
    });

    return {
      kind: 'mobile_money' as const,
      reference: updated.reference,
      externalTransactionId: updated.externalTransactionId,
      orderNumber: order.orderNumber,
      mode: config.environment,
      currency: updated.currency,
      amountPesewas: updated.amountPesewas,
      status: updated.status,
      lifecycleState: updated.lifecycleState,
      displayText:
        updated.displayText ??
        'Check your phone and approve the MTN Mobile Money payment request.',
      reused: false,
    };
  } catch (err) {
    const isProviderErr = err instanceof PaymentProviderError;
    const code = isProviderErr ? err.code : 'MTN_INIT_ERROR';
    const message =
      err instanceof Error ? err.message : 'Unable to send MTN Mobile Money payment request';
    const ambiguous = isProviderErr
      ? err.retryable || err.code === 'MTN_REQUEST_TIMEOUT' || err.code === 'MTN_NETWORK_ERROR'
      : false;

    await recordProviderInitializationFailure({
      reference: targetReference,
      code,
      message,
      ambiguous,
    });

    if (ambiguous) {
      const current = await getPaymentByReference(targetReference);
      return {
        kind: 'mobile_money' as const,
        reference: targetReference,
        externalTransactionId: targetExternalId,
        orderNumber: order.orderNumber,
        mode: config.environment,
        currency: current?.currency ?? config.currency,
        amountPesewas: current?.amountPesewas ?? prepared.payment.amountPesewas,
        status: current?.status ?? 'unknown',
        lifecycleState: current?.lifecycleState ?? 'UNKNOWN',
        displayText:
          'Connection timeout confirming request dispatch. Verifying MTN MoMo status cleanly before retrying.',
        reused: false,
      };
    }

    throw err;
  }
}
