import process from 'node:process';
import { createClient } from '@supabase/supabase-js';
import { createRemoteClient, describeRemoteDb, resolveRemoteDbConfig } from './lib/remote-db.mjs';

/**
 * Provisions the single configured application owner.
 *
 * Because local/remote migrations (0020) make admin access fail closed, an
 * owner must exist in BOTH auth.users and public.app_owner, and hold an admin
 * role, before any /admin route works.
 *
 * Usage (loads .env.local via the npm script):
 *   npm run owner:list
 *   npm run owner:provision -- --email admin@example.com            # preview
 *   npm run owner:provision -- --email admin@example.com --apply    # write
 *   npm run owner:provision -- --user-id <uuid> --apply
 *   npm run owner:provision -- --email admin@example.com --create --password '<strong-pw>' --apply
 *
 * The admin account should normally sign up through the app first; --create is
 * only a convenience for bootstrapping and requires a password you choose.
 */

const ALLOWED_ROLES = new Set(['admin', 'super_admin']);

function parseArgs(argv) {
  const out = {
    apply: false,
    list: false,
    create: false,
    help: false,
    email: null,
    userId: null,
    role: 'super_admin',
    password: null,
    name: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') out.apply = true;
    else if (arg === '--list') out.list = true;
    else if (arg === '--create') out.create = true;
    else if (arg === '--help' || arg === '-h') out.help = true;
    else if (arg === '--email') out.email = argv[++i] ?? null;
    else if (arg.startsWith('--email=')) out.email = arg.slice('--email='.length);
    else if (arg === '--user-id') out.userId = argv[++i] ?? null;
    else if (arg.startsWith('--user-id=')) out.userId = arg.slice('--user-id='.length);
    else if (arg === '--role') out.role = argv[++i] ?? 'super_admin';
    else if (arg.startsWith('--role=')) out.role = arg.slice('--role='.length);
    else if (arg === '--password') out.password = argv[++i] ?? null;
    else if (arg.startsWith('--password=')) out.password = arg.slice('--password='.length);
    else if (arg === '--name') out.name = argv[++i] ?? null;
    else if (arg.startsWith('--name=')) out.name = arg.slice('--name='.length);
    else throw new Error(`Unknown argument: ${arg}`);
  }

  return out;
}

function usage() {
  console.log(`Provision the single application owner.

  --list                     Show auth users, roles, and the current app_owner.
  --email <email>            Target owner by email (recommended).
  --user-id <uuid>           Target owner by auth.users id.
  --role <admin|super_admin> Role to grant (default: super_admin).
  --create                   Create the auth user if it does not exist.
  --password <password>      Password for --create.
  --name <full name>         Profile display name (default: derived from email).
  --apply                    Actually write changes (default is a preview).
  -h, --help                 Show this help.`);
}

async function findUser(client, { email, userId }) {
  if (userId) {
    const r = await client.query(
      'select id, email, email_confirmed_at from auth.users where id = $1',
      [userId]
    );
    return r.rows[0] ?? null;
  }
  const r = await client.query(
    'select id, email, email_confirmed_at from auth.users where lower(email) = lower($1)',
    [email]
  );
  return r.rows[0] ?? null;
}

async function listState(client) {
  const users = await client.query(
    'select id, email, created_at, last_sign_in_at, email_confirmed_at from auth.users order by created_at desc'
  );
  const roles = await client.query('select user_id, role from public.user_roles order by role, user_id');
  const owner = await client.query('select owner_user_id, session_epoch, mfa_required from public.app_owner where id = true');

  const rolesByUser = new Map();
  for (const row of roles.rows) {
    const list = rolesByUser.get(row.user_id) ?? [];
    list.push(row.role);
    rolesByUser.set(row.user_id, list);
  }

  console.log(`Auth users: ${users.rowCount}`);
  for (const u of users.rows) {
    const userRoles = rolesByUser.get(u.id) ?? [];
    const confirmed = u.email_confirmed_at ? 'confirmed' : 'unconfirmed';
    console.log(
      `  ${u.id}  ${u.email}  [${confirmed}]  last_sign_in=${u.last_sign_in_at ?? 'never'}  roles=${userRoles.length ? userRoles.join(',') : 'customer(none)'}`
    );
  }

  if (owner.rowCount) {
    const o = owner.rows[0];
    console.log(`app_owner: ${o.owner_user_id}  epoch=${o.session_epoch}  mfa_required=${o.mfa_required}`);
  } else {
    console.log('app_owner: (not provisioned)');
  }
}

async function ensureUserExists(client, args) {
  const existing = await findUser(client, args);
  if (existing) return existing;

  if (!args.create) {
    console.error(
      `No auth user found for ${args.userId ? `id ${args.userId}` : `email ${args.email}`}.\n` +
        'The admin must sign up in the app first, or pass --create --password <password> to create the account now.'
    );
    return null;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error('--create requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
    return null;
  }
  if (!args.email || !args.password) {
    console.error('--create requires --email and --password.');
    return null;
  }
  if (args.password.length < 8) {
    console.error('--create password must be at least 8 characters.');
    return null;
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await admin.auth.admin.createUser({
    email: args.email,
    password: args.password,
    email_confirm: true,
  });

  if (error) {
    console.error(`Failed to create auth user: ${error.message}`);
    return null;
  }

  console.log(`Created auth user ${data.user.id} <${args.email}>`);
  return findUser(client, { email: args.email, userId: data.user.id });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    usage();
    return;
  }
  if (!ALLOWED_ROLES.has(args.role)) {
    throw new Error(`--role must be one of ${[...ALLOWED_ROLES].join(', ')}`);
  }

  const config = resolveRemoteDbConfig();
  const client = createRemoteClient(config);
  await client.connect();
  console.log(`Target: ${describeRemoteDb(config)}`);

  try {
    if (args.list) {
      await listState(client);
      return;
    }

    if (!args.email && !args.userId) {
      usage();
      throw new Error('Provide --email or --user-id (or use --list).');
    }

    const user = await ensureUserExists(client, args);
    if (!user) {
      process.exitCode = 1;
      return;
    }

    const currentRoles = (
      await client.query('select role from public.user_roles where user_id = $1', [user.id])
    ).rows.map((r) => r.role);
    const currentOwner = (
      await client.query('select owner_user_id from public.app_owner where id = true')
    ).rows[0];

    console.log(`Owner candidate: ${user.id}  <${user.email}>`);
    console.log(`  roles: ${currentRoles.length ? currentRoles.join(',') : '(none)'}`);
    console.log(`  current app_owner: ${currentOwner?.owner_user_id ?? '(not provisioned)'}`);
    console.log(`  will grant role: ${args.role}`);

    if (!args.apply) {
      console.log('\nPreview only. Re-run with --apply to write these changes.');
      return;
    }

    await client.query('begin');
    try {
      const fullName = args.name ?? args.email?.split('@')[0] ?? '';

      await client.query(
        `insert into public.profiles (id, email, full_name, account_status)
         values ($1, $2, $3, 'active')
         on conflict (id) do update
           set email = excluded.email,
               full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end,
               account_status = 'active'`,
        [user.id, user.email, fullName]
      );

      // app_owner must be written before user_roles because the 0020 guard
      // trigger only allows admin roles for the provisioned owner.
      await client.query(
        `insert into public.app_owner (id, owner_user_id)
         values (true, $1)
         on conflict (id) do update
           set owner_user_id = excluded.owner_user_id, updated_at = now()`,
        [user.id]
      );

      await client.query(
        `insert into public.user_roles (user_id, role, granted_by)
         values ($1, $2::public.user_role, $1)
         on conflict (user_id, role) do nothing`,
        [user.id, args.role]
      );

      await client.query('commit');
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    }

    console.log('\nOwner provisioned successfully.');
    console.log(`Set APP_OWNER_USER_ID=${user.id} in .env.local and in your hosting provider.`);
    console.log('The owner must also enroll MFA (TOTP) to satisfy the AAL2 requirement for /admin.');
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`owner:provision failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
