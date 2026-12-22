# Backup and recovery

## Backup sources

- **Supabase point-in-time recovery (PITR):** use PITR where the plan provides it. Confirm the retention window and restore target before go-live.
- **Logical exports:** `npm run backup:dump -- --file <path>` uses Supabase CLI `db dump --remote` for a linked project (or `--remote=<ref>` when `SUPABASE_PROJECT_REF` is set). Store exports encrypted, outside the application repository.
- **pg_dump fallback:** set `BACKUP_DUMP_MODE=pg_dump` and `SUPABASE_DB_URL` to use `pg_dump` directly. The password is passed through `PGPASSWORD`, not in the command line.
- **Legacy source data:** `.data/brielle_all_orders.json` is the original legacy order dataset. `npm run db:import-legacy` and `npm run commerce:migrate-orders` are idempotent import paths; keep the original file until a remote migration is verified.

```bash
npm run backup:dump -- --file /secure/location/brielle-backup.sql
npx supabase login
npx supabase link --project-ref <project-ref>
npm run backup:dump -- --file /secure/location/brielle-backup.sql --remote=<project-ref>
BACKUP_DUMP_MODE=pg_dump npm run backup:dump -- --file /secure/location/brielle-backup.sql
npm run backup:verify -- --file /secure/location/brielle-backup.sql
```

`backup:verify` checks that the dump is non-empty and contains the expected `profiles`, `orders`, `payments`, `payment_webhook_events`, `payment_reconciliation_flags` and `coupon_redemptions` tables, the `create_brielle_order` and `apply_payment_transition` functions, and RLS enablement. Do not put database URLs, passwords or dump files into git.

## Restore procedure

1. Stop writes or enter a maintenance window; announce the incident per [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md).
2. Identify the last known-good restore point (PITR timestamp or verified dump).
3. Restore into a **new** Supabase project or database first; do not overwrite production blindly.
4. Apply any migrations newer than the backup in order (see [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md)) and regenerate types with `npm run db:types`.
5. Run `npm run db:verify`, `npm run db:verify-auth` and `npm run commerce:verify` against the restored target.
6. Re-point the application to the verified target only after data, auth and payment checks pass; then resume writes and reconcile pending payments via MTN Mobile Money Collections verification.
7. Preserve logs, reconciliation flags and a record of the restore point for the post-incident report.

```bash
# Example logical restore into an empty target database
pg_restore --clean --if-exists --dbname="$SUPABASE_DB_URL" brielle-backup.dump
```

## Verification status

A restore drill is **required before go-live** and has **not been performed** in this environment. Docker was unavailable, so no local Supabase integration or restore was executed. The restore procedure above is a runbook to execute and record, not a claim of a completed test.

See [PRODUCTION_READINESS_REPORT.md](PRODUCTION_READINESS_REPORT.md) and [ISSUE_REGISTER.md](ISSUE_REGISTER.md).
