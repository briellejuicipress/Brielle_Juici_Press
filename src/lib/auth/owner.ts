import 'server-only';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { logWarn } from '@/lib/logging';
import {
  isConfiguredOwnerUser,
  normalizeUuid,
  resolveConfiguredOwnerFromSources,
  type OwnerConfigurationState,
} from './owner-policy';

export interface ServerOwnerState extends OwnerConfigurationState {
  sessionEpoch: number;
  mfaRequired: boolean;
}

/**
 * Reads the configured single owner UUID from protected server-only sources
 * (APP_OWNER_USER_ID env and public.app_owner database table).
 * Never caches permissively and always fails closed on missing or mismatched config.
 */
export async function getConfiguredOwnerServer(): Promise<ServerOwnerState> {
  const envOwnerId = process.env.APP_OWNER_USER_ID ?? null;
  const normalizedEnvId = normalizeUuid(envOwnerId);

  let dbOwnerId: string | null = null;
  let sessionEpoch = 1;
  let mfaRequired = true;

  const admin = createSupabaseAdminClient();
  if (admin) {
    const { data, error } = await admin
      .from('app_owner')
      .select('owner_user_id, session_epoch, mfa_required')
      .eq('id', true)
      .maybeSingle();

    if (!error && data) {
      dbOwnerId = data.owner_user_id;
      sessionEpoch = Number.isFinite(data.session_epoch) ? Number(data.session_epoch) : 1;
      mfaRequired = data.mfa_required !== false;
    } else if (error && error.code !== 'PGRST116' && error.code !== '42P01') {
      logWarn('Failed to read app_owner configuration from database', {
        scope: 'auth.owner',
        code: error.code ?? 'db_error',
      });
    }
  }

  const resolved = resolveConfiguredOwnerFromSources({
    envOwnerId: envOwnerId ?? null,
    dbOwnerId,
  });

  if (resolved.mismatch) {
    logWarn('Owner configuration mismatch detected; failing closed', {
      scope: 'auth.owner',
      hasEnv: Boolean(normalizedEnvId),
      hasDb: Boolean(dbOwnerId),
    });
  }

  return {
    ...resolved,
    sessionEpoch,
    mfaRequired,
  };
}

export async function verifyConfiguredOwnerUser(
  userId: string | null | undefined
): Promise<{ ok: boolean; state: ServerOwnerState }> {
  const state = await getConfiguredOwnerServer();
  return {
    ok: isConfiguredOwnerUser(userId, state),
    state,
  };
}

export async function invalidateOwnerSessionsServer(
  ownerUserId: string,
  reason: string
): Promise<number> {
  const admin = createSupabaseAdminClient();
  if (!admin) return 1;

  const { data, error } = await admin.rpc('invalidate_owner_sessions', {
    p_owner_user_id: ownerUserId,
    p_reason: reason,
  });

  if (error) {
    logWarn('Unable to increment owner session epoch via RPC', {
      scope: 'auth.session',
      code: error.code ?? 'rpc_error',
    });
    return 1;
  }

  return typeof data === 'number' && Number.isFinite(data) ? data : 1;
}
