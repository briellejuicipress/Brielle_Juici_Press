import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { recordSecurityAudit } from '@/lib/security/server-audit';
import { decryptAdPlatformToken, encryptAdPlatformToken } from './ad-integrations';
import {
  SOCIAL_PLATFORM_CAPABILITIES,
  validateSocialPostForPlatforms,
} from './social-capabilities';
import {
  SOCIAL_PLATFORMS,
  type ExperienceSocialAccountDto,
  type ExperienceSocialMetricSummary,
  type ExperienceSocialPostRecord,
  type ExperienceSocialPublishAttemptRecord,
  type SocialPlatform,
} from './types';

function resolveSocialOAuthSecretKey(): Buffer {
  const seed =
    process.env.EXPERIENCE_TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    '';
  if (!seed) {
    throw new Error('Server encryption key material is not configured');
  }
  return createHash('sha256').update(`brielle-social-oauth:${seed}`).digest();
}

export function getMissingSocialEnvVars(platform: SocialPlatform): string[] {
  const reqs = SOCIAL_PLATFORM_CAPABILITIES[platform].requiredEnvVars;
  return reqs.filter((key) => !process.env[key]?.trim());
}

export function createPkceChallenge(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

export function signSocialOAuthCookiePayload(params: {
  platform: SocialPlatform;
  actorId: string;
  pkceVerifier: string;
}): string {
  const nonce = randomBytes(16).toString('hex');
  const expiresAt = Date.now() + 10 * 60_000;
  const payload = `${params.platform}.${params.actorId}.${nonce}.${expiresAt}.${params.pkceVerifier}`;
  const sig = createHmac('sha256', resolveSocialOAuthSecretKey())
    .update(payload)
    .digest('hex');
  return `${payload}.${sig}`;
}

export function verifySocialOAuthCookiePayload(params: {
  cookieValue: string;
  returnedState: string;
  expectedPlatform: SocialPlatform;
  expectedActorId: string;
}): { ok: boolean; pkceVerifier?: string } {
  if (!params.cookieValue || !params.returnedState) return { ok: false };
  const parts = params.cookieValue.split('.');
  if (parts.length !== 6) return { ok: false };

  const [platform, actorId, nonce, expStr, pkceVerifier, sig] = parts;
  if (platform !== params.expectedPlatform || actorId !== params.expectedActorId) {
    return { ok: false };
  }
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) {
    return { ok: false };
  }

  // Returned state parameter equals `${platform}.${actorId}.${nonce}.${expStr}.${sig}` or the nonce
  const payload = `${platform}.${actorId}.${nonce}.${expStr}.${pkceVerifier}`;
  const expectedSig = createHmac('sha256', resolveSocialOAuthSecretKey())
    .update(payload)
    .digest('hex');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return { ok: false };
  }

  const expectedReturnedState = `${platform}.${nonce}.${sig.slice(0, 16)}`;
  const retBuf = Buffer.from(params.returnedState, 'utf8');
  const expRetBuf = Buffer.from(expectedReturnedState, 'utf8');
  if (retBuf.length !== expRetBuf.length || !timingSafeEqual(retBuf, expRetBuf)) {
    return { ok: false };
  }

  return { ok: true, pkceVerifier };
}

export function extractSocialOAuthStateParam(cookiePayload: string): string {
  const parts = cookiePayload.split('.');
  if (parts.length !== 6) return '';
  const [platform, , nonce, , , sig] = parts;
  return `${platform}.${nonce}.${sig.slice(0, 16)}`;
}

function mapSocialAccountDto(
  platform: SocialPlatform,
  row?: Record<string, unknown> | null
): ExperienceSocialAccountDto {
  const capability = SOCIAL_PLATFORM_CAPABILITIES[platform];
  const missingEnvVars = getMissingSocialEnvVars(platform);
  const envConfigured = missingEnvVars.length === 0;
  const hasStoredToken = Boolean(row?.token_ciphertext);
  const tokenExpiresAt = typeof row?.token_expires_at === 'string' ? row.token_expires_at : null;
  const refreshExpiresAt =
    typeof row?.refresh_expires_at === 'string' ? row.refresh_expires_at : null;

  const nowMs = Date.now();
  const expMs = tokenExpiresAt ? Date.parse(tokenExpiresAt) : NaN;
  const isTokenExpired = Boolean(hasStoredToken && Number.isFinite(expMs) && expMs <= nowMs);
  const isTokenExpiringSoon = Boolean(
    hasStoredToken &&
      Number.isFinite(expMs) &&
      expMs > nowMs &&
      expMs - nowMs <= 7 * 24 * 60 * 60 * 1000
  );

  const rawStatus =
    typeof row?.connection_status === 'string' ? row.connection_status : 'disconnected';

  const connectionStatus: ExperienceSocialAccountDto['connectionStatus'] = hasStoredToken
    ? isTokenExpired
      ? 'expired'
      : isTokenExpiringSoon
        ? 'expiring_soon'
        : rawStatus === 'error'
          ? 'error'
          : 'connected'
    : rawStatus === 'revoked'
      ? 'revoked'
      : rawStatus === 'error'
        ? 'error'
        : envConfigured
          ? 'oauth_configured'
          : 'disconnected';

  const grantedScopes = Array.isArray(row?.granted_scopes)
    ? row.granted_scopes.map(String)
    : [];
  const requiredScopes = [...capability.requiredScopes];
  const missingScopes = hasStoredToken
    ? requiredScopes.filter((s) => !grantedScopes.includes(s))
    : requiredScopes;

  return {
    platform,
    displayName: capability.displayName,
    connectionStatus,
    envConfigured,
    missingEnvVars,
    externalAccountId:
      typeof row?.external_account_id === 'string' ? row.external_account_id : null,
    handle: typeof row?.handle === 'string' ? row.handle : null,
    accountName: typeof row?.account_name === 'string' ? row.account_name : null,
    profileUrl: typeof row?.profile_url === 'string' ? row.profile_url : null,
    accountType: typeof row?.account_type === 'string' ? row.account_type : 'standard',
    defaultBoardId: typeof row?.default_board_id === 'string' ? row.default_board_id : null,
    grantedScopes,
    requiredScopes,
    missingScopes,
    hasStoredToken,
    tokenExpiresAt,
    refreshExpiresAt,
    isTokenExpiringSoon,
    isTokenExpired,
    lastVerifiedAt: typeof row?.last_verified_at === 'string' ? row.last_verified_at : null,
    lastSyncedAt: typeof row?.last_synced_at === 'string' ? row.last_synced_at : null,
    lastError: typeof row?.last_error === 'string' ? row.last_error : null,
    capability,
    updatedAt:
      typeof row?.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
  };
}

export async function listSocialAccountsOperational(): Promise<{
  accounts: ExperienceSocialAccountDto[];
  schemaReady: boolean;
}> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) {
    return {
      accounts: SOCIAL_PLATFORMS.map((p) => mapSocialAccountDto(p, null)),
      schemaReady: false,
    };
  }

  const { data, error } = await supabase
    .from('experience_social_accounts')
    .select(
      'platform,display_name,connection_status,external_account_id,handle,account_name,profile_url,account_type,default_board_id,granted_scopes,required_scopes,token_ciphertext,token_expires_at,refresh_expires_at,last_verified_at,last_synced_at,last_error,updated_at'
    );

  if (error) {
    return {
      accounts: SOCIAL_PLATFORMS.map((p) => mapSocialAccountDto(p, null)),
      schemaReady: false,
    };
  }

  const byPlatform = new Map<string, Record<string, unknown>>();
  for (const row of (data ?? []) as Array<Record<string, unknown>>) {
    if (typeof row.platform === 'string') {
      byPlatform.set(row.platform, row);
    }
  }

  return {
    accounts: SOCIAL_PLATFORMS.map((p) => mapSocialAccountDto(p, byPlatform.get(p) ?? null)),
    schemaReady: true,
  };
}

export function buildSocialOAuthStart(params: {
  platform: SocialPlatform;
  redirectUri: string;
  state: string;
  pkceChallenge: string;
}):
  | { configured: true; authorizeUrl: string }
  | { configured: false; missingEnvVars: string[] } {
  const missingEnvVars = getMissingSocialEnvVars(params.platform);
  if (missingEnvVars.length > 0) {
    return { configured: false, missingEnvVars };
  }

  const scopes = SOCIAL_PLATFORM_CAPABILITIES[params.platform].requiredScopes;

  switch (params.platform) {
    case 'instagram':
    case 'facebook': {
      const url = new URL('https://www.facebook.com/v20.0/dialog/oauth');
      url.searchParams.set('client_id', process.env.SOCIAL_META_APP_ID!.trim());
      url.searchParams.set('redirect_uri', params.redirectUri);
      url.searchParams.set('state', params.state);
      url.searchParams.set('scope', scopes.join(','));
      url.searchParams.set('response_type', 'code');
      return { configured: true, authorizeUrl: url.toString() };
    }
    case 'tiktok': {
      const url = new URL('https://www.tiktok.com/v2/auth/authorize/');
      url.searchParams.set('client_key', process.env.SOCIAL_TIKTOK_CLIENT_KEY!.trim());
      url.searchParams.set('redirect_uri', params.redirectUri);
      url.searchParams.set('state', params.state);
      url.searchParams.set('scope', scopes.join(','));
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('code_challenge', params.pkceChallenge);
      url.searchParams.set('code_challenge_method', 'S256');
      return { configured: true, authorizeUrl: url.toString() };
    }
    case 'youtube': {
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.searchParams.set('client_id', process.env.SOCIAL_GOOGLE_CLIENT_ID!.trim());
      url.searchParams.set('redirect_uri', params.redirectUri);
      url.searchParams.set('state', params.state);
      url.searchParams.set('scope', scopes.join(' '));
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('access_type', 'offline');
      url.searchParams.set('prompt', 'consent');
      url.searchParams.set('code_challenge', params.pkceChallenge);
      url.searchParams.set('code_challenge_method', 'S256');
      return { configured: true, authorizeUrl: url.toString() };
    }
    case 'x': {
      const url = new URL('https://twitter.com/i/oauth2/authorize');
      url.searchParams.set('client_id', process.env.SOCIAL_X_CLIENT_ID!.trim());
      url.searchParams.set('redirect_uri', params.redirectUri);
      url.searchParams.set('state', params.state);
      url.searchParams.set('scope', scopes.join(' '));
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('code_challenge', params.pkceChallenge);
      url.searchParams.set('code_challenge_method', 'S256');
      return { configured: true, authorizeUrl: url.toString() };
    }
    case 'pinterest': {
      const url = new URL('https://www.pinterest.com/oauth/');
      url.searchParams.set('client_id', process.env.SOCIAL_PINTEREST_APP_ID!.trim());
      url.searchParams.set('redirect_uri', params.redirectUri);
      url.searchParams.set('state', params.state);
      url.searchParams.set('scope', scopes.join(','));
      url.searchParams.set('response_type', 'code');
      return { configured: true, authorizeUrl: url.toString() };
    }
  }
}

export async function exchangeAndStoreSocialOAuthToken(params: {
  platform: SocialPlatform;
  code: string;
  redirectUri: string;
  pkceVerifier: string;
  actorId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) return { ok: false, error: 'Database unavailable' };

  const missing = getMissingSocialEnvVars(params.platform);
  if (missing.length > 0) {
    return { ok: false, error: `Missing server env vars: ${missing.join(', ')}` };
  }

  let accessToken = '';
  let refreshToken: string | null = null;
  let expiresAtIso: string | null = null;
  let grantedScopes: string[] = [...SOCIAL_PLATFORM_CAPABILITIES[params.platform].requiredScopes];
  let externalAccountId: string | null = null;
  let accountName: string | null = null;
  let handle: string | null = null;

  try {
    if (params.platform === 'instagram' || params.platform === 'facebook') {
      const url = new URL('https://graph.facebook.com/v20.0/oauth/access_token');
      url.searchParams.set('client_id', process.env.SOCIAL_META_APP_ID!.trim());
      url.searchParams.set('client_secret', process.env.SOCIAL_META_APP_SECRET!.trim());
      url.searchParams.set('redirect_uri', params.redirectUri);
      url.searchParams.set('code', params.code);
      const res = await fetch(url, { method: 'GET' });
      const body = (await res.json()) as {
        access_token?: string;
        expires_in?: number;
        error?: { message?: string };
      };
      if (!res.ok || !body.access_token) {
        return { ok: false, error: body.error?.message || 'Meta OAuth token exchange failed' };
      }
      accessToken = body.access_token;
      if (body.expires_in) {
        expiresAtIso = new Date(Date.now() + body.expires_in * 1000).toISOString();
      }
      const meRes = await fetch(
        `https://graph.facebook.com/v20.0/me/accounts?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(accessToken)}`
      ).catch(() => null);
      if (meRes?.ok) {
        const meJson = (await meRes.json()) as {
          data?: Array<{
            id?: string;
            name?: string;
            instagram_business_account?: { id?: string; username?: string };
          }>;
        };
        const firstPage = meJson.data?.[0];
        if (params.platform === 'facebook' && firstPage?.id) {
          externalAccountId = firstPage.id;
          accountName = firstPage.name ?? 'Facebook Page';
        } else if (
          params.platform === 'instagram' &&
          firstPage?.instagram_business_account?.id
        ) {
          externalAccountId = firstPage.instagram_business_account.id;
          handle = firstPage.instagram_business_account.username
            ? `@${firstPage.instagram_business_account.username}`
            : null;
          accountName = handle ?? 'Instagram Business';
        }
      }
    } else if (params.platform === 'tiktok') {
      const form = new URLSearchParams({
        client_key: process.env.SOCIAL_TIKTOK_CLIENT_KEY!.trim(),
        client_secret: process.env.SOCIAL_TIKTOK_CLIENT_SECRET!.trim(),
        code: params.code,
        grant_type: 'authorization_code',
        redirect_uri: params.redirectUri,
        code_verifier: params.pkceVerifier,
      });
      const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
      });
      const body = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        open_id?: string;
        scope?: string;
        error_description?: string;
      };
      if (!res.ok || !body.access_token) {
        return { ok: false, error: body.error_description || 'TikTok OAuth exchange failed' };
      }
      accessToken = body.access_token;
      refreshToken = body.refresh_token ?? null;
      externalAccountId = body.open_id ?? null;
      if (body.scope) grantedScopes = body.scope.split(',').map((s) => s.trim());
      if (body.expires_in) {
        expiresAtIso = new Date(Date.now() + body.expires_in * 1000).toISOString();
      }
    } else if (params.platform === 'youtube') {
      const form = new URLSearchParams({
        code: params.code,
        client_id: process.env.SOCIAL_GOOGLE_CLIENT_ID!.trim(),
        client_secret: process.env.SOCIAL_GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: params.redirectUri,
        grant_type: 'authorization_code',
        code_verifier: params.pkceVerifier,
      });
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
      });
      const body = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        scope?: string;
        error_description?: string;
      };
      if (!res.ok || !body.access_token) {
        return { ok: false, error: body.error_description || 'YouTube OAuth exchange failed' };
      }
      accessToken = body.access_token;
      refreshToken = body.refresh_token ?? null;
      if (body.scope) grantedScopes = body.scope.split(/\s+/).filter(Boolean);
      if (body.expires_in) {
        expiresAtIso = new Date(Date.now() + body.expires_in * 1000).toISOString();
      }
      const chRes = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
        { headers: { Authorization: `Bearer ${accessToken}` } }
      ).catch(() => null);
      if (chRes?.ok) {
        const chJson = (await chRes.json()) as {
          items?: Array<{ id?: string; snippet?: { title?: string; customUrl?: string } }>;
        };
        const ch = chJson.items?.[0];
        if (ch?.id) {
          externalAccountId = ch.id;
          accountName = ch.snippet?.title ?? 'YouTube Channel';
          handle = ch.snippet?.customUrl ?? null;
        }
      }
    } else if (params.platform === 'x') {
      const basic = Buffer.from(
        `${process.env.SOCIAL_X_CLIENT_ID!.trim()}:${process.env.SOCIAL_X_CLIENT_SECRET!.trim()}`
      ).toString('base64');
      const form = new URLSearchParams({
        code: params.code,
        grant_type: 'authorization_code',
        redirect_uri: params.redirectUri,
        code_verifier: params.pkceVerifier,
      });
      const res = await fetch('https://api.twitter.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basic}`,
        },
        body: form,
      });
      const body = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        scope?: string;
        error_description?: string;
      };
      if (!res.ok || !body.access_token) {
        return { ok: false, error: body.error_description || 'X OAuth exchange failed' };
      }
      accessToken = body.access_token;
      refreshToken = body.refresh_token ?? null;
      if (body.scope) grantedScopes = body.scope.split(/\s+/).filter(Boolean);
      if (body.expires_in) {
        expiresAtIso = new Date(Date.now() + body.expires_in * 1000).toISOString();
      }
      const userRes = await fetch('https://api.twitter.com/2/users/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch(() => null);
      if (userRes?.ok) {
        const userJson = (await userRes.json()) as {
          data?: { id?: string; name?: string; username?: string };
        };
        if (userJson.data?.id) {
          externalAccountId = userJson.data.id;
          accountName = userJson.data.name ?? 'X Account';
          handle = userJson.data.username ? `@${userJson.data.username}` : null;
        }
      }
    } else if (params.platform === 'pinterest') {
      const basic = Buffer.from(
        `${process.env.SOCIAL_PINTEREST_APP_ID!.trim()}:${process.env.SOCIAL_PINTEREST_APP_SECRET!.trim()}`
      ).toString('base64');
      const form = new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        redirect_uri: params.redirectUri,
      });
      const res = await fetch('https://api.pinterest.com/v5/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basic}`,
        },
        body: form,
      });
      const body = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        scope?: string;
        message?: string;
      };
      if (!res.ok || !body.access_token) {
        return { ok: false, error: body.message || 'Pinterest OAuth exchange failed' };
      }
      accessToken = body.access_token;
      refreshToken = body.refresh_token ?? null;
      if (body.scope) grantedScopes = body.scope.split(',').map((s) => s.trim());
      if (body.expires_in) {
        expiresAtIso = new Date(Date.now() + body.expires_in * 1000).toISOString();
      }
    }

    const tokenCiphertext = encryptAdPlatformToken(accessToken);
    const refreshCiphertext = refreshToken ? encryptAdPlatformToken(refreshToken) : null;
    const nowIso = new Date().toISOString();

    await supabase
      .from('experience_social_accounts')
      .update({
        connection_status: 'connected',
        external_account_id: externalAccountId,
        handle,
        account_name: accountName,
        granted_scopes: grantedScopes,
        required_scopes: [...SOCIAL_PLATFORM_CAPABILITIES[params.platform].requiredScopes],
        token_ciphertext: tokenCiphertext,
        refresh_token_ciphertext: refreshCiphertext,
        token_expires_at: expiresAtIso,
        last_verified_at: nowIso,
        last_error: null,
        connected_by: params.actorId,
      })
      .eq('platform', params.platform);

    await supabase.from('experience_audit_log').insert({
      actor_id: params.actorId,
      entity_type: 'social_account',
      entity_id: params.platform,
      action: 'oauth_connected',
      to_status: 'connected',
      details: { platform: params.platform, grantedScopes },
    });

    await recordSecurityAudit('experience.social_account.connected', {
      actorId: params.actorId,
      details: { platform: params.platform },
    });

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'OAuth exchange error',
    };
  }
}

export async function updateSocialAccountSettings(
  platform: SocialPlatform,
  patch: {
    externalAccountId?: string | null;
    handle?: string | null;
    accountName?: string | null;
    accountType?: string;
    defaultBoardId?: string | null;
  },
  actorId: string
): Promise<ExperienceSocialAccountDto> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) throw new Error('Database service unavailable');

  const updates: Record<string, unknown> = {};
  if (patch.externalAccountId !== undefined) updates.external_account_id = patch.externalAccountId;
  if (patch.handle !== undefined) updates.handle = patch.handle;
  if (patch.accountName !== undefined) updates.account_name = patch.accountName;
  if (patch.accountType !== undefined) updates.account_type = patch.accountType;
  if (patch.defaultBoardId !== undefined) updates.default_board_id = patch.defaultBoardId;

  const { data, error } = await supabase
    .from('experience_social_accounts')
    .update(updates)
    .eq('platform', platform)
    .select(
      'platform,display_name,connection_status,external_account_id,handle,account_name,profile_url,account_type,default_board_id,granted_scopes,required_scopes,token_ciphertext,token_expires_at,refresh_expires_at,last_verified_at,last_synced_at,last_error,updated_at'
    )
    .single();

  if (error || !data) throw new Error('Failed to update social account settings');

  await supabase.from('experience_audit_log').insert({
    actor_id: actorId,
    entity_type: 'social_account',
    entity_id: platform,
    action: 'update_account_config',
    details: updates,
  });

  return mapSocialAccountDto(platform, data as Record<string, unknown>);
}

export async function disconnectSocialAccount(
  platform: SocialPlatform,
  actorId: string
): Promise<ExperienceSocialAccountDto> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) throw new Error('Database service unavailable');

  const { data: existing } = await supabase
    .from('experience_social_accounts')
    .select('token_ciphertext')
    .eq('platform', platform)
    .maybeSingle();

  if (existing && typeof (existing as { token_ciphertext?: unknown }).token_ciphertext === 'string') {
    try {
      const token = decryptAdPlatformToken(
        (existing as { token_ciphertext: string }).token_ciphertext
      );
      if (platform === 'youtube' && token) {
        await fetch(
          `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
          { method: 'POST' }
        ).catch(() => undefined);
      } else if ((platform === 'instagram' || platform === 'facebook') && token) {
        await fetch(
          `https://graph.facebook.com/v20.0/me/permissions?access_token=${encodeURIComponent(token)}`,
          { method: 'DELETE' }
        ).catch(() => undefined);
      }
    } catch {
      // Proceed cleanly to wipe ciphertext locally even if upstream revoke times out
    }
  }

  const { data } = await supabase
    .from('experience_social_accounts')
    .update({
      connection_status: 'revoked',
      token_ciphertext: null,
      refresh_token_ciphertext: null,
      token_expires_at: null,
      refresh_expires_at: null,
      last_error: null,
    })
    .eq('platform', platform)
    .select(
      'platform,display_name,connection_status,external_account_id,handle,account_name,profile_url,account_type,default_board_id,granted_scopes,required_scopes,token_ciphertext,token_expires_at,refresh_expires_at,last_verified_at,last_synced_at,last_error,updated_at'
    )
    .single();

  await supabase.from('experience_audit_log').insert({
    actor_id: actorId,
    entity_type: 'social_account',
    entity_id: platform,
    action: 'disconnect_and_revoke',
    to_status: 'revoked',
    details: { platform },
  });

  await recordSecurityAudit('experience.social_account.revoked', {
    actorId,
    details: { platform },
  });

  return mapSocialAccountDto(platform, (data as Record<string, unknown>) ?? null);
}

export async function refreshSocialAccountToken(
  platform: SocialPlatform,
  actorId: string
): Promise<{ ok: boolean; account: ExperienceSocialAccountDto; message: string }> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) throw new Error('Database service unavailable');

  const { data: row } = await supabase
    .from('experience_social_accounts')
    .select('*')
    .eq('platform', platform)
    .maybeSingle();

  const currentDto = mapSocialAccountDto(platform, (row as Record<string, unknown>) ?? null);
  const refreshCiphertext =
    typeof row?.refresh_token_ciphertext === 'string' ? row.refresh_token_ciphertext : null;

  if (!currentDto.hasStoredToken || !refreshCiphertext) {
    return {
      ok: false,
      account: currentDto,
      message: `${currentDto.displayName} does not have an active refresh token. Reauthorize via OAuth to obtain fresh credentials.`,
    };
  }

  const refreshToken = decryptAdPlatformToken(refreshCiphertext);
  let newAccess = '';
  let newRefresh: string | null = refreshToken;
  let expiresAtIso: string | null = null;

  try {
    if (platform === 'youtube') {
      const form = new URLSearchParams({
        client_id: process.env.SOCIAL_GOOGLE_CLIENT_ID?.trim() || '',
        client_secret: process.env.SOCIAL_GOOGLE_CLIENT_SECRET?.trim() || '',
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      });
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
      });
      const body = (await res.json()) as { access_token?: string; expires_in?: number };
      if (!res.ok || !body.access_token) throw new Error('Google refresh token rejected');
      newAccess = body.access_token;
      if (body.expires_in) expiresAtIso = new Date(Date.now() + body.expires_in * 1000).toISOString();
    } else if (platform === 'x') {
      const basic = Buffer.from(
        `${process.env.SOCIAL_X_CLIENT_ID?.trim() || ''}:${process.env.SOCIAL_X_CLIENT_SECRET?.trim() || ''}`
      ).toString('base64');
      const form = new URLSearchParams({
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      });
      const res = await fetch('https://api.twitter.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basic}`,
        },
        body: form,
      });
      const body = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
      };
      if (!res.ok || !body.access_token) throw new Error('X refresh token rejected');
      newAccess = body.access_token;
      newRefresh = body.refresh_token ?? refreshToken;
      if (body.expires_in) expiresAtIso = new Date(Date.now() + body.expires_in * 1000).toISOString();
    } else {
      return {
        ok: false,
        account: currentDto,
        message: `${currentDto.displayName} requires direct OAuth reauthorization when tokens expire.`,
      };
    }

    const { data: updated } = await supabase
      .from('experience_social_accounts')
      .update({
        connection_status: 'connected',
        token_ciphertext: encryptAdPlatformToken(newAccess),
        refresh_token_ciphertext: newRefresh ? encryptAdPlatformToken(newRefresh) : null,
        token_expires_at: expiresAtIso,
        last_verified_at: new Date().toISOString(),
        last_error: null,
      })
      .eq('platform', platform)
      .select(
        'platform,display_name,connection_status,external_account_id,handle,account_name,profile_url,account_type,default_board_id,granted_scopes,required_scopes,token_ciphertext,token_expires_at,refresh_expires_at,last_verified_at,last_synced_at,last_error,updated_at'
      )
      .single();

    await supabase.from('experience_audit_log').insert({
      actor_id: actorId,
      entity_type: 'social_account',
      entity_id: platform,
      action: 'refresh_token',
      to_status: 'connected',
      details: { platform },
    });

    return {
      ok: true,
      account: mapSocialAccountDto(platform, (updated as Record<string, unknown>) ?? null),
      message: `${currentDto.displayName} token refreshed cleanly.`,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Token refresh failed';
    await supabase
      .from('experience_social_accounts')
      .update({ connection_status: 'error', last_error: errMsg })
      .eq('platform', platform);
    return { ok: false, account: currentDto, message: errMsg };
  }
}

export async function syncSocialAccountMetrics(
  platform: SocialPlatform,
  actorId: string
): Promise<{
  ok: boolean;
  blocked?: boolean;
  message: string;
  account: ExperienceSocialAccountDto;
}> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) throw new Error('Database service unavailable');

  const { data: row } = await supabase
    .from('experience_social_accounts')
    .select('*')
    .eq('platform', platform)
    .maybeSingle();

  const account = mapSocialAccountDto(platform, (row as Record<string, unknown>) ?? null);
  if (account.connectionStatus !== 'connected' || !account.hasStoredToken || account.isTokenExpired) {
    return {
      ok: false,
      blocked: true,
      account,
      message: account.missingEnvVars.length
        ? `${account.displayName} is not connected (missing ${account.missingEnvVars.join(', ')}). Sync skipped without fabricating engagement data.`
        : `${account.displayName} has no valid active OAuth session. Connect or reauthorize before syncing.`,
    };
  }

  const token = decryptAdPlatformToken(String(row?.token_ciphertext));
  const today = new Date().toISOString().slice(0, 10);

  try {
    if (platform === 'youtube' && account.externalAccountId) {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${encodeURIComponent(account.externalAccountId)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const body = (await res.json()) as {
        items?: Array<{
          statistics?: { viewCount?: string; subscriberCount?: string };
        }>;
      };
      if (!res.ok) throw new Error('YouTube API rejected statistics sync');
      const stats = body.items?.[0]?.statistics;
      await supabase.from('experience_social_metrics').upsert(
        {
          platform: 'youtube',
          post_id: null,
          recorded_date: today,
          views: stats?.viewCount ? Number(stats.viewCount) : null,
          followers_count: stats?.subscriberCount ? Number(stats.subscriberCount) : null,
          source: 'youtube_analytics_api',
          is_connected_verified: true,
        },
        { onConflict: 'platform,recorded_date' }
      );
    } else if (platform === 'x') {
      const res = await fetch(
        'https://api.twitter.com/2/users/me?user.fields=public_metrics',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const body = (await res.json()) as {
        data?: { public_metrics?: { followers_count?: number } };
        title?: string;
      };
      if (!res.ok) throw new Error(body.title || 'X API sync rejected');
      await supabase.from('experience_social_metrics').upsert(
        {
          platform: 'x',
          post_id: null,
          recorded_date: today,
          followers_count: body.data?.public_metrics?.followers_count ?? null,
          source: 'x_api_v2',
          is_connected_verified: true,
        },
        { onConflict: 'platform,recorded_date' }
      );
    } else {
      await supabase
        .from('experience_social_accounts')
        .update({ last_synced_at: new Date().toISOString(), last_error: null })
        .eq('platform', platform);
      return {
        ok: true,
        account,
        message: `${account.displayName} OAuth session verified; link an external Page/Account ID to pull insights.`,
      };
    }

    const { data: refreshedRow } = await supabase
      .from('experience_social_accounts')
      .update({ last_synced_at: new Date().toISOString(), last_error: null })
      .eq('platform', platform)
      .select(
        'platform,display_name,connection_status,external_account_id,handle,account_name,profile_url,account_type,default_board_id,granted_scopes,required_scopes,token_ciphertext,token_expires_at,refresh_expires_at,last_verified_at,last_synced_at,last_error,updated_at'
      )
      .single();

    await supabase.from('experience_audit_log').insert({
      actor_id: actorId,
      entity_type: 'social_account',
      entity_id: platform,
      action: 'sync_metrics',
      details: { platform },
    });

    return {
      ok: true,
      account: mapSocialAccountDto(platform, (refreshedRow as Record<string, unknown>) ?? null),
      message: `Synced verified analytics for ${account.displayName}.`,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Platform metrics sync failed';
    await supabase
      .from('experience_social_accounts')
      .update({ last_error: errMsg })
      .eq('platform', platform);
    return { ok: false, blocked: true, account, message: errMsg };
  }
}

export async function listSocialMetricsOperational(): Promise<{
  metrics: ExperienceSocialMetricSummary[];
  schemaReady: boolean;
}> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) return { metrics: [], schemaReady: false };

  const { data, error } = await supabase
    .from('experience_social_metrics')
    .select('*')
    .order('recorded_date', { ascending: false })
    .limit(200);

  if (error) return { metrics: [], schemaReady: false };

  const metrics: ExperienceSocialMetricSummary[] = (
    (data ?? []) as Array<Record<string, unknown>>
  ).map((row) => ({
    id: String(row.id ?? ''),
    platform: (row.platform ?? 'instagram') as SocialPlatform,
    postId: typeof row.post_id === 'string' ? row.post_id : null,
    campaignId: typeof row.campaign_id === 'string' ? row.campaign_id : null,
    recordedDate: String(row.recorded_date ?? ''),
    impressions: typeof row.impressions === 'number' ? row.impressions : null,
    reach: typeof row.reach === 'number' ? row.reach : null,
    likes: typeof row.likes === 'number' ? row.likes : null,
    comments: typeof row.comments === 'number' ? row.comments : null,
    shares: typeof row.shares === 'number' ? row.shares : null,
    saves: typeof row.saves === 'number' ? row.saves : null,
    views: typeof row.views === 'number' ? row.views : null,
    clicks: typeof row.clicks === 'number' ? row.clicks : null,
    followersCount: typeof row.followers_count === 'number' ? row.followers_count : null,
    source: (row.source ?? 'instagram_graph_api') as ExperienceSocialMetricSummary['source'],
    isConnectedVerified: Boolean(row.is_connected_verified),
  }));

  return { metrics, schemaReady: true };
}

export async function dispatchSocialPostPublish(params: {
  post: ExperienceSocialPostRecord;
  platforms: SocialPlatform[];
  actorId: string;
}): Promise<{
  finalStatus: 'published' | 'partially_published' | 'failed';
  attempts: ExperienceSocialPublishAttemptRecord[];
  failureSummary: string | null;
}> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) throw new Error('Database service unavailable');

  const { accounts } = await listSocialAccountsOperational();
  const accountMap = new Map(accounts.map((a) => [a.platform, a]));
  const validation = validateSocialPostForPlatforms({
    contentFormat: params.post.contentFormat,
    caption: params.post.caption,
    hashtags: params.post.hashtags,
    videoTitle: params.post.videoTitle,
    mediaKind: params.post.mediaKind,
    mediaUrls: params.post.mediaUrls,
    targetPlatforms: params.platforms,
    accounts,
    platformOverrides: params.post.platformOverrides,
  });

  const { data: tokenRows } = await supabase
    .from('experience_social_accounts')
    .select('platform,token_ciphertext,external_account_id,default_board_id');
  const tokenMap = new Map<string, Record<string, unknown>>(
    ((tokenRows ?? []) as Array<Record<string, unknown>>).map((r) => [String(r.platform), r])
  );

  const attemptRows: Array<Record<string, unknown>> = [];
  const nextAttemptNum = (params.post.retryCount || 0) + 1;

  for (const platform of params.platforms) {
    const cap = SOCIAL_PLATFORM_CAPABILITIES[platform];
    const acc = accountMap.get(platform);
    const blockingIssue = validation.issues.find(
      (i) => i.platform === platform && i.severity === 'error'
    );

    if (blockingIssue) {
      attemptRows.push({
        post_id: params.post.id,
        platform,
        attempt_number: nextAttemptNum,
        status: 'blocked',
        error_code: blockingIssue.code,
        error_message: blockingIssue.message,
        http_status: 422,
        triggered_by: params.actorId,
        completed_at: new Date().toISOString(),
      });
      continue;
    }

    const tokenRow = tokenMap.get(platform);
    const tokenCipher =
      typeof tokenRow?.token_ciphertext === 'string' ? tokenRow.token_ciphertext : null;

    if (!acc || acc.connectionStatus !== 'connected' || !tokenCipher) {
      attemptRows.push({
        post_id: params.post.id,
        platform,
        attempt_number: nextAttemptNum,
        status: 'blocked',
        error_code: 'OAUTH_NOT_CONNECTED',
        error_message: acc?.missingEnvVars.length
          ? `${cap.displayName} server OAuth credentials missing (${acc.missingEnvVars.join(', ')}). Never marking unconfigured platform as published.`
          : `${cap.displayName} OAuth account is not connected yet.`,
        http_status: 412,
        triggered_by: params.actorId,
        completed_at: new Date().toISOString(),
      });
      continue;
    }

    const accessToken = decryptAdPlatformToken(tokenCipher);
    const fullCaption = [
      (params.post.platformOverrides?.[platform]?.caption ?? params.post.caption).trim(),
      params.post.hashtags.join(' '),
    ]
      .filter(Boolean)
      .join('\n\n')
      .slice(0, cap.maxCaptionLength);

    try {
      let externalPostId = '';
      let externalPostUrl: string | null = null;

      if (platform === 'facebook') {
        const pageId = acc.externalAccountId;
        if (!pageId) throw new Error('Facebook Page ID not configured on connected account.');
        const res = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(pageId)}/feed`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: fullCaption,
            access_token: accessToken,
          }),
        });
        const body = (await res.json()) as { id?: string; error?: { message?: string } };
        if (!res.ok || !body.id) {
          throw new Error(body.error?.message || `Facebook API error (${res.status})`);
        }
        externalPostId = body.id;
      } else if (platform === 'x') {
        const res = await fetch('https://api.twitter.com/2/tweets', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ text: fullCaption.slice(0, 280) }),
        });
        const body = (await res.json()) as {
          data?: { id?: string };
          detail?: string;
          title?: string;
        };
        if (!res.ok || !body.data?.id) {
          throw new Error(body.detail || body.title || `X API error (${res.status})`);
        }
        externalPostId = body.data.id;
        externalPostUrl = `https://x.com/i/web/status/${body.data.id}`;
      } else if (platform === 'pinterest') {
        const boardId =
          params.post.platformOverrides?.pinterest?.boardId || acc.defaultBoardId;
        if (!boardId) throw new Error('Pinterest Board ID required before creating Pin.');
        const mediaUrl = params.post.mediaUrls[0];
        if (!mediaUrl?.startsWith('https://')) {
          throw new Error('Pinterest API v5 requires a public https:// media URL.');
        }
        const res = await fetch('https://api.pinterest.com/v5/pins', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            board_id: boardId,
            title: (params.post.videoTitle || params.post.title).slice(0, 100),
            description: fullCaption.slice(0, 500),
            media_source: { source_type: 'image_url', url: mediaUrl },
          }),
        });
        const body = (await res.json()) as { id?: string; message?: string };
        if (!res.ok || !body.id) {
          throw new Error(body.message || `Pinterest API error (${res.status})`);
        }
        externalPostId = body.id;
        externalPostUrl = `https://www.pinterest.com/pin/${body.id}/`;
      } else if (platform === 'instagram') {
        const igUserId = acc.externalAccountId;
        if (!igUserId) {
          throw new Error('Instagram Business Account ID is not linked to your Meta OAuth token.');
        }
        const mediaUrl = params.post.mediaUrls[0];
        if (!mediaUrl?.startsWith('https://')) {
          throw new Error('Instagram Graph API requires a public https:// image or video URL.');
        }
        const isVideo = params.post.mediaKind === 'video' || params.post.contentFormat === 'reel';
        const createRes = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(igUserId)}/media`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(
              isVideo
                ? {
                    media_type: params.post.contentFormat === 'story' ? 'STORIES' : 'REELS',
                    video_url: mediaUrl,
                    caption: fullCaption,
                    access_token: accessToken,
                  }
                : {
                    ...(params.post.contentFormat === 'story' ? { media_type: 'STORIES' } : {}),
                    image_url: mediaUrl,
                    caption: fullCaption,
                    access_token: accessToken,
                  }
            ),
          }
        );
        const container = (await createRes.json()) as {
          id?: string;
          error?: { message?: string };
        };
        if (!createRes.ok || !container.id) {
          throw new Error(container.error?.message || 'Instagram media container failed');
        }
        const pubRes = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(igUserId)}/media_publish`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              creation_id: container.id,
              access_token: accessToken,
            }),
          }
        );
        const pubJson = (await pubRes.json()) as {
          id?: string;
          error?: { message?: string };
        };
        if (!pubRes.ok || !pubJson.id) {
          throw new Error(pubJson.error?.message || 'Instagram media publish failed');
        }
        externalPostId = pubJson.id;
      } else {
        throw new Error(
          `${cap.displayName} direct binary video upload requires an approved channel/audit media stream; verify app permissions and upload directly or sync webhook status.`
        );
      }

      attemptRows.push({
        post_id: params.post.id,
        platform,
        attempt_number: nextAttemptNum,
        status: 'published',
        external_post_id: externalPostId,
        external_post_url: externalPostUrl,
        http_status: 200,
        triggered_by: params.actorId,
        completed_at: new Date().toISOString(),
      });
    } catch (err) {
      attemptRows.push({
        post_id: params.post.id,
        platform,
        attempt_number: nextAttemptNum,
        status: 'failed',
        error_code: 'PLATFORM_API_ERROR',
        error_message: err instanceof Error ? err.message : 'Publishing request rejected by platform',
        http_status: 502,
        triggered_by: params.actorId,
        completed_at: new Date().toISOString(),
      });
    }
  }

  const { data: insertedAttempts } = await supabase
    .from('experience_social_publish_attempts')
    .insert(attemptRows)
    .select('*');

  const mappedAttempts: ExperienceSocialPublishAttemptRecord[] = (
    (insertedAttempts ?? attemptRows) as Array<Record<string, unknown>>
  ).map((row) => ({
    id: String(row.id ?? ''),
    postId: String(row.post_id ?? params.post.id),
    platform: (row.platform ?? 'instagram') as SocialPlatform,
    attemptNumber: Number(row.attempt_number ?? nextAttemptNum),
    status: (row.status ?? 'failed') as ExperienceSocialPublishAttemptRecord['status'],
    externalPostId: typeof row.external_post_id === 'string' ? row.external_post_id : null,
    externalPostUrl: typeof row.external_post_url === 'string' ? row.external_post_url : null,
    errorCode: typeof row.error_code === 'string' ? row.error_code : null,
    errorMessage: typeof row.error_message === 'string' ? row.error_message : null,
    httpStatus: typeof row.http_status === 'number' ? row.http_status : null,
    triggeredBy: typeof row.triggered_by === 'string' ? row.triggered_by : null,
    attemptedAt:
      typeof row.attempted_at === 'string' ? row.attempted_at : new Date().toISOString(),
    completedAt: typeof row.completed_at === 'string' ? row.completed_at : null,
  }));

  const successCount = mappedAttempts.filter((a) => a.status === 'published').length;
  const failCount = mappedAttempts.length - successCount;

  const finalStatus =
    successCount === mappedAttempts.length && mappedAttempts.length > 0
      ? 'published'
      : successCount > 0
        ? 'partially_published'
        : 'failed';

  const failureReasons = mappedAttempts
    .filter((a) => a.status !== 'published' && a.errorMessage)
    .map((a) => `${a.platform}: ${a.errorMessage}`);

  const failureSummary =
    failCount > 0 ? failureReasons.join(' | ').slice(0, 600) : null;

  return {
    finalStatus,
    attempts: mappedAttempts,
    failureSummary,
  };
}
