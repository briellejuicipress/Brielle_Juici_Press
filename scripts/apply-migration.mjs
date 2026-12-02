import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool } from './lib/supabase-db.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(here, '../supabase/migrations');

function requestedMigration() {
  const args = process.argv.slice(2);
  let value = null;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--file') {
      if (value !== null || index + 1 >= args.length || args[index + 1].startsWith('--')) {
        throw new Error('--file requires a migration path');
      }
      value = args[++index];
    } else if (arg.startsWith('--file=')) {
      if (value !== null) throw new Error('Provide exactly one migration path');
      value = arg.slice('--file='.length);
    } else if (!arg.startsWith('-') && value === null) {
      value = arg;
    } else {
      throw new Error(`Unexpected argument: ${arg}`);
    }
  }

  if (!value) {
    throw new Error(
      'Usage: node scripts/apply-migration.mjs --file supabase/migrations/<version>_<name>.sql'
    );
  }

  return value;
}

function stop(message) {
  console.error(message);
  process.exitCode = 1;
}

let migrationPath;
let version;
let sql;

try {
  migrationPath = path.resolve(process.cwd(), requestedMigration());
  const relative = path.relative(migrationsDir, migrationPath);

  if (!relative || path.isAbsolute(relative) || relative.split(path.sep).includes('..')) {
    throw new Error('Migration path must be inside supabase/migrations.');
  }
  if (!migrationPath.endsWith('.sql') || !existsSync(migrationPath)) {
    throw new Error(`Migration file not found: ${migrationPath}`);
  }

  version = path.basename(migrationPath).match(/^(\d+)_/)?.[1];
  if (!version) throw new Error('Migration filename must start with a numeric version, e.g. 0017_name.sql.');

  sql = readFileSync(migrationPath, 'utf8').trim();
  if (!sql) throw new Error(`Migration file is empty: ${migrationPath}`);
} catch (error) {
  stop(`Migration aborted: ${error instanceof Error ? error.message : String(error)}`);
}

if (migrationPath && version && sql) {
  const pool = createPool();
  const client = await pool.connect();

  try {
    await client.query('begin');

    const ledger = await client.query(
      "select to_regclass('supabase_migrations.schema_migrations') as name"
    );

    if (ledger.rows[0]?.name) {
      await client.query('select pg_advisory_xact_lock(hashtext($1))', [`brielle-migration:${version}`]);
      const applied = await client.query(
        'select 1 from supabase_migrations.schema_migrations where version = $1',
        [version]
      );

      if (applied.rowCount > 0) {
        throw new Error(`Migration ${version} is already applied; refusing to reapply.`);
      }
    } else {
      console.warn(
        'supabase_migrations.schema_migrations is unavailable; cannot verify whether this migration was applied.'
      );
    }

    await client.query(sql);
    await client.query('commit');
    console.log(`Applied ${path.basename(migrationPath)}`);
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    console.error(`Migration failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
