import { PaymentProviderError } from './payment-provider.ts';
import type { PaymentEnvironmentMode } from './payment-types.ts';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

export interface MtnMoMoConfig {
  environment: PaymentEnvironmentMode;
  baseUrl: string;
  targetEnvironment: string;
  collectionSubscriptionKey: string;
  apiUser: string;
  apiKey: string;
  callbackUrl: string | null;
  currency: string;
  timeoutMs: number;
  maxPollDurationSeconds: number;
  productionAuthorized: boolean;
}

function readEnv(name: string): string {
  return (process.env[name] ?? '').trim();
}

function parsePositiveInt(raw: string, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

function assertServerOnly(): void {
  if (typeof window !== 'undefined') {
    throw new Error('MTN MoMo configuration must never run in the browser.');
  }
}

export function normalizePaymentMode(mode: string | null | undefined): PaymentEnvironmentMode {
  const value = String(mode ?? '').trim().toLowerCase();
  if (value === 'production' || value === 'live') return 'production';
  return 'sandbox';
}

export function getMtnMoMoConfig(): MtnMoMoConfig {
  assertServerOnly();

  const rawEnv = (readEnv('MTN_MOMO_ENVIRONMENT') || 'sandbox').toLowerCase();
  if (rawEnv !== 'sandbox' && rawEnv !== 'production') {
    throw new PaymentProviderError(
      'INVALID_MODE',
      'MTN_MOMO_ENVIRONMENT must be sandbox or production',
      500
    );
  }
  const environment: PaymentEnvironmentMode = rawEnv;
  const productionAuthorized = readEnv('MTN_MOMO_ALLOW_PRODUCTION') === 'true';

  if (environment === 'production' && !productionAuthorized) {
    throw new PaymentProviderError(
      'PRODUCTION_NOT_AUTHORIZED',
      'Production MTN MoMo transactions require MTN_MOMO_ENVIRONMENT=production and explicit MTN_MOMO_ALLOW_PRODUCTION=true authorization',
      403
    );
  }

  const collectionSubscriptionKey = readEnv('MTN_MOMO_COLLECTION_SUBSCRIPTION_KEY');
  const apiUser = readEnv('MTN_MOMO_API_USER');
  const apiKey = readEnv('MTN_MOMO_API_KEY');

  if (!collectionSubscriptionKey || !apiUser || !apiKey) {
    throw new PaymentProviderError(
      'NOT_CONFIGURED',
      'MTN Mobile Money Collections credentials are not configured on the server',
      503
    );
  }

  if (!UUID_PATTERN.test(apiUser)) {
    throw new PaymentProviderError(
      'INVALID_API_USER',
      'MTN_MOMO_API_USER must be a valid UUID',
      500
    );
  }

  const defaultBaseUrl =
    environment === 'sandbox' ? 'https://sandbox.momodeveloper.mtn.com' : '';
  const baseUrlRaw = readEnv('MTN_MOMO_BASE_URL') || defaultBaseUrl;
  if (!baseUrlRaw) {
    throw new PaymentProviderError(
      'INVALID_BASE_URL',
      'MTN_MOMO_BASE_URL is required for production MTN Mobile Money integration',
      500
    );
  }

  let parsedBaseUrl: URL;
  try {
    parsedBaseUrl = new URL(baseUrlRaw);
  } catch {
    throw new PaymentProviderError(
      'INVALID_BASE_URL',
      'MTN_MOMO_BASE_URL must be a valid URL',
      500
    );
  }

  if (parsedBaseUrl.protocol !== 'https:') {
    throw new PaymentProviderError(
      'INSECURE_BASE_URL',
      'MTN_MOMO_BASE_URL must use HTTPS',
      500
    );
  }

  if (
    environment === 'production' &&
    parsedBaseUrl.hostname.toLowerCase().includes('sandbox')
  ) {
    throw new PaymentProviderError(
      'ENVIRONMENT_MISMATCH',
      'Production MTN MoMo mode cannot point to a sandbox hostname',
      500
    );
  }

  const targetEnvironment =
    readEnv('MTN_MOMO_TARGET_ENVIRONMENT') || (environment === 'sandbox' ? 'sandbox' : 'mtnghana');

  if (environment === 'production' && targetEnvironment.toLowerCase() === 'sandbox') {
    throw new PaymentProviderError(
      'ENVIRONMENT_MISMATCH',
      'MTN_MOMO_TARGET_ENVIRONMENT cannot be sandbox when MTN_MOMO_ENVIRONMENT=production',
      500
    );
  }

  // Note: MTN Developer Sandbox only processes EUR by default unless explicitly provisioned otherwise,
  // while approved MTN Ghana production merchants transact in GHS.
  const defaultCurrency = environment === 'sandbox' ? 'EUR' : 'GHS';
  const currency = (readEnv('MTN_MOMO_CURRENCY') || defaultCurrency).toUpperCase();
  if (!CURRENCY_PATTERN.test(currency)) {
    throw new PaymentProviderError(
      'INVALID_CURRENCY',
      'MTN_MOMO_CURRENCY must be a 3-letter ISO currency code',
      500
    );
  }
  if (environment === 'production' && currency !== 'GHS') {
    throw new PaymentProviderError(
      'INVALID_CURRENCY',
      'BRIELLE Ghana production MTN MoMo transactions require MTN_MOMO_CURRENCY=GHS',
      500
    );
  }

  const rawCallbackUrl = readEnv('MTN_MOMO_CALLBACK_URL');
  let callbackUrl: string | null = null;
  if (rawCallbackUrl) {
    let parsedCallback: URL;
    try {
      parsedCallback = new URL(rawCallbackUrl);
    } catch {
      throw new PaymentProviderError(
        'INVALID_CALLBACK_URL',
        'MTN_MOMO_CALLBACK_URL must be an absolute URL when configured',
        500
      );
    }
    if (
      parsedCallback.protocol !== 'https:' &&
      !(environment === 'sandbox' && parsedCallback.hostname === 'localhost')
    ) {
      throw new PaymentProviderError(
        'INVALID_CALLBACK_URL',
        'MTN_MOMO_CALLBACK_URL must use HTTPS outside local sandbox development',
        500
      );
    }
    callbackUrl = parsedCallback.toString();
  }

  return {
    environment,
    baseUrl: parsedBaseUrl.origin + parsedBaseUrl.pathname.replace(/\/+$/, ''),
    targetEnvironment,
    collectionSubscriptionKey,
    apiUser,
    apiKey,
    callbackUrl,
    currency,
    timeoutMs: parsePositiveInt(readEnv('MTN_MOMO_TIMEOUT_MS'), 15_000, 3_000, 45_000),
    maxPollDurationSeconds: parsePositiveInt(
      readEnv('MTN_MOMO_MAX_POLL_SECONDS'),
      180,
      30,
      600
    ),
    productionAuthorized,
  };
}

export function isMtnMoMoConfigured(): boolean {
  try {
    getMtnMoMoConfig();
    return true;
  } catch {
    return false;
  }
}

export function describeMtnMoMoChannelStatus(): {
  configured: boolean;
  mode: PaymentEnvironmentMode;
  targetEnvironment: string;
  currency: string;
  note: string;
} {
  try {
    const cfg = getMtnMoMoConfig();
    return {
      configured: true,
      mode: cfg.environment,
      targetEnvironment: cfg.targetEnvironment,
      currency: cfg.currency,
      note:
        cfg.environment === 'sandbox'
          ? `MTN MoMo Collections connected in sandbox mode (target=${cfg.targetEnvironment}, currency=${cfg.currency}). Live GHS charges require approved Ghana production onboarding.`
          : `MTN MoMo Ghana Collections active in production mode (target=${cfg.targetEnvironment}, currency=${cfg.currency}).`,
    };
  } catch (err) {
    const mode = normalizePaymentMode(readEnv('MTN_MOMO_ENVIRONMENT'));
    const message =
      err instanceof Error
        ? err.message
        : 'MTN Mobile Money Collections credentials are not configured on the server.';
    return {
      configured: false,
      mode,
      targetEnvironment: readEnv('MTN_MOMO_TARGET_ENVIRONMENT') || (mode === 'sandbox' ? 'sandbox' : 'mtnghana'),
      currency: (readEnv('MTN_MOMO_CURRENCY') || (mode === 'sandbox' ? 'EUR' : 'GHS')).toUpperCase(),
      note: message,
    };
  }
}
