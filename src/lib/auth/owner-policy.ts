const CANONICAL_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface OwnerConfigurationState {
  configured: boolean;
  mismatch: boolean;
  ownerUserId: string | null;
  source: 'both' | 'env' | 'database' | 'none';
}

export function normalizeUuid(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || !CANONICAL_UUID_REGEX.test(trimmed)) return null;
  return trimmed;
}

/**
 * Resolves the single immutable owner UUID across server environment and database config.
 * Fails closed whenever both sources disagree or neither source is configured.
 */
export function resolveConfiguredOwnerFromSources(input: {
  envOwnerId?: string | null;
  dbOwnerId?: string | null;
}): OwnerConfigurationState {
  const rawEnv = typeof input.envOwnerId === 'string' ? input.envOwnerId.trim() : '';
  const rawDb = typeof input.dbOwnerId === 'string' ? input.dbOwnerId.trim() : '';

  const envId = normalizeUuid(rawEnv);
  const dbId = normalizeUuid(rawDb);

  // If a non-empty env value is invalid UUID, fail closed cleanly instead of silently ignoring.
  if (rawEnv && !envId) {
    return { configured: false, mismatch: true, ownerUserId: null, source: 'none' };
  }
  if (rawDb && !dbId) {
    return { configured: false, mismatch: true, ownerUserId: null, source: 'none' };
  }

  if (envId && dbId) {
    if (envId !== dbId) {
      return { configured: false, mismatch: true, ownerUserId: null, source: 'none' };
    }
    return { configured: true, mismatch: false, ownerUserId: envId, source: 'both' };
  }

  if (dbId) {
    return { configured: true, mismatch: false, ownerUserId: dbId, source: 'database' };
  }

  if (envId) {
    return { configured: true, mismatch: false, ownerUserId: envId, source: 'env' };
  }

  return { configured: false, mismatch: false, ownerUserId: null, source: 'none' };
}

export function isConfiguredOwnerUser(
  candidateUserId: string | null | undefined,
  state: OwnerConfigurationState
): boolean {
  if (!state.configured || state.mismatch || !state.ownerUserId) return false;
  const normalized = normalizeUuid(candidateUserId);
  if (!normalized) return false;
  return normalized === state.ownerUserId;
}
