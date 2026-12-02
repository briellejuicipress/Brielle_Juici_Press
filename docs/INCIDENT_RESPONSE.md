# Incident response

## Triage

1. Classify severity: **SEV-1** (checkout/payment or data loss, broad outage), **SEV-2** (major admin or order disruption), **SEV-3** (degraded non-critical function).
2. Assign an incident owner and start a timestamped log. Use the user-visible `x-request-id` plus structured log entries in `src/lib/logging.ts` to trace requests.
3. Check recent deployments, database migration state, Paystack webhook results (`payment_webhook_events`) and reconciliation flags.
4. Freeze risky changes until the incident is contained.

## Common playbooks

### Payment or webhook incident

- Inspect `payment_webhook_events` for `rejected`, `unmatched-reference` or repeated retries; verify the signing secret configuration (current and previous secret).
- Check `payment_reconciliation_flags` for `AMOUNT_MISMATCH`, `CURRENCY_MISMATCH`, `MODE_MISMATCH`, `METADATA_MISMATCH`, `UNMATCHED_WEBHOOK`, refund anomalies and stale pending transactions.
- Verify affected references with Paystack before changing any order status. Never settle an order from an unverified client callback.
- Duplicate webhooks are acknowledged without changing state; investigate repeated 503 unmatched results as missing local payment records or wrong webhook environment.
- Run reconciliation after the provider and application are stable; escalate high-severity flags for manual review.

### Authorization or access incident

- Confirm Supabase configuration, session refresh through `src/proxy.ts`, role assignments and `src/app/admin/layout.tsx` / `requireAdminRoute()` guards.
- Inspect `api.authorization` logs and 401/403 rates. Revoke compromised sessions/users through Supabase and review `user_roles` changes in the admin audit log.
- Treat any exposure of `SUPABASE_SERVICE_ROLE_KEY`, Paystack secrets or `pin` / `pin_hash` as SEV-1 and rotate immediately.

### Data or database incident

- Stop writes where possible, capture logs and restore-point information, then follow [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md).
- Restore into a separate target first, apply missing migrations, run verification scripts, then switch traffic.
- After recovery, reconcile orders and payments and confirm no duplicate charges or settled-payment downgrades.

## Communication and closure

- Post internal status updates at a cadence matching severity; include impact, current action and next update time.
- Preserve the request IDs, log excerpts, flag IDs and provider references in the incident record.
- After containment, write a blameless postmortem with root cause, detection gaps, corrective actions and owners. Add any new finding to [ISSUE_REGISTER.md](ISSUE_REGISTER.md) and update [PRODUCTION_READINESS_REPORT.md](PRODUCTION_READINESS_REPORT.md).

See [MONITORING.md](MONITORING.md).
