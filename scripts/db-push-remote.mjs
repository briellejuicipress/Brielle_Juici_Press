import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';
import { buildRemoteDbUrl, describeRemoteDb, resolveRemoteDbConfig } from './lib/remote-db.mjs';

function resolveSupabaseCli() {
  const require = createRequire(import.meta.url);
  try {
    return require.resolve('supabase/dist/supabase.js');
  } catch {
    return path.join(process.cwd(), 'node_modules', 'supabase', 'dist', 'supabase.js');
  }
}

/**
 * Pushes migrations to the hosted Supabase project over its IPv4 pooler.
 *
 * Usage:
 *   npm run db:push:remote
 *   npm run db:push:remote -- --dry-run
 *
 * Reads SUPABASE_DB_URL / SUPABASE_DB_PASSWORD / SUPABASE_PROJECT_REF from
 * .env.local (loaded by the npm script) and SUPABASE_DB_POOLER_HOST when the
 * direct database host is IPv6-only.
 */
function main() {
  const forwarded = process.argv.slice(2);

  let target;
  try {
    target = resolveRemoteDbConfig();
  } catch (error) {
    console.error(`db:push:remote: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
    return;
  }

  const dbUrl = buildRemoteDbUrl(target);
  const cli = resolveSupabaseCli();
  const args = [cli, 'db', 'push', `--remote=${dbUrl}`, '--yes', ...forwarded];

  console.log(`db:push:remote -> ${describeRemoteDb(target)}`);
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env });

  if (result.error) {
    console.error(`db:push:remote: ${result.error.message}`);
    process.exitCode = 1;
    return;
  }
  process.exitCode = result.status ?? 1;
}

main();
