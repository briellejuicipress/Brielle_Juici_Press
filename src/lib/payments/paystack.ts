import 'server-only';
import type { SignatureSecrets } from './webhook-signature.ts';
import type { PaystackMode, ProviderTransaction } from './payment-types.ts';

const PAYSTACK_API_BASE = 'https://api.paystack.co';
const REQUEST_TIMEOUT_MS = 15_000;

export class PaystackError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 502) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export interface PaystackEnvironment {
  mode: PaystackMode;
  secretKey: string;
  publicKey: string;
  callbackUrl: string;
  webhookSecrets: string[];
  secretKeys: string[];
  mobileMoneyEnabled: boolean;
}

function env(name: string): string {
  return (process.env[name] ?? '').trim();
}

export function getPaystackEnvironment(): PaystackEnvironment {
  const mode = env('PAYSTACK_MODE') || 'test';
  if (mode !== 'test' && mode !== 'live') {
    throw new PaystackError('INVALID_MODE', 'PAYSTACK_MODE must be test or live', 500);
  }

  const secretKey = env('PAYSTACK_SECRET_KEY');
  const publicKey = env('PAYSTACK_PUBLIC_KEY');
  const callbackUrl = env('PAYSTACK_CALLBACK_URL');
  const signingSecret = env('PAYSTACK_WEBHOOK_SECRET');
  const previousSigningSecret = env('PAYSTACK_WEBHOOK_SECRET_PREVIOUS');

  if (!secretKey || !publicKey || !callbackUrl || !signingSecret) {
    throw new PaystackError(
      'NOT_CONFIGURED',
      'Paystack secret key, public key, callback URL and webhook secret are required',
      503
    );
  }

  const expectedKeyPrefix = mode === 'live' ? 'sk_live_' : 'sk_test_';
  const expectedPublicPrefix = mode === 'live' ? 'pk_live_' : 'pk_test_';
  if (!secretKey.startsWith(expectedKeyPrefix) || !publicKey.startsWith(expectedPublicPrefix)) {
    throw new PaystackError(
      'KEY_MODE_MISMATCH',
      `Paystack keys must match PAYSTACK_MODE=${mode}`,
      500
    );
  }

  if (mode === 'live' && env('PAYSTACK_ALLOW_LIVE') !== 'true') {
    throw new PaystackError(
      'LIVE_NOT_AUTHORIZED',
      'Live payments require PAYSTACK_MODE=live and explicit PAYSTACK_ALLOW_LIVE=true authorization',
      403
    );
  }

  let callback: URL;
  try {
    callback = new URL(callbackUrl);
  } catch {
    throw new PaystackError('INVALID_CALLBACK_URL', 'PAYSTACK_CALLBACK_URL must be an absolute URL', 500);
  }
  if (callback.protocol !== 'https:' && !(mode === 'test' && callback.hostname === 'localhost')) {
    throw new PaystackError('INVALID_CALLBACK_URL', 'PAYSTACK_CALLBACK_URL must use HTTPS', 500);
  }

  const webhookSecrets = [signingSecret, previousSigningSecret].filter(Boolean);
  if (webhookSecrets.some((secret) => !secret.startsWith('whsec_'))) {
    throw new PaystackError('INVALID_WEBHOOK_SECRET', 'PAYSTACK_WEBHOOK_SECRET must be a whsec_ signing secret', 500);
  }

  return {
    mode,
    secretKey,
    publicKey,
    callbackUrl,
    webhookSecrets,
    secretKeys: [secretKey],
    mobileMoneyEnabled: env('PAYSTACK_MOBILE_MONEY_ENABLED') === 'true',
  };
}

export function getPaystackSignatureSecrets(): SignatureSecrets {
  const config = getPaystackEnvironment();
  return { webhookSecrets: config.webhookSecrets, secretKeys: config.secretKeys };
}

interface PaystackResponse<T> {
  status: boolean;
  message?: string;
  data: T;
}

async function requestPaystack<T>(
  path: string,
  init: RequestInit,
  secretKey: string
): Promise<PaystackResponse<T>> {
  let response: Response;
  try {
    response = await fetch(`${PAYSTACK_API_BASE}${path}`, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new PaystackError('PROVIDER_TIMEOUT', 'Paystack did not respond in time', 504);
    }
    throw new PaystackError('PROVIDER_UNAVAILABLE', 'Unable to reach Paystack', 502);
  }

  let body: PaystackResponse<T>;
  try {
    body = (await response.json()) as PaystackResponse<T>;
  } catch {
    throw new PaystackError('INVALID_PROVIDER_RESPONSE', 'Paystack returned an invalid response', 502);
  }

  if (!response.ok || !body?.status || !body.data) {
    throw new PaystackError(
      'PROVIDER_REJECTED',
      typeof body?.message === 'string' ? body.message : 'Paystack rejected the request',
      response.status === 401 || response.status === 403 ? 502 : 400
    );
  }

  return body;
}

export interface CardCheckoutInput {
  email: string;
  amountPesewas: number;
  currency: 'GHS';
  reference: string;
  orderId: string;
  orderNumber: string;
  customerId: string | null;
}

export interface MobileMoneyChargeInput extends CardCheckoutInput {
  phone: string;
  providerCode: 'mtn' | 'atl' | 'vod';
}

export interface InitializedCardCheckout {
  reference: string;
  accessCode: string;
  authorizationUrl: string;
}

export interface InitializedMobileMoneyCharge {
  reference: string;
  status: string;
  displayText: string | null;
  raw: Record<string, unknown>;
}

export async function initializeCardCheckout(input: CardCheckoutInput): Promise<InitializedCardCheckout> {
  const config = getPaystackEnvironment();
  if (!Number.isSafeInteger(input.amountPesewas) || input.amountPesewas <= 0) {
    throw new PaystackError('INVALID_AMOUNT', 'Amount must be a positive integer in pesewas', 400);
  }

  const body = await requestPaystack<{
    authorization_url: string;
    access_code: string;
    reference: string;
  }>(
    '/transaction/initialize',
    {
      method: 'POST',
      body: JSON.stringify({
        email: input.email,
        amount: String(input.amountPesewas),
        currency: 'GHS',
        reference: input.reference,
        callback_url: config.callbackUrl,
        channels: ['card'],
        metadata: {
          brielleReference: input.reference,
          orderId: input.orderId,
          orderNumber: input.orderNumber,
          customerId: input.customerId ?? '',
          custom_fields: [
            {
              display_name: 'BRIELLE Order',
              variable_name: 'order_number',
              value: input.orderNumber,
            },
          ],
        },
      }),
    },
    config.secretKey
  );

  if (body.data.reference !== input.reference) {
    throw new PaystackError('REFERENCE_MISMATCH', 'Paystack returned a different transaction reference', 502);
  }
  if (
    typeof body.data.authorization_url !== 'string' ||
    !body.data.authorization_url.startsWith('https://checkout.paystack.com/') ||
    typeof body.data.access_code !== 'string'
  ) {
    throw new PaystackError('INVALID_PROVIDER_RESPONSE', 'Paystack returned incomplete checkout details', 502);
  }

  return {
    reference: body.data.reference,
    accessCode: body.data.access_code,
    authorizationUrl: body.data.authorization_url,
  };
}

export async function initializeMobileMoneyCharge(
  input: MobileMoneyChargeInput
): Promise<InitializedMobileMoneyCharge> {
  const config = getPaystackEnvironment();
  if (!config.mobileMoneyEnabled) {
    throw new PaystackError(
      'CHANNEL_NOT_ENABLED',
      'Mobile Money is not enabled for this merchant configuration',
      400
    );
  }
  if (!['mtn', 'atl', 'vod'].includes(input.providerCode)) {
    throw new PaystackError('INVALID_PROVIDER', 'Unsupported Mobile Money provider', 400);
  }
  if (!Number.isSafeInteger(input.amountPesewas) || input.amountPesewas <= 0) {
    throw new PaystackError('INVALID_AMOUNT', 'Amount must be a positive integer in pesewas', 400);
  }

  const body = await requestPaystack<Record<string, unknown>>(
    '/charge',
    {
      method: 'POST',
      body: JSON.stringify({
        email: input.email,
        amount: String(input.amountPesewas),
        currency: 'GHS',
        reference: input.reference,
        channels: ['mobile_money'],
        mobile_money: { phone: input.phone, provider: input.providerCode },
        metadata: {
          brielleReference: input.reference,
          orderId: input.orderId,
          orderNumber: input.orderNumber,
          customerId: input.customerId ?? '',
          mobileNumber: input.phone,
          custom_fields: [
            {
              display_name: 'BRIELLE Order',
              variable_name: 'order_number',
              value: input.orderNumber,
            },
          ],
        },
      }),
    },
    config.secretKey
  );

  const data = body.data;
  const reference = typeof data.reference === 'string' ? data.reference : '';
  if (reference !== input.reference) {
    throw new PaystackError('REFERENCE_MISMATCH', 'Paystack returned a different transaction reference', 502);
  }

  return {
    reference,
    status: typeof data.status === 'string' ? data.status : '',
    displayText: typeof data.display_text === 'string' ? data.display_text : null,
    raw: data,
  };
}

export async function verifyPaystackTransaction(reference: string): Promise<ProviderTransaction> {
  const config = getPaystackEnvironment();
  const body = await requestPaystack<Record<string, unknown>>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
    { method: 'GET' },
    config.secretKey
  );

  return {
    reference: typeof body.data.reference === 'string' ? body.data.reference : '',
    status: typeof body.data.status === 'string' ? body.data.status : '',
    amount: typeof body.data.amount === 'number' ? body.data.amount : Number.NaN,
    currency: typeof body.data.currency === 'string' ? body.data.currency : '',
    domain: typeof body.data.domain === 'string' ? body.data.domain : undefined,
    channel: typeof body.data.channel === 'string' ? body.data.channel : undefined,
    gatewayResponse:
      typeof body.data.gateway_response === 'string' ? body.data.gateway_response : null,
    paidAt: typeof body.data.paid_at === 'string' ? body.data.paid_at : null,
    transactionDate:
      typeof body.data.transaction_date === 'string' ? body.data.transaction_date : null,
    fees: typeof body.data.fees === 'number' ? body.data.fees : null,
    metadata:
      body.data.metadata && typeof body.data.metadata === 'object'
        ? (body.data.metadata as Record<string, unknown>)
        : null,
    authorization:
      body.data.authorization && typeof body.data.authorization === 'object'
        ? (body.data.authorization as Record<string, unknown>)
        : null,
    customer:
      body.data.customer && typeof body.data.customer === 'object'
        ? (body.data.customer as Record<string, unknown>)
        : null,
    raw: body.data,
  };
}
