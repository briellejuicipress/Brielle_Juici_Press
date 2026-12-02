import pg from 'pg';

const { Pool } = pg;

function projectRefFromUrl(value) {
  try {
    const host = new URL(value).hostname;
    const match = host.match(/^([a-z0-9]{20})\.supabase\.co$/i);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export function getDbConfig() {
  const connectionString = process.env.SUPABASE_DB_URL?.trim();
  if (connectionString) {
    return {
      connectionString,
      ssl: { rejectUnauthorized: false },
    };
  }

  const ref =
    process.env.SUPABASE_PROJECT_REF?.trim() ??
    projectRefFromUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '');
  const password = process.env.SUPABASE_DB_PASSWORD;

  if (!ref) throw new Error('Set SUPABASE_DB_URL or SUPABASE_PROJECT_REF.');
  if (!password) throw new Error('Set SUPABASE_DB_PASSWORD or SUPABASE_DB_URL.');

  return {
    host: process.env.SUPABASE_DB_HOST?.trim() ?? `db.${ref}.supabase.co`,
    port: Number(process.env.SUPABASE_DB_PORT?.trim() ?? '5432'),
    database: process.env.SUPABASE_DB_NAME?.trim() ?? 'postgres',
    user: process.env.SUPABASE_DB_USER?.trim() ?? 'postgres',
    password,
    ssl: { rejectUnauthorized: false },
  };
}

export function createPool() {
  return new Pool({
    ...getDbConfig(),
    max: 1,
    connectionTimeoutMillis: 15_000,
    idleTimeoutMillis: 5_000,
  });
}
