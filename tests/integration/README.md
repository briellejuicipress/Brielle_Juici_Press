# Integration tests

`db-contracts.test.mjs` is opt-in and read-only. It only queries `information_schema`, `pg_class`, `pg_proc`, `profiles`, and `user_roles`; it never writes data and never calls external payment APIs.

Run it only against a database you are allowed to inspect:

```bash
RUN_DB_INTEGRATION=1 SUPABASE_DB_URL=... npm run test:integration
```

Windows PowerShell equivalent:

```powershell
$env:RUN_DB_INTEGRATION='1'; $env:SUPABASE_DB_URL='...'; npm run test:integration
```

Without `RUN_DB_INTEGRATION=1`, the suite is skipped. You can supply `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` instead of `SUPABASE_DB_URL`.

This scaffolding expects a `test:integration` npm script that runs `node --test tests/integration/*.test.mjs`.
