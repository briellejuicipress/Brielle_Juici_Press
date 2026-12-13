import 'server-only';
import { verifyPaystackTransaction, PaystackError } from './paystack.ts';
import { createReconciliationFlag, listPaymentsForReconciliation } from './payment-store.ts';
import { normalizePaymentStatus, type PaymentRecord } from './payment-types.ts';

export interface ReconciliationSummary {
  examined: number;
  flagsCreated: number;
  flags: Array<{ reference: string; flagType: string; severity: 'low' | 'medium' | 'high' }>;
  providerErrors: number;
}

function flagTypeForStatus(payment: PaymentRecord): string | null {
  const status = normalizePaymentStatus(payment.status);
  if (status === 'successful' && !['paid', 'successful'].includes(payment.orderPaymentStatus)) {
    return 'SUCCESSFUL_PAYMENT_NOT_IN_ORDER';
  }
  if ((status === 'reversed' || status === 'refunded') && ['paid', 'successful'].includes(payment.orderPaymentStatus)) {
    return 'REVERSED_PAYMENT_STILL_PAID_IN_ORDER';
  }
  if (status === 'pending' || status === 'processing') return 'PENDING_TRANSACTION';
  if (status === 'failed' || status === 'abandoned') return 'FAILED_TRANSACTION';
  return null;
}

export async function runPaymentReconciliation(options: { limit?: number; pendingAfterMinutes?: number } = {}): Promise<ReconciliationSummary> {
  const payments = await listPaymentsForReconciliation(options.limit ?? 200);
  const summary: ReconciliationSummary = { examined: payments.length, flagsCreated: 0, flags: [], providerErrors: 0 };
  const pendingCutoff = Date.now() - (options.pendingAfterMinutes ?? 30) * 60_000;
  const seen = new Set<string>();

  const flag = async (
    payment: PaymentRecord,
    flagType: string,
    severity: 'low' | 'medium' | 'high',
    expected: Record<string, unknown>,
    actual: Record<string, unknown>,
    detail: string
  ) => {
    const created = await createReconciliationFlag({
      reference: payment.reference,
      orderId: payment.orderId,
      flagType,
      severity,
      expected,
      actual,
      detail,
    });
    if (created) {
      summary.flagsCreated += 1;
      summary.flags.push({ reference: payment.reference, flagType, severity });
    }
  };

  for (const payment of payments) {
    if (seen.has(payment.reference)) {
      await flag(
        payment,
        'DUPLICATE_REFERENCE',
        'high',
        { reference: payment.reference },
        { paymentId: payment.id },
        'The same payment reference appears on more than one local record.'
      );
      continue;
    }
    seen.add(payment.reference);

    const localFlag = flagTypeForStatus(payment);
    if (localFlag) {
      await flag(
        payment,
        localFlag,
        localFlag === 'SUCCESSFUL_PAYMENT_NOT_IN_ORDER' ? 'high' : 'medium',
        { status: payment.status, orderPaymentStatus: payment.orderPaymentStatus },
        { status: payment.status, orderPaymentStatus: payment.orderPaymentStatus, orderStatus: payment.orderStatus },
        'Local payment and order states disagree; no automatic correction applied.'
      );
    }

    if (
      (payment.status === 'pending' || payment.status === 'processing') &&
      new Date(payment.createdAt).getTime() < pendingCutoff
    ) {
      await flag(
        payment,
        'STALE_PENDING_TRANSACTION',
        'medium',
        { maxAgeMinutes: options.pendingAfterMinutes ?? 30 },
        { createdAt: payment.createdAt, status: payment.status },
        'Payment has remained pending beyond the expected authorization window.'
      );
    }

    try {
      const provider = await verifyPaystackTransaction(payment.reference);
      const providerAmount = typeof provider.raw.amount === 'number' ? provider.raw.amount : Number.NaN;
      const providerCurrency = typeof provider.raw.currency === 'string' ? provider.raw.currency : '';
      const providerReference = typeof provider.raw.reference === 'string' ? provider.raw.reference : '';

      if (providerReference !== payment.reference) {
        await flag(
          payment,
          'PROVIDER_REFERENCE_MISMATCH',
          'high',
          { reference: payment.reference },
          { reference: providerReference },
          'Paystack returned a different reference for this payment.'
        );
      }
      if (providerAmount !== payment.amountPesewas) {
        await flag(
          payment,
          'AMOUNT_MISMATCH',
          'high',
          { amountPesewas: payment.amountPesewas },
          { amountPesewas: providerAmount },
          'Verified Paystack amount differs from the BRIELLE payment record.'
        );
      }
      if (providerCurrency.toUpperCase() !== 'GHS' || payment.currency.toUpperCase() !== 'GHS') {
        await flag(
          payment,
          'CURRENCY_MISMATCH',
          'high',
          { currency: 'GHS' },
          { providerCurrency, localCurrency: payment.currency },
          'A non-GHS currency was observed during reconciliation.'
        );
      }
      if (provider.domain && provider.domain !== payment.mode) {
        await flag(
          payment,
          'MODE_MISMATCH',
          'high',
          { mode: payment.mode },
          { domain: provider.domain },
          'Paystack transaction environment differs from the stored payment mode.'
        );
      }
    } catch (error) {
      summary.providerErrors += 1;
      await flag(
        payment,
        error instanceof PaystackError && error.code === 'PROVIDER_REJECTED'
          ? 'UNMATCHED_TRANSACTION'
          : 'PROVIDER_LOOKUP_FAILED',
        'medium',
        { reference: payment.reference },
        { error: error instanceof Error ? error.message : 'unknown' },
        'Paystack could not confirm this transaction; flagged for authorized review.'
      );
    }
  }

  return summary;
}
