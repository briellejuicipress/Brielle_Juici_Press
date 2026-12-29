import 'server-only';
import { getMtnMoMoConfig } from './mtn-momo-config.ts';
import { defaultMtnMoMoProvider } from './mtn-momo.ts';
import { PaymentProviderError, type PaymentProvider } from './payment-provider.ts';
import {
  applyPaymentTransition,
  createReconciliationFlag,
  listPaymentsForReconciliation,
  listReconciliationFlags,
} from './payment-store.ts';
import { verifyPayment } from './verify-payment.ts';

export interface ReconciliationSummary {
  checked: number;
  settled: number;
  failedOrExpired: number;
  stillPending: number;
  flagged: number;
  errors: Array<{ reference: string; error: string }>;
}

export async function runPaymentReconciliation(options?: {
  limit?: number;
  provider?: PaymentProvider;
}): Promise<ReconciliationSummary> {
  const cfg = getMtnMoMoConfig();
  const provider = options?.provider ?? defaultMtnMoMoProvider;
  const staleThresholdMs = cfg.maxPollDurationSeconds * 1000;

  const [candidates, existingFlags] = await Promise.all([
    listPaymentsForReconciliation(options?.limit ?? 40),
    listReconciliationFlags(),
  ]);

  const openFlagRefs = new Set(
    existingFlags
      .filter((flag) => (flag.status === 'open' || flag.status === 'investigating') && flag.reference)
      .map((flag) => flag.reference as string)
  );

  const summary: ReconciliationSummary = {
    checked: 0,
    settled: 0,
    failedOrExpired: 0,
    stillPending: 0,
    flagged: 0,
    errors: [],
  };

  for (const payment of candidates) {
    summary.checked += 1;
    try {
      const result = await verifyPayment({
        reference: payment.reference,
        bypassOwnership: true,
        source: 'reconcile',
        provider,
      });

      if (result.verified) {
        summary.settled += 1;
      } else if (
        result.payment.status === 'failed' ||
        result.payment.status === 'cancelled' ||
        result.payment.status === 'expired'
      ) {
        summary.failedOrExpired += 1;
      } else if (result.payment.status === 'requires_reconciliation') {
        summary.flagged += 1;
      } else {
        summary.stillPending += 1;
        const createdMs = Date.parse(payment.initiatedAt ?? payment.createdAt);
        const ageMs = Number.isFinite(createdMs) ? Date.now() - createdMs : 0;
        if (ageMs >= staleThresholdMs && !openFlagRefs.has(payment.reference)) {
          await createReconciliationFlag({
            reference: payment.reference,
            orderId: payment.orderId,
            flagType: 'stale_pending_payment',
            severity: 'medium',
            detail: `MTN MoMo transaction remained pending past ${cfg.maxPollDurationSeconds}s without terminal confirmation`,
            expected: {
              reference: payment.reference,
              amountPesewas: payment.amountPesewas,
              currency: payment.currency,
            },
            actual: {
              status: result.payment.status,
              providerStatus: result.payment.providerStatus,
              ageSeconds: Math.round(ageMs / 1000),
            },
          });
          openFlagRefs.add(payment.reference);
          summary.flagged += 1;
        }
      }
    } catch (err) {
      if (err instanceof PaymentProviderError && err.code === 'TRANSACTION_NOT_FOUND') {
        const ageMs = Date.now() - Date.parse(payment.initiatedAt ?? payment.createdAt);
        if (ageMs >= 5 * 60_000) {
          await applyPaymentTransition({
            eventKey: `mtn.reconcile.missing:${payment.reference}`,
            eventType: 'mtn.reconcile.missing_on_provider',
            reference: payment.reference,
            newStatus: 'requires_reconciliation',
            providerStatus: 'NOT_FOUND_ON_PROVIDER',
            details: {
              failureReason: 'Transaction reference was not found on MTN Collections status endpoint',
            },
          });
          if (!openFlagRefs.has(payment.reference)) {
            await createReconciliationFlag({
              reference: payment.reference,
              orderId: payment.orderId,
              flagType: 'missing_on_provider',
              severity: 'high',
              detail: 'Payment record was not found on MTN MoMo Collections after initiation',
              expected: { reference: payment.reference, amountPesewas: payment.amountPesewas },
              actual: { code: err.code },
            });
            openFlagRefs.add(payment.reference);
          }
          summary.flagged += 1;
          continue;
        }
      }
      summary.errors.push({
        reference: payment.reference,
        error: err instanceof Error ? err.message : 'Unable to reconcile payment',
      });
    }
  }

  return summary;
}
