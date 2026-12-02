import 'server-only';
import { getPaystackEnvironment, initializeCardCheckout, initializeMobileMoneyCharge, PaystackError } from './paystack.ts';
import {
  MAX_TRANSACTION_PESEWAS,
  createPaymentReference,
  ghsToPesewas,
  initializePaymentSchema,
  isMobileMoneyMethod,
  normalizeGhanaPhone,
  rejectClientSuppliedMoneyFields,
  resolvePaystackProviderCode,
} from './payment-validation.ts';
import { isSettledPaymentStatus } from './payment-types.ts';
import {
  PaymentError,
  applyPaymentTransition,
  getAuthoritativeOrder,
  getPaymentByIdempotencyKey,
  preparePendingPayment,
  recordProviderInitialization,
} from './payment-store.ts';

export interface InitializePaymentInput {
  customerId: string;
  body: unknown;
}

export type InitializePaymentResult =
  | {
      kind: 'redirect';
      reference: string;
      authorizationUrl: string;
      status: 'pending';
      mode: 'test' | 'live';
      orderNumber: string;
    }
  | {
      kind: 'mobile_money';
      reference: string;
      status: 'processing';
      displayText: string;
      mode: 'test' | 'live';
      orderNumber: string;
    };

function emailFor(orderEmail: string | null, reference: string): string {
  const trimmed = (orderEmail ?? '').trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return trimmed;
  return `payment-${reference.toLowerCase()}@briellejuicipress.com`;
}

export async function initializePayment(input: InitializePaymentInput): Promise<InitializePaymentResult> {
  const forbidden = rejectClientSuppliedMoneyFields(input.body);
  if (forbidden.length > 0) {
    throw new PaymentError('CLIENT_MONEY_REJECTED', `Browser-supplied ${forbidden[0]} is not accepted`, 400);
  }

  const parsed = initializePaymentSchema.safeParse(input.body);
  if (!parsed.success) throw new PaymentError('INVALID_REQUEST', 'Invalid payment initialization request', 400);

  const body = parsed.data;
  if (body.channel === 'mobile_money' && !body.mobileProvider) {
    throw new PaymentError('MISSING_PROVIDER', 'Select a Mobile Money provider', 400);
  }

  const config = getPaystackEnvironment();
  if (body.channel === 'mobile_money' && !config.mobileMoneyEnabled) {
    throw new PaymentError('CHANNEL_NOT_ENABLED', 'Mobile Money is not enabled for this merchant account', 400);
  }

  const phone = body.channel === 'mobile_money' ? normalizeGhanaPhone(body.phone ?? null) : null;
  if (body.channel === 'mobile_money' && !phone) {
    throw new PaymentError('INVALID_PHONE', 'Provide a valid Ghanaian Mobile Money number', 400);
  }

  const providerCode =
    body.channel === 'mobile_money' && body.mobileProvider
      ? resolvePaystackProviderCode(body.mobileProvider)
      : null;
  if (body.channel === 'mobile_money' && !providerCode) {
    throw new PaymentError('INVALID_PROVIDER', 'Unsupported Mobile Money provider', 400);
  }

  const method =
    body.channel === 'card'
      ? 'card'
      : isMobileMoneyMethod(body.mobileProvider ?? '')
        ? body.mobileProvider!
        : null;
  if (!method) throw new PaymentError('INVALID_METHOD', 'Unsupported payment method', 400);

  const order = await getAuthoritativeOrder(body.orderId, input.customerId);
  if (!order) throw new PaymentError('ORDER_NOT_FOUND', 'Order not found', 404);

  if (order.customerId !== input.customerId) {
    throw new PaymentError('ORDER_OWNERSHIP', 'This order does not belong to you', 403);
  }
  if (order.status !== 'pending') {
    throw new PaymentError('ORDER_NOT_PAYABLE', 'This order is no longer awaiting payment', 409);
  }
  if (order.paymentStatus === 'paid' || order.paymentStatus === 'successful') {
    throw new PaymentError('ORDER_ALREADY_PAID', 'This order has already been paid', 409);
  }
  if (order.currency.toUpperCase() !== 'GHS') {
    throw new PaymentError('INVALID_ORDER_CURRENCY', 'Only GHS orders can be paid through Paystack', 409);
  }
  if (order.paymentMethod && order.paymentMethod !== method) {
    throw new PaymentError(
      'PAYMENT_METHOD_MISMATCH',
      'The selected payment method does not match this order',
      409
    );
  }

  let amountPesewas: number;
  try {
    amountPesewas = ghsToPesewas(order.total);
  } catch {
    throw new PaymentError('INVALID_ORDER_AMOUNT', 'The order amount could not be verified', 409);
  }
  if (amountPesewas <= 0 || amountPesewas > MAX_TRANSACTION_PESEWAS) {
    throw new PaymentError('INVALID_ORDER_AMOUNT', 'The order amount is outside the permitted range', 409);
  }

  let reusedReference: string | null = null;
  const existing = await getPaymentByIdempotencyKey(body.idempotencyKey);
  if (existing) {
    if (
      existing.orderId !== order.id ||
      existing.customerId !== input.customerId ||
      existing.amountPesewas !== amountPesewas ||
      existing.mode !== config.mode ||
      existing.paymentMethod !== method
    ) {
      throw new PaymentError(
        'IDEMPOTENCY_CONFLICT',
        'This payment request was already used for a different transaction',
        409
      );
    }
    if (isSettledPaymentStatus(existing.status)) {
      throw new PaymentError('PAYMENT_ALREADY_SETTLED', 'This order already has a settled payment', 409);
    }

    reusedReference = existing.reference;
    const initialization = existing.initialization ?? {};
    if (body.channel === 'card') {
      const authorizationUrl = initialization.authorizationUrl;
      if (typeof authorizationUrl === 'string' && authorizationUrl.startsWith('https://')) {
        return {
          kind: 'redirect',
          reference: existing.reference,
          authorizationUrl,
          status: 'pending',
          mode: config.mode,
          orderNumber: order.orderNumber,
        };
      }
    } else {
      const displayText = initialization.displayText;
      if (typeof displayText === 'string' && displayText) {
        return {
          kind: 'mobile_money',
          reference: existing.reference,
          status: 'processing',
          displayText,
          mode: config.mode,
          orderNumber: order.orderNumber,
        };
      }
    }
  }

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const reference = reusedReference ?? createPaymentReference(order.orderNumber);

    try {
      await preparePendingPayment({
        order,
        reference,
        amountPesewas,
        paymentMethod: method,
        channel: body.channel,
        providerCode,
        phone,
        mode: config.mode,
        idempotencyKey: body.idempotencyKey,
      });

      const email = emailFor(order.contactEmail, reference);
      const common = {
        email,
        amountPesewas,
        currency: 'GHS' as const,
        reference,
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerId: order.customerId,
      };

      if (body.channel === 'card') {
        const initialized = await initializeCardCheckout(common);
        await recordProviderInitialization({
          reference,
          eventType: 'payment.initialized.provider',
          initialization: {
            authorizationUrl: initialized.authorizationUrl,
            accessCode: initialized.accessCode,
            reference: initialized.reference,
            mode: config.mode,
          },
          providerStatus: 'initialized',
        });

        return {
          kind: 'redirect',
          reference,
          authorizationUrl: initialized.authorizationUrl,
          status: 'pending',
          mode: config.mode,
          orderNumber: order.orderNumber,
        };
      }

      const charge = await initializeMobileMoneyCharge({
        ...common,
        phone: phone!,
        providerCode: providerCode as 'mtn' | 'atl' | 'vod',
      });
      await recordProviderInitialization({
        reference,
        eventType: 'payment.authorization.requested',
        initialization: {
          reference: charge.reference,
          providerStatus: charge.status,
          displayText: charge.displayText,
          mode: config.mode,
          providerCode,
          phone,
        },
        providerStatus: charge.status || 'pay_offline',
        displayText: charge.displayText,
      });

      if (charge.status === 'failed' || charge.status === 'timeout') {
        await applyPaymentTransition({
          eventKey: `init:${charge.status}:${reference}`,
          eventType: 'payment.initialized.provider',
          reference,
          newStatus: 'failed',
          providerStatus: charge.status,
          amountPesewas,
          currency: 'GHS',
          details: { stage: 'mobile-money-initialization' },
        });
      }

      return {
        kind: 'mobile_money',
        reference,
        status: 'processing',
        displayText: charge.displayText ?? 'Approve the payment prompt on your mobile phone.',
        mode: config.mode,
        orderNumber: order.orderNumber,
      };
    } catch (error) {
      if (error instanceof PaymentError && error.code === 'DUPLICATE_REFERENCE') {
        lastError = error;
        continue;
      }
      throw error;
    }
  }

  throw lastError instanceof Error ? lastError : new PaystackError('REFERENCE_GENERATION_FAILED', 'Unable to create a unique payment reference', 503);
}
