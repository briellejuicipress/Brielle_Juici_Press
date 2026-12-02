import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

function argument(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`Missing value for ${name}`);
  }
  return value;
}

function supabaseDump(output, remote) {
  const args = ['supabase', 'db', 'dump', '--remote'];
  if (remote) args[3] = `--remote=${remote}`;
  args.push('--schema', 'public', '--file', output);

  return spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', args, {
    stdio: 'inherit',
    env: process.env,
  });
}

function pgDump(output) {
  const connectionString = process.env.SUPABASE_DB_URL;
  if (!connectionString) {
    throw new Error('SUPABASE_DB_URL is required for the pg_dump fallback');
  }

  const parsed = new URL(connectionString);
  const args = [
    `--host=${parsed.hostname}`,
    `--port=${parsed.port || '5432'}`,
    `--username=${decodeURIComponent(parsed.username)}`,
    `--dbname=${decodeURIComponent(parsed.pathname.slice(1) || 'postgres')}`,
    '--schema=public',
    '--no-owner',
    '--no-privileges',
    `--file=${output}`,
  ];

  return spawnSync('pg_dump', args, {
    stdio: 'inherit',
    env: {
      ...process.env,
      PGPASSWORD: decodeURIComponent(parsed.password),
      PGSSLMODE: process.env.PGSSLMODE ?? 'require',
    },
  });
}

function main() {
  const file = argument('--file') ?? process.env.BACKUP_FILE;
  if (!file) {
    throw new Error('Provide --file <path> or set BACKUP_FILE');
  }

  const output = resolve(file);
  mkdirSync(dirname(output), { recursive: true });

  const mode = (argument('--mode') ?? process.env.BACKUP_DUMP_MODE ?? 'supabase').toLowerCase();
  const remote = argument('--remote') ?? process.env.SUPABASE_PROJECT_REF;

  let result;
  if (mode === 'supabase') {
    result = supabaseDump(output, remote);
  } else if (mode === 'pg_dump') {
    result = pgDump(output);
  } else {
    throw new Error('Unsupported backup mode; use supabase or pg_dump');
  }

  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
    return;
  }

  console.log(`Backup written to ${output}`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Backup failed');
  process.exit(1);
}
