import { getMtnMoMoConfig, type MtnMoMoConfig } from './mtn-momo-config.ts';
import {
  PaymentProviderError,
  type PaymentProvider,
  type RequestToPayInput,
  type RequestToPayResult,
} from './payment-provider.ts';
import type {
  PaymentEnvironmentMode,
  ProviderTransactionStatusResponse,
} from './payment-types.ts';
import { mtnAmountToPesewas, pesewasToMtnAmount } from './payment-validation.ts';

interface CachedAccessToken {
  cacheKey: string;
  accessToken: string;
  expiresAtMs: number;
}

const TOKEN_SAFETY_BUFFER_MS = 30_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function sanitizeText(value: string, maxLength: number): string {
  return value.replace(/[\r\n\t]+/g, ' ').replace(/[^\x20-\x7E]/g, '').trim().slice(0, maxLength);
}

function computeRetryDelayMs(attempt: number, retryAfterHeader: string | null): number {
  const retryAfterSeconds = retryAfterHeader ? Number.parseFloat(retryAfterHeader) : NaN;
  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0 && retryAfterSeconds <= 10) {
    return Math.ceil(retryAfterSeconds * 1000);
  }
  return Math.min(2_500, 350 * 2 ** attempt);
}

async function sleepMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export class MTNMoMoProvider implements PaymentProvider {
  readonly id = 'mtn_momo';
  private readonly fetchImpl: typeof fetch;
  private readonly configLoader: () => MtnMoMoConfig;
  private cachedToken: CachedAccessToken | null = null;
  private inflightTokenPromise: Promise<string> | null = null;

  constructor(options?: {
    fetchImpl?: typeof fetch;
    configLoader?: () => MtnMoMoConfig;
  }) {
    this.fetchImpl = options?.fetchImpl ?? fetch;
    this.configLoader = options?.configLoader ?? getMtnMoMoConfig;
  }

  private assertServerContext(): void {
    if (typeof window !== 'undefined') {
      throw new Error('MTNMoMoProvider must execute strictly on the server.');
    }
  }

  private getConfig(): MtnMoMoConfig {
    this.assertServerContext();
    return this.configLoader();
  }

  isAvailable(): boolean {
    try {
      this.getConfig();
      return true;
    } catch {
      return false;
    }
  }

  getMode(): PaymentEnvironmentMode {
    return this.getConfig().environment;
  }

  getCurrency(): string {
    return this.getConfig().currency;
  }

  clearTokenCache(): void {
    this.cachedToken = null;
    this.inflightTokenPromise = null;
  }

  async getAccessToken(forceRefresh = false): Promise<string> {
    const cfg = this.getConfig();
    const cacheKey = `${cfg.environment}|${cfg.baseUrl}|${cfg.apiUser}|${cfg.collectionSubscriptionKey.slice(0, 6)}`;

    if (
      !forceRefresh &&
      this.cachedToken &&
      this.cachedToken.cacheKey === cacheKey &&
      Date.now() + TOKEN_SAFETY_BUFFER_MS < this.cachedToken.expiresAtMs
    ) {
      return this.cachedToken.accessToken;
    }

    if (!forceRefresh && this.inflightTokenPromise) {
      return this.inflightTokenPromise;
    }

    const tokenPromise = (async () => {
      const credentials = Buffer.from(`${cfg.apiUser}:${cfg.apiKey}`, 'utf8').toString('base64');
      let lastError: PaymentProviderError | null = null;

      for (let attempt = 0; attempt <= 2; attempt += 1) {
        try {
          const response = await this.fetchImpl(`${cfg.baseUrl}/collection/token/`, {
            method: 'POST',
            headers: {
              Authorization: `Basic ${credentials}`,
              'Ocp-Apim-Subscription-Key': cfg.collectionSubscriptionKey,
            },
            signal: AbortSignal.timeout(cfg.timeoutMs),
          });

          if (!response.ok) {
            const rawText = await response.text().catch(() => '');
            if (isRetryableStatus(response.status) && attempt < 2) {
              await sleepMs(computeRetryDelayMs(attempt, response.headers.get('retry-after')));
              continue;
            }
            throw new PaymentProviderError(
              response.status === 401 || response.status === 403
                ? 'MTN_AUTH_FAILED'
                : 'MTN_TOKEN_ERROR',
              `MTN MoMo authentication failed (HTTP ${response.status})${rawText ? `: ${rawText.slice(0, 140)}` : ''}`,
              response.status === 401 || response.status === 403 ? 502 : response.status,
              isRetryableStatus(response.status)
            );
          }

          const payload = (await response.json().catch(() => ({}))) as {
            access_token?: string;
            expires_in?: number | string;
          };
          const accessToken = typeof payload.access_token === 'string' ? payload.access_token.trim() : '';
          if (!accessToken) {
            throw new PaymentProviderError(
              'MTN_INVALID_TOKEN_RESPONSE',
              'MTN MoMo token endpoint returned an empty access_token',
              502
            );
          }

          const expiresInSeconds = Math.max(
            60,
            Number.isFinite(Number(payload.expires_in)) ? Number(payload.expires_in) : 3600
          );
          this.cachedToken = {
            cacheKey,
            accessToken,
            expiresAtMs: Date.now() + expiresInSeconds * 1000,
          };
          return accessToken;
        } catch (err) {
          if (err instanceof PaymentProviderError) {
            lastError = err;
            if (!err.retryable || attempt >= 2) throw err;
          } else {
            const isAbort = err instanceof Error && err.name === 'TimeoutError';
            lastError = new PaymentProviderError(
              isAbort ? 'MTN_AUTH_TIMEOUT' : 'MTN_NETWORK_ERROR',
              isAbort
                ? 'MTN MoMo authentication request timed out'
                : 'Unable to reach MTN MoMo authentication service',
              504,
              true
            );
            if (attempt >= 2) throw lastError;
          }
          await sleepMs(computeRetryDelayMs(attempt, null));
        }
      }

      throw (
        lastError ??
        new PaymentProviderError('MTN_TOKEN_ERROR', 'Unable to authenticate with MTN MoMo', 502)
      );
    })();

    this.inflightTokenPromise = tokenPromise;
    try {
      return await tokenPromise;
    } finally {
      if (this.inflightTokenPromise === tokenPromise) {
        this.inflightTokenPromise = null;
      }
    }
  }

  async requestToPay(input: RequestToPayInput): Promise<RequestToPayResult> {
    const cfg = this.getConfig();
    if (!UUID_PATTERN.test(input.referenceId)) {
      throw new PaymentProviderError(
        'INVALID_REFERENCE_ID',
        'MTN MoMo X-Reference-Id must be a valid UUID',
        400
      );
    }
    if (input.currency.toUpperCase() !== cfg.currency.toUpperCase()) {
      throw new PaymentProviderError(
        'CURRENCY_MISMATCH',
        `MTN MoMo request currency (${input.currency}) does not match configured currency (${cfg.currency})`,
        400
      );
    }

    const amountString = pesewasToMtnAmount(input.amountPesewas);
    const body = JSON.stringify({
      amount: amountString,
      currency: cfg.currency,
      externalId: sanitizeText(input.externalId, 64),
      payer: {
        partyIdType: 'MSISDN',
        partyId: input.payerMsisdn,
      },
      payerMessage: sanitizeText(input.payerMessage, 160),
      payeeNote: sanitizeText(input.payeeNote, 160),
    });

    const useCallbackHeader = Boolean(cfg.callbackUrl && cfg.callbackUrl.startsWith('https://'));

    for (let authAttempt = 0; authAttempt < 2; authAttempt += 1) {
      const token = await this.getAccessToken(authAttempt > 0);
      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        'X-Reference-Id': input.referenceId,
        'X-Target-Environment': cfg.targetEnvironment,
        'Ocp-Apim-Subscription-Key': cfg.collectionSubscriptionKey,
        'Content-Type': 'application/json',
      };
      if (useCallbackHeader && cfg.callbackUrl) {
        headers['X-Callback-Url'] = cfg.callbackUrl;
      }

      let response: Response;
      try {
        response = await this.fetchImpl(`${cfg.baseUrl}/collection/v1_0/requesttopay`, {
          method: 'POST',
          headers,
          body,
          signal: AbortSignal.timeout(cfg.timeoutMs),
        });
      } catch (err) {
        const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        throw new PaymentProviderError(
          isTimeout ? 'MTN_REQUEST_TIMEOUT' : 'MTN_NETWORK_ERROR',
          isTimeout
            ? 'MTN Mobile Money timed out while sending the payment prompt. Verify status before retrying.'
            : 'Connection error communicating with MTN Mobile Money gateway.',
          isTimeout ? 504 : 502,
          true
        );
      }

      if (response.status === 401 && authAttempt === 0) {
        this.clearTokenCache();
        continue;
      }

      if (response.status === 202 || response.status === 200 || response.status === 201) {
        // HTTP 202 from RequestToPay means the prompt was accepted asynchronously, NEVER paid.
        return {
          accepted: true,
          provider: this.id,
          mode: cfg.environment,
          referenceId: input.referenceId,
          externalId: input.externalId,
          providerStatus: 'PENDING',
          environment: cfg.targetEnvironment,
          callbackUrlUsed: useCallbackHeader,
        };
      }

      const errorText = await response.text().catch(() => '');
      let providerErrorCode = '';
      try {
        const parsedErr = JSON.parse(errorText) as { code?: string; message?: string };
        providerErrorCode = parsedErr.code ?? '';
      } catch {
        providerErrorCode = '';
      }

      if (response.status === 409) {
        throw new PaymentProviderError(
          'DUPLICATE_REFERENCE',
          'Payment request reference already exists on MTN Mobile Money.',
          409,
          false
        );
      }
      if (response.status === 429) {
        throw new PaymentProviderError(
          'MTN_RATE_LIMITED',
          'MTN Mobile Money API rate limit reached. Please wait a moment and try again.',
          429,
          true
        );
      }

      throw new PaymentProviderError(
        providerErrorCode || `MTN_HTTP_${response.status}`,
        `MTN Mobile Money rejected payment initiation (HTTP ${response.status})${providerErrorCode ? ` [${providerErrorCode}]` : ''}`,
        response.status >= 500 ? 502 : 400,
        isRetryableStatus(response.status)
      );
    }

    throw new PaymentProviderError(
      'MTN_AUTH_FAILED',
      'Unable to authenticate MTN Mobile Money RequestToPay after token refresh.',
      502
    );
  }

  async getTransactionStatus(referenceId: string): Promise<ProviderTransactionStatusResponse> {
    const cfg = this.getConfig();
    if (!UUID_PATTERN.test(referenceId)) {
      throw new PaymentProviderError(
        'INVALID_REFERENCE_ID',
        'MTN MoMo transaction reference must be a valid UUID',
        400
      );
    }

    let lastError: PaymentProviderError | null = null;
    for (let attempt = 0; attempt <= 2; attempt += 1) {
      const token = await this.getAccessToken(attempt > 0 && lastError?.code === 'MTN_UNAUTHORIZED');
      let response: Response;
      try {
        response = await this.fetchImpl(
          `${cfg.baseUrl}/collection/v1_0/requesttopay/${encodeURIComponent(referenceId)}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
              'X-Target-Environment': cfg.targetEnvironment,
              'Ocp-Apim-Subscription-Key': cfg.collectionSubscriptionKey,
            },
            signal: AbortSignal.timeout(cfg.timeoutMs),
          }
        );
      } catch (err) {
        const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        lastError = new PaymentProviderError(
          isTimeout ? 'MTN_STATUS_TIMEOUT' : 'MTN_NETWORK_ERROR',
          isTimeout
            ? 'MTN Mobile Money verification request timed out.'
            : 'Connection error verifying MTN Mobile Money transaction status.',
          isTimeout ? 504 : 502,
          true
        );
        if (attempt < 2) {
          await sleepMs(computeRetryDelayMs(attempt, null));
          continue;
        }
        throw lastError;
      }

      if (response.status === 401) {
        this.clearTokenCache();
        lastError = new PaymentProviderError(
          'MTN_UNAUTHORIZED',
          'MTN MoMo rejected the access token while checking transaction status.',
          502,
          true
        );
        if (attempt === 0) continue;
        throw lastError;
      }

      if (response.status === 404) {
        throw new PaymentProviderError(
          'TRANSACTION_NOT_FOUND',
          'Transaction reference was not found on MTN Mobile Money.',
          404,
          false
        );
      }

      if (!response.ok) {
        if (isRetryableStatus(response.status) && attempt < 2) {
          await sleepMs(computeRetryDelayMs(attempt, response.headers.get('retry-after')));
          continue;
        }
        throw new PaymentProviderError(
          `MTN_STATUS_HTTP_${response.status}`,
          `MTN Mobile Money status check failed (HTTP ${response.status})`,
          response.status >= 500 ? 502 : response.status,
          isRetryableStatus(response.status)
        );
      }

      const raw = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      if (!raw || typeof raw !== 'object') {
        throw new PaymentProviderError(
          'INVALID_PROVIDER_RESPONSE',
          'MTN Mobile Money returned an invalid status response payload',
          502
        );
      }

      const payerObj =
        raw.payer && typeof raw.payer === 'object' ? (raw.payer as Record<string, unknown>) : null;
      const amountStr = raw.amount !== undefined && raw.amount !== null ? String(raw.amount) : null;
      let amountPesewas: number | null = null;
      if (amountStr !== null) {
        try {
          amountPesewas = mtnAmountToPesewas(amountStr);
        } catch {
          amountPesewas = null;
        }
      }

      const reasonRaw =
        typeof raw.reason === 'string'
          ? raw.reason
          : raw.reason && typeof raw.reason === 'object' && typeof (raw.reason as { code?: unknown }).code === 'string'
          ? String((raw.reason as { code: string }).code)
          : null;

      return {
        referenceId,
        externalId: typeof raw.externalId === 'string' ? raw.externalId : null,
        financialTransactionId:
          raw.financialTransactionId !== undefined && raw.financialTransactionId !== null
            ? String(raw.financialTransactionId)
            : null,
        amount: amountStr,
        amountPesewas,
        currency: typeof raw.currency === 'string' ? raw.currency.toUpperCase() : null,
        payerPartyIdType: payerObj && typeof payerObj.partyIdType === 'string' ? payerObj.partyIdType : null,
        payerPartyId: payerObj && typeof payerObj.partyId === 'string' ? payerObj.partyId : null,
        status: typeof raw.status === 'string' ? raw.status.toUpperCase() : 'UNKNOWN',
        reason: reasonRaw,
        environment: cfg.targetEnvironment,
        payerMessage: typeof raw.payerMessage === 'string' ? raw.payerMessage : null,
        payeeNote: typeof raw.payeeNote === 'string' ? raw.payeeNote : null,
        raw,
      };
    }

    throw (
      lastError ??
      new PaymentProviderError('MTN_STATUS_FAILED', 'Unable to verify transaction status with MTN MoMo.', 502)
    );
  }
}

export const defaultMtnMoMoProvider = new MTNMoMoProvider();
