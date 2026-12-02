# Payment integration

## Provider and modes

Paystack handles card checkout and Ghana Mobile Money. Amounts sent to Paystack are integer pesewas derived from the authoritative database order total (GHS only). Test mode is the default; live mode requires both `PAYSTACK_MODE=live` and `PAYSTACK_ALLOW_LIVE=true`, with matching `sk_live_` / `pk_live_` keys. Mobile Money requires `PAYSTACK_MOBILE_MONEY_ENABLED=true` after merchant enablement.

## Initialization and idempotency

`POST /api/payments/initialize` is authenticated and rate limited (`src/app/api/payments/initialize/route.ts:9-11`). The request schema (`src/lib/payments/payment-validation.ts:81-89`) accepts only `orderId`, `channel`, optional `mobileProvider` and `phone`, and `idempotencyKey`; money and status fields are rejected (`:130-147`).

`src/lib/payments/initialize-payment.ts` reads the order from the database, rejects already-paid orders, computes pesewas, and looks up an existing payment by `metadata->>idempotencyKey` via `getPaymentByIdempotencyKey()` (`src/lib/payments/payment-store.ts:219-230`). A duplicate key with the same order, customer, amount, mode and payment method reuses the reference and cached authorization URL (card) or display text (Mobile Money). Conflicting details return `IDEMPOTENCY_CONFLICT` (409); settled payments return `PAYMENT_ALREADY_SETTLED` (409).

## Verification and state transitions

`src/lib/payments/verify-payment.ts` checks ownership, loads the authoritative order, rejects amount/currency disagreements with a high-severity reconciliation flag, then verifies the transaction with Paystack. Provider verification checks reference, amount, currency, mode (`domain`) and metadata (`src/lib/payments/payment-validation.ts:176-207`). Duplicate settled transitions short-circuit early with `ALREADY_SETTLED` (`src/lib/payments/verify-payment.ts:106-117`).

Payment state transitions are applied through the database RPC `apply_payment_transition` (`src/lib/payments/payment-store.ts:501-534`). The database state machine prevents downgrading settled payments (`0011_phase04_payments.sql`). Supported states include `pending`, `processing`, `successful`, `paid`, `failed`, `abandoned`, `reversed` and `refunded`.

## Webhooks

`POST /api/payments/webhook` reads the raw body (max 1 MB), rate-limits requests and verifies signatures (`src/app/api/payments/webhook/route.ts`). `src/lib/payments/webhook-signature.ts` supports:

- current `paystack-signature` header with timestamp tolerance of 300 seconds and HMAC-SHA512 over `timestamp.body`, accepting current and previous `PAYSTACK_WEBHOOK_SECRET` values and multiple `v1` entries;
- legacy `x-paystack-signature` HMAC-SHA512 over the raw body with configured secret keys;
- constant-time comparison and distinct rejection reasons.

Processing behavior (`src/lib/payments/process-payment-webhook.ts`):

- Signature failures return 401 and are recorded in `payment_webhook_events` as rejected.
- Unhandled events are recorded as ignored and return 200.
- Unmatched references use `unmatchedWebhookEventKey()` (a distinct `unmatched:<bodyHash>` key), create an `UNMATCHED_WEBHOOK` high-severity flag, and return HTTP 503 so Paystack can retry (`:158-181`). They no longer claim the normal computed event key.
- `charge.success` only transitions after full provider validation; validation failures create high-severity flags and do not fulfill the order.
- Refund, dispute and reversal events derive status from provider data; refunds larger than the payment create a `REFUND_EXCEEDS_PAYMENT` flag (`:274-285`).
- Stale and duplicate events are acknowledged without changing state.

## Reconciliation and monitoring

`src/lib/payments/payment-reconciliation.ts` scans payments, queries Paystack for current status, and flags mismatches (amount, currency, reference, mode, duplicate reference, stale pending, unmatched transaction). Flags are stored in `payment_reconciliation_flags` (`src/lib/payments/payment-store.ts:606-628`) and can be reviewed from `/admin/payments`. The webhook event log records signature mode, key ID, body hash, processing status and attempts.

## Verification status

No live Paystack transaction was verified. Test-mode code paths, signature handling and webhook rejection behavior were checked locally only, and no production deployment was performed. Switching `PAYSTACK_MODE` to `live` remains an explicit, separately authorized release step; end-to-end live payment verification remains a release blocker.

See [MONITORING.md](MONITORING.md) and [PRODUCTION_READINESS_REPORT.md](PRODUCTION_READINESS_REPORT.md).
