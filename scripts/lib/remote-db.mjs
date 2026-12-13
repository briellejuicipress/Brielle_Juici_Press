import pg from 'pg';

/**
 * Default IPv4 pooler for projects whose direct `db.<ref>.supabase.co` host is
 * IPv6-only. Override with SUPABASE_DB_POOLER_HOST (see Supabase Dashboard ->
 * Project Settings -> Database -> Connection pooling).
 */
const DEFAULT_POOLER_HOST = 'aws-1-eu-west-1.pooler.supabase.com';

function parseDbUrl(value) {
  try {
    const url = new URL(value);
    return {
      host: url.hostname,
      port: url.port ? Number(url.port) : 5432,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, '') || 'postgres',
    };
  } catch {
    return null;
  }
}

function projectRefFromUrl(value) {
  try {
    const host = new URL(value).hostname;
    const match = host.match(/^([a-z0-9]{20})\.supabase\.co$/i);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

/**
 * Resolves a session-mode (port 5432) IPv4 pooler connection from the existing
 * Supabase env vars. Password/ref can come from discrete vars or a
 * SUPABASE_DB_URL.
 */
export function resolveRemoteDbConfig(env = process.env) {
  const parsed = env.SUPABASE_DB_URL?.trim() ? parseDbUrl(env.SUPABASE_DB_URL.trim()) : null;

  let projectRef = (env.SUPABASE_PROJECT_REF ?? '').trim();
  let password = (env.SUPABASE_DB_PASSWORD ?? '').trim();
  let database = 'postgres';
  let port = Number((env.SUPABASE_DB_PORT ?? '').trim() || 5432);

  if (parsed) {
    if (!password) password = parsed.password;
    if (!projectRef) {
      const direct = parsed.host.match(/^db\.([a-z0-9]+)\.supabase\.co$/i);
      const pooled = parsed.user.match(/^postgres\.([a-z0-9]+)$/i);
      projectRef = (direct?.[1] ?? pooled?.[1] ?? '').trim();
    }
    database = parsed.database || 'postgres';
    if (!env.SUPABASE_DB_PORT && parsed.port) port = parsed.port;
  }

  if (!projectRef) {
    projectRef = projectRefFromUrl(env.NEXT_PUBLIC_SUPABASE_URL ?? '') ?? '';
  }

  if (!projectRef) {
    throw new Error('Missing SUPABASE_PROJECT_REF (or NEXT_PUBLIC_SUPABASE_URL to derive it).');
  }
  if (!password) {
    throw new Error('Missing SUPABASE_DB_PASSWORD (or a SUPABASE_DB_URL that contains it).');
  }

  const explicitPooler = (env.SUPABASE_DB_POOLER_HOST ?? '').trim();
  const poolerHost =
    explicitPooler ||
    (parsed && /\.pooler\.supabase\.com$/i.test(parsed.host) ? parsed.host : DEFAULT_POOLER_HOST);

  return {
    host: poolerHost,
    port,
    database,
    user: `postgres.${projectRef}`,
    password,
    projectRef,
  };
}

export function buildRemoteDbUrl(config) {
  const user = encodeURIComponent(config.user);
  const password = encodeURIComponent(config.password);
  return `postgresql://${user}:${password}@${config.host}:${config.port}/${config.database}`;
}

/** Safe, credential-free description for logs. */
export function describeRemoteDb(config) {
  return `${config.host}:${config.port}/${config.database} (project ${config.projectRef})`;
}

export function createRemoteClient(config) {
  return new pg.Client({
    ...config,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15_000,
  });
}
