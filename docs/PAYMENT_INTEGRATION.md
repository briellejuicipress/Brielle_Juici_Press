# Payment integration

## Provider and modes

Direct **MTN Mobile Money Collections** handles online Mobile Money checkout alongside Cash on Delivery (`cod`). Historical database records from earlier provider integrations are preserved read-only for financial auditing, while all active payment processing routes through `PaymentProvider` (`src/lib/payments/payment-provider.ts`) and `MTNMoMoProvider` (`src/lib/payments/mtn-momo.ts`).

Environment configuration (`src/lib/payments/mtn-momo-config.ts`) defaults to `MTN_MOMO_ENVIRONMENT=sandbox` (`https://sandbox.momodeveloper.mtn.com`, `X-Target-Environment=sandbox`, `MTN_MOMO_CURRENCY=EUR` unless configured otherwise in sandbox). Ghana production live payments require `MTN_MOMO_ENVIRONMENT=production`, `MTN_MOMO_ALLOW_PRODUCTION=true`, approved Ghana merchant gateway URL (`MTN_MOMO_BASE_URL`), `MTN_MOMO_TARGET_ENVIRONMENT=mtnghana`, `MTN_MOMO_CURRENCY=GHS`, and merchant API credentials. All MTN credentials, subscription keys, and OAuth access tokens remain strictly server-side.

## Authentication and RequestToPay initialization

`MTNMoMoProvider.getAccessToken()` exchanges `Basic base64(MTN_MOMO_API_USER:MTN_MOMO_API_KEY)` + `Ocp-Apim-Subscription-Key` against `POST /collection/token/`, caches the token in memory with a 30-second expiry safety buffer, coalesces concurrent token refreshes, and refreshes once on `401`.

`POST /api/payments/initialize` (`src/app/api/payments/initialize/route.ts`) is authenticated and rate-limited (`payments:initialize`). `src/lib/payments/payment-validation.ts` accepts only `orderId`, `channel: 'mobile_money'`, `method: 'mtn_momo'`, `phone`, and `idempotencyKey`, rejecting client-supplied monetary/status fields via `rejectClientSuppliedMoneyFields()`.

`src/lib/payments/initialize-payment.ts` validates and normalizes Ghanaian phone numbers (`024`, `054`, `055`, `059`, `020`, `050`, and supported mobile prefixes) to MSISDN `233XXXXXXXXX`, reads the authoritative order total from PostgreSQL, generates a UUIDv4 `X-Reference-Id` and unique `externalTransactionId`, inserts/updates an `initiating` attempt row (blocking duplicate active prompts while allowing retries for failed/cancelled/expired attempts), and calls `POST /collection/v1_0/requesttopay`.

`HTTP 202 Accepted` transitions the attempt solely to `pending` (`PENDING` — awaiting handset approval) and instructs the customer: `"Check your phone and approve the MTN Mobile Money payment request."` It never marks an order as paid.

## Verification and state transitions

`GET /api/payments/verify?reference=...` (`src/app/api/payments/verify/route.ts`) queries `GET /collection/v1_0/requesttopay/{referenceId}` directly on MTN, validates `referenceId`, `externalId`, expected `currency`, and exact integer minor units (`amountPesewas`), and classifies `SUCCESSFUL`, `PENDING`, and `FAILED` reason codes (`REJECTED`, `EXPIRED`, `TRANSACTION_TIMED_OUT`, `NOT_ENOUGH_FUNDS`, `PAYER_NOT_FOUND`, etc.).

Mismatches create open `payment_reconciliation_flags` entries and transition unresolved payments to `requires_reconciliation` without marking orders paid. Valid state transitions run atomically inside PostgreSQL via `apply_payment_transition()` (`supabase/migrations/0024_mtn_momo_payments.sql`), supporting `created`, `initiating`, `pending`, `processing`, `successful`, `failed`, `cancelled`, `expired`, `abandoned`, `unknown`, `requires_reconciliation`, `reversed`, and `refunded` while preventing downgrades of settled payments.

## Callbacks (notification trigger only)

`PUT` and `POST /api/payments/mtn/callback` (`src/app/api/payments/mtn/callback/route.ts`) enforce rate limits and payload validation (`mtnCallbackSchema`), isolate unmatched notifications with `unmatchedCallbackEventKey()`, log immutable callback audit events, and **never trust callback payloads alone** to change order financial state. Every matched callback triggers server-to-server verification against `GET /collection/v1_0/requesttopay/{referenceId}` via `verifyPayment()`.

## Reconciliation and audit logging

`src/lib/payments/payment-reconciliation.ts` scans unresolved MTN MoMo attempts (`initiating`, `pending`, `processing`, `unknown`, `requires_reconciliation`), queries MTN Collections status API, settles confirmed transactions, flags missing-on-provider or stale pending transactions past `MTN_MOMO_MAX_POLL_SECONDS`, and persists immutable events in `payment_events` (`src/lib/payments/payment-audit.ts`). Administrative flag reviews require an explicit audit reason (`>= 5` characters) and cannot override settlement without authoritative MTN verification.

## Verification status

Unit tests verify phone normalization, integer pesewas math, configuration guardrails, mocked OAuth token caching, RequestToPay headers, status mapping, callback deduplication, and all 20 failure/mismatch scenarios. End-to-end live sandbox/production execution against MTN MoMo requires merchant onboarding credentials configured in deployment environment variables.

See [MONITORING.md](MONITORING.md) and [PRODUCTION_READINESS_REPORT.md](PRODUCTION_READINESS_REPORT.md).
