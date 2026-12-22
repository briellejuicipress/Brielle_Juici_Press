# Database migrations

## Location and ordering

Migrations live in `supabase/migrations/` and are applied in ascending numeric order. `supabase/seed.sql` is intentionally empty because `0005_seed_data.sql` already seeds local resets.

| Migration | Purpose |
| --- | --- |
| `0001_initial_schema.sql` | Enums, initial tables, constraints, indexes and RLS enablement. |
| `0002_roles_and_permissions.sql` | Role catalogue and `is_*` helper functions. |
| `0003_rls_policies.sql` | Per-table RLS policies. |
| `0004_functions_and_triggers.sql` | Profile bootstrap, `updated_at`, privilege guards and inventory ledger. |
| `0005_seed_data.sql` | Categories, products, inventory, settings, campaigns, coupons and legacy orders. |
| `0006_grants.sql` | API role grants for tables, sequences and functions. |
| `0007_security_hardening.sql` | Revokes anon EXECUTE on privileged functions; restricts `store_settings`. |
| `0008_phase02_security.sql` | Admin audit log, self-escalation triggers and protected order financial fields. |
| `0009_phase02_least_privilege.sql` | Removes inherited PUBLIC/anon EXECUTE grants and anon audit-table access. |
| `0010_phase03_commerce.sql` | Idempotency keys, coupon redemptions, transactional order RPC, product archive guard, GHS delivery config and product-image storage. |
| `0011_phase04_payments.sql` | Payment ledger, immutable payment events, webhook event log, reconciliation flags and transition RPC. |
| `0012_phase05_intelligence.sql` | Analytics views, RPCs and ledger foundation. |
| `0013_phase05_overview_fix.sql` | Overview RPC correction. |
| `0014_phase05_customers_fix.sql` | Customer analytics correction. |
| `0015_phase05_scorecards_fix.sql` | Scorecard analytics correction. |
| `0016_customer_order_realtime.sql` | Customer order real-time support. |
| `0017_phase06_hardening.sql` | Cancellation restock, order-item write guard, append-only audit log, least-privilege helper grants and migration ledger entry. |
| `0018_distributed_rate_limit.sql` | Distributed rate-limit buckets and login protection state. |
| `0019_canonical_catalog_and_variants.sql` | History marker only: the canonical catalog/variants schema was applied out-of-band, so no DDL is stored here (see the note below). |
| `0020_admin_owner_hardening.sql` | Single-owner binding (`app_owner`), admin session tracking (`admin_sessions`), auth lockouts (`auth_lockouts`), AAL2 owner checks and session invalidation RPCs. |
| `0024_mtn_momo_payments.sql` | Direct MTN MoMo payment fields (`external_transaction_id`, `customer_phone_number`, `financial_transaction_id`, `initiated_at`, `completed_at`, `last_verified_at`), lifecycle state machine (`can_transition_payment_status`), atomic `apply_payment_transition` RPC, and historical preservation. |

Ordering matters: `0007` must follow `0006` because `0006` re-exposes `assign_user_role` to `anon`; `0008` must follow `0007`; `0009` must follow `0008` so inherited grants are revoked; `0010` depends on `0002`, `0003`, `0005`, `0008` and `0009`. Later migrations depend on the commerce and payment schema established by `0010` and `0011`.

> **`0019` is a marker, not a reproducible migration.** The hosted project already had version `0019` (`canonical_catalog_and_variants`) applied outside the CLI, and its SQL was never stored in `supabase_migrations.schema_migrations.statements`. The local file keeps version numbering aligned so `db push` does not collide, but a local `db reset` will not rebuild those objects. Replace it with real DDL (for example from `supabase db pull`) when available.

## Applying migrations

Local stack (requires Docker):

```bash
npm run db:start
npm run db:reset
```

Remote project:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npm run db:push
```

If the linked project cannot be reached over IPv6, use `SUPABASE_DB_URL` (pooler connection string) or apply the affected migration in the Supabase SQL editor and mark it applied:

```bash
npx supabase migration repair --status applied <migration-number> --project-ref <ref>
```

Hosted projects whose direct host `db.<ref>.supabase.co` resolves to IPv6 only cannot be reached from IPv4-only networks. Push through the IPv4 pooler instead:

```bash
npm run db:push:remote -- --dry-run   # preview
npm run db:push:remote                # apply
```

`scripts/db-push-remote.mjs` derives `postgres.<ref>` credentials from `SUPABASE_DB_URL`/`SUPABASE_DB_PASSWORD` + `SUPABASE_PROJECT_REF` and targets `SUPABASE_DB_POOLER_HOST` (session mode, port 5432). `npm run db:push` still targets the linked/local project and requires Docker for a local stack.

`npm run db:migrate-phase05 -- supabase/migrations/<version>_<name>.sql` runs `scripts/apply-migration.mjs`. The script now requires an explicit migration path, refuses paths outside `supabase/migrations/`, checks the migration ledger and uses an advisory lock before applying. Regenerate types with `npm run db:types` after schema changes.

## Verification

```bash
npm run db:verify
npm run db:verify-auth
npm run security:verify
npm run commerce:verify
```

Expected `db:verify-auth` result: 22/22 checks passing, 12 legacy orders and 27 legacy order items, with no temporary accounts left behind. `commerce:verify` reports `schemaReady: false` until `0010` is applied.

Docker was unavailable in this environment: no local Supabase integration or restore was executed. The hosted project is verified through the Supabase CLI: migrations `0001`–`0020` are applied, the `0017` guard functions/triggers/index and the `0020` owner/session/lockout objects are present, and generated types were refreshed. Restore capability remains unproven.

See [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md) and [TESTING.md](TESTING.md).
