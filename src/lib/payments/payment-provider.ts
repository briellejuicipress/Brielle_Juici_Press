import type {
  PaymentEnvironmentMode,
  ProviderTransactionStatusResponse,
} from './payment-types.ts';

export class PaymentProviderError extends Error {
  readonly code: string;
  readonly status: number;
  readonly retryable: boolean;

  constructor(code: string, message: string, status = 502, retryable = false) {
    super(message);
    this.name = 'PaymentProviderError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

export interface RequestToPayInput {
  referenceId: string;
  externalId: string;
  amountPesewas: number;
  currency: string;
  payerMsisdn: string;
  payerMessage: string;
  payeeNote: string;
}

export interface RequestToPayResult {
  accepted: boolean;
  provider: string;
  mode: PaymentEnvironmentMode;
  referenceId: string;
  externalId: string;
  providerStatus: 'PENDING';
  environment: string;
  callbackUrlUsed: boolean;
}

export interface PaymentProvider {
  readonly id: string;
  isAvailable(): boolean;
  getMode(): PaymentEnvironmentMode;
  getCurrency(): string;
  requestToPay(input: RequestToPayInput): Promise<RequestToPayResult>;
  getTransactionStatus(referenceId: string): Promise<ProviderTransactionStatusResponse>;
}
