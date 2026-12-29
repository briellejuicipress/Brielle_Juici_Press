import 'server-only';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { recordSecurityAudit } from '@/lib/security/server-audit';
import type {
  ExperienceAdIntegrationStatusDto,
  ExperienceAdMetricSummary,
  ExternalAdPlatform,
} from './types';

const PLATFORM_ENV_REQUIREMENTS: Record<
  ExternalAdPlatform,
  { displayName: string; requiredEnv: readonly string[]; defaultScopes: readonly string[] }
> = {
  meta_ads: {
    displayName: 'Meta Ads (Instagram & Facebook)',
    requiredEnv: ['META_ADS_APP_ID', 'META_ADS_APP_SECRET'],
    defaultScopes: ['ads_management', 'ads_read', 'pages_read_engagement'],
  },
  google_ads: {
    displayName: 'Google Ads',
    requiredEnv: ['GOOGLE_ADS_CLIENT_ID', 'GOOGLE_ADS_CLIENT_SECRET', 'GOOGLE_ADS_DEVELOPER_TOKEN'],
    defaultScopes: ['https://www.googleapis.com/auth/adwords'],
  },
  tiktok_ads: {
    displayName: 'TikTok Ads',
    requiredEnv: ['TIKTOK_ADS_APP_ID', 'TIKTOK_ADS_SECRET'],
    defaultScopes: ['ad.read', 'ad.write', 'report.read'],
  },
};

function getMissingEnvVars(platform: ExternalAdPlatform): string[] {
  const reqs = PLATFORM_ENV_REQUIREMENTS[platform].requiredEnv;
  return reqs.filter((key) => !process.env[key]?.trim());
}

function resolveTokenEncryptionKey(): Buffer {
  const seed =
    process.env.EXPERIENCE_TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    '';
  if (!seed) {
    throw new Error('Server encryption key material is not configured');
  }
  return createHash('sha256').update(`brielle-ad-token:${seed}`).digest();
}

export function encryptAdPlatformToken(plainToken: string): string {
  const key = resolveTokenEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainToken, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

export function decryptAdPlatformToken(ciphertext: string): string {
  const key = resolveTokenEncryptionKey();
  const raw = Buffer.from(ciphertext, 'base64');
  if (raw.length < 29) {
    throw new Error('Invalid encrypted token payload');
  }
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const data = raw.subarray(28);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

export function signAdOAuthState(platform: ExternalAdPlatform, actorId: string): string {
  const nonce = randomBytes(16).toString('hex');
  const expiresAt = Date.now() + 10 * 60_000;
  const payload = `${platform}.${actorId}.${nonce}.${expiresAt}`;
  const sig = createHmac('sha256', resolveTokenEncryptionKey()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifyAdOAuthState(
  state: string,
  expectedPlatform: ExternalAdPlatform,
  expectedActorId: string
): boolean {
  const parts = state.split('.');
  if (parts.length !== 5) return false;
  const [platform, actorId, nonce, expStr, sig] = parts;
  if (platform !== expectedPlatform || actorId !== expectedActorId) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const payload = `${platform}.${actorId}.${nonce}.${expStr}`;
  const expectedSig = createHmac('sha256', resolveTokenEncryptionKey())
    .update(payload)
    .digest('hex');
  return sig.length === expectedSig.length && sig === expectedSig;
}

function mapIntegrationSafeDto(
  platform: ExternalAdPlatform,
  row?: Record<string, unknown> | null
): ExperienceAdIntegrationStatusDto {
  const missingEnvVars = getMissingEnvVars(platform);
  const envConfigured = missingEnvVars.length === 0;
  const meta = PLATFORM_ENV_REQUIREMENTS[platform];

  const rawStatus =
    typeof row?.connection_status === 'string' ? row.connection_status : 'disconnected';
  const connectionStatus = (
    rawStatus === 'connected' && Boolean(row?.token_ciphertext)
      ? 'connected'
      : rawStatus === 'revoked'
        ? 'revoked'
        : rawStatus === 'error'
          ? 'error'
          : envConfigured
            ? 'oauth_configured'
            : 'disconnected'
  ) as ExperienceAdIntegrationStatusDto['connectionStatus'];

  return {
    platform,
    displayName: meta.displayName,
    connectionStatus,
    envConfigured,
    missingEnvVars,
    accountId: typeof row?.account_id === 'string' ? row.account_id : null,
    accountName: typeof row?.account_name === 'string' ? row.account_name : null,
    oauthScopes: Array.isArray(row?.oauth_scopes)
      ? row.oauth_scopes.map(String)
      : [...meta.defaultScopes],
    dailySpendLimit: Number(row?.daily_spend_limit ?? 0),
    monthlySpendLimit: Number(row?.monthly_spend_limit ?? 0),
    requireLaunchConfirmation:
      typeof row?.require_launch_confirmation === 'boolean'
        ? row.require_launch_confirmation
        : true,
    hasStoredToken: Boolean(row?.token_ciphertext),
    tokenExpiresAt: typeof row?.token_expires_at === 'string' ? row.token_expires_at : null,
    lastSyncedAt: typeof row?.last_synced_at === 'string' ? row.last_synced_at : null,
    lastError: typeof row?.last_error === 'string' ? row.last_error : null,
    updatedAt:
      typeof row?.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
  };
}

export async function listAdIntegrationsOperational(): Promise<{
  integrations: ExperienceAdIntegrationStatusDto[];
  schemaReady: boolean;
}> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) {
    return {
      integrations: (['meta_ads', 'google_ads', 'tiktok_ads'] as const).map((p) =>
        mapIntegrationSafeDto(p, null)
      ),
      schemaReady: false,
    };
  }

  const { data, error } = await supabase
    .from('experience_ad_integrations')
    .select(
      'platform,display_name,connection_status,account_id,account_name,oauth_scopes,daily_spend_limit,monthly_spend_limit,require_launch_confirmation,token_expires_at,last_synced_at,last_error,updated_at,token_ciphertext'
    );

  if (error) {
    return {
      integrations: (['meta_ads', 'google_ads', 'tiktok_ads'] as const).map((p) =>
        mapIntegrationSafeDto(p, null)
      ),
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
    integrations: (['meta_ads', 'google_ads', 'tiktok_ads'] as const).map((platform) =>
      mapIntegrationSafeDto(platform, byPlatform.get(platform) ?? null)
    ),
    schemaReady: true,
  };
}

export function buildExternalAdOAuthStart(params: {
  platform: ExternalAdPlatform;
  redirectUri: string;
  state: string;
}):
  | { configured: true; authorizeUrl: string }
  | { configured: false; missingEnvVars: string[] } {
  const missingEnvVars = getMissingEnvVars(params.platform);
  if (missingEnvVars.length > 0) {
    return { configured: false, missingEnvVars };
  }

  if (params.platform === 'meta_ads') {
    const url = new URL('https://www.facebook.com/v20.0/dialog/oauth');
    url.searchParams.set('client_id', process.env.META_ADS_APP_ID!.trim());
    url.searchParams.set('redirect_uri', params.redirectUri);
    url.searchParams.set('state', params.state);
    url.searchParams.set('scope', 'ads_management,ads_read,pages_read_engagement');
    url.searchParams.set('response_type', 'code');
    return { configured: true, authorizeUrl: url.toString() };
  }

  if (params.platform === 'google_ads') {
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', process.env.GOOGLE_ADS_CLIENT_ID!.trim());
    url.searchParams.set('redirect_uri', params.redirectUri);
    url.searchParams.set('state', params.state);
    url.searchParams.set('scope', 'https://www.googleapis.com/auth/adwords');
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('access_type', 'offline');
    url.searchParams.set('prompt', 'consent');
    return { configured: true, authorizeUrl: url.toString() };
  }

  const url = new URL('https://business-api.tiktok.com/portal/auth');
  url.searchParams.set('app_id', process.env.TIKTOK_ADS_APP_ID!.trim());
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('state', params.state);
  return { configured: true, authorizeUrl: url.toString() };
}

export async function exchangeAndStoreAdOAuthToken(params: {
  platform: ExternalAdPlatform;
  code: string;
  redirectUri: string;
  actorId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) return { ok: false, error: 'Database unavailable' };

  const missing = getMissingEnvVars(params.platform);
  if (missing.length > 0) {
    return { ok: false, error: `Missing credentials: ${missing.join(', ')}` };
  }

  let accessToken = '';
  let refreshToken: string | null = null;
  let expiresAtIso: string | null = null;

  try {
    if (params.platform === 'meta_ads') {
      const url = new URL('https://graph.facebook.com/v20.0/oauth/access_token');
      url.searchParams.set('client_id', process.env.META_ADS_APP_ID!.trim());
      url.searchParams.set('client_secret', process.env.META_ADS_APP_SECRET!.trim());
      url.searchParams.set('redirect_uri', params.redirectUri);
      url.searchParams.set('code', params.code);
      const res = await fetch(url, { method: 'GET' });
      const data = (await res.json()) as {
        access_token?: string;
        expires_in?: number;
        error?: { message?: string };
      };
      if (!res.ok || !data.access_token) {
        return { ok: false, error: data.error?.message || 'Meta OAuth exchange failed' };
      }
      accessToken = data.access_token;
      if (data.expires_in) {
        expiresAtIso = new Date(Date.now() + data.expires_in * 1000).toISOString();
      }
    } else if (params.platform === 'google_ads') {
      const body = new URLSearchParams({
        code: params.code,
        client_id: process.env.GOOGLE_ADS_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_ADS_CLIENT_SECRET!.trim(),
        redirect_uri: params.redirectUri,
        grant_type: 'authorization_code',
      });
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      const data = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error_description?: string;
      };
      if (!res.ok || !data.access_token) {
        return { ok: false, error: data.error_description || 'Google Ads OAuth exchange failed' };
      }
      accessToken = data.access_token;
      refreshToken = data.refresh_token ?? null;
      if (data.expires_in) {
        expiresAtIso = new Date(Date.now() + data.expires_in * 1000).toISOString();
      }
    } else {
      const res = await fetch(
        'https://business-api.tiktok.com/open_api/v1.3/oauth2/access_token/',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app_id: process.env.TIKTOK_ADS_APP_ID!.trim(),
            secret: process.env.TIKTOK_ADS_SECRET!.trim(),
            auth_code: params.code,
          }),
        }
      );
      const data = (await res.json()) as {
        message?: string;
        data?: { access_token?: string };
      };
      if (!res.ok || !data.data?.access_token) {
        return { ok: false, error: data.message || 'TikTok Ads OAuth exchange failed' };
      }
      accessToken = data.data.access_token;
    }

    const tokenCiphertext = encryptAdPlatformToken(accessToken);
    const refreshCiphertext = refreshToken ? encryptAdPlatformToken(refreshToken) : null;

    await supabase
      .from('experience_ad_integrations')
      .update({
        connection_status: 'connected',
        token_ciphertext: tokenCiphertext,
        refresh_token_ciphertext: refreshCiphertext,
        token_expires_at: expiresAtIso,
        last_error: null,
        connected_by: params.actorId,
      })
      .eq('platform', params.platform);

    await recordSecurityAudit(`experience.integration.oauth_connected`, {
      actorId: params.actorId,
      details: { platform: params.platform },
    });

    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'OAuth exchange failed';
    return { ok: false, error: message };
  }
}

export async function updateAdIntegrationConfig(
  platform: ExternalAdPlatform,
  patch: {
    accountId?: string | null;
    accountName?: string | null;
    dailySpendLimit?: number;
    monthlySpendLimit?: number;
    requireLaunchConfirmation?: boolean;
  },
  actorId: string
): Promise<ExperienceAdIntegrationStatusDto> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) throw new Error('Database service unavailable');

  const updates: Record<string, unknown> = {};
  if (patch.accountId !== undefined) updates.account_id = patch.accountId;
  if (patch.accountName !== undefined) updates.account_name = patch.accountName;
  if (patch.dailySpendLimit !== undefined) updates.daily_spend_limit = patch.dailySpendLimit;
  if (patch.monthlySpendLimit !== undefined) updates.monthly_spend_limit = patch.monthlySpendLimit;
  if (patch.requireLaunchConfirmation !== undefined) {
    updates.require_launch_confirmation = patch.requireLaunchConfirmation;
  }

  const { data, error } = await supabase
    .from('experience_ad_integrations')
    .update(updates)
    .eq('platform', platform)
    .select(
      'platform,display_name,connection_status,account_id,account_name,oauth_scopes,daily_spend_limit,monthly_spend_limit,require_launch_confirmation,token_expires_at,last_synced_at,last_error,updated_at,token_ciphertext'
    )
    .single();

  if (error || !data) throw new Error('Failed to update integration settings');

  await supabase.from('experience_audit_log').insert({
    actor_id: actorId,
    entity_type: 'integration',
    entity_id: platform,
    action: 'update_limits',
    details: updates,
  });

  return mapIntegrationSafeDto(platform, data as Record<string, unknown>);
}

export async function revokeAdIntegration(
  platform: ExternalAdPlatform,
  actorId: string
): Promise<ExperienceAdIntegrationStatusDto> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) throw new Error('Database service unavailable');

  const { data: existing } = await supabase
    .from('experience_ad_integrations')
    .select('token_ciphertext')
    .eq('platform', platform)
    .maybeSingle();

  if (existing && typeof (existing as { token_ciphertext?: unknown }).token_ciphertext === 'string') {
    try {
      const token = decryptAdPlatformToken(
        (existing as { token_ciphertext: string }).token_ciphertext
      );
      if (platform === 'google_ads' && token) {
        await fetch(
          `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
          { method: 'POST' }
        ).catch(() => undefined);
      } else if (platform === 'meta_ads' && token) {
        await fetch(
          `https://graph.facebook.com/v20.0/me/permissions?access_token=${encodeURIComponent(token)}`,
          { method: 'DELETE' }
        ).catch(() => undefined);
      }
    } catch {
      // Proceed to clear local ciphertext unconditionally
    }
  }

  const { data } = await supabase
    .from('experience_ad_integrations')
    .update({
      connection_status: 'revoked',
      token_ciphertext: null,
      refresh_token_ciphertext: null,
      token_expires_at: null,
      last_error: null,
    })
    .eq('platform', platform)
    .select(
      'platform,display_name,connection_status,account_id,account_name,oauth_scopes,daily_spend_limit,monthly_spend_limit,require_launch_confirmation,token_expires_at,last_synced_at,last_error,updated_at,token_ciphertext'
    )
    .single();

  await supabase.from('experience_audit_log').insert({
    actor_id: actorId,
    entity_type: 'integration',
    entity_id: platform,
    action: 'revoke_token',
    details: { platform },
  });

  return mapIntegrationSafeDto(platform, (data as Record<string, unknown>) ?? null);
}

export async function listCampaignAdMetrics(campaignId?: string): Promise<{
  metrics: ExperienceAdMetricSummary[];
  schemaReady: boolean;
}> {
  const supabase = createSupabaseAdminClient() as unknown as SupabaseClient | null;
  if (!supabase) return { metrics: [], schemaReady: false };

  let query = supabase
    .from('experience_ad_metrics')
    .select('*')
    .order('recorded_date', { ascending: false })
    .limit(200);

  if (campaignId) {
    query = query.eq('campaign_id', campaignId);
  }

  const { data, error } = await query;
  if (error) return { metrics: [], schemaReady: false };

  const metrics: ExperienceAdMetricSummary[] = ((data ?? []) as Array<Record<string, unknown>>).map(
    (row) => {
      const impressions = typeof row.impressions === 'number' ? row.impressions : null;
      const clicks = typeof row.clicks === 'number' ? row.clicks : null;
      const ctrPercent =
        impressions && impressions > 0 && clicks !== null
          ? Math.round((clicks / impressions) * 10_000) / 100
          : null;

      return {
        campaignId: String(row.campaign_id ?? ''),
        channel: String(row.channel ?? 'website_homepage'),
        source: (row.source ?? 'website_telemetry') as ExperienceAdMetricSummary['source'],
        reach: typeof row.reach === 'number' ? row.reach : null,
        impressions,
        clicks,
        conversions: typeof row.conversions === 'number' ? row.conversions : null,
        ctrPercent,
        spendAmount:
          row.spend_amount !== null && row.spend_amount !== undefined
            ? Number(row.spend_amount)
            : null,
        spendCurrency: String(row.spend_currency ?? 'GHS'),
        recordedDate: String(row.recorded_date ?? ''),
        isConnectedVerified: Boolean(row.is_connected_verified),
      };
    }
  );

  return { metrics, schemaReady: true };
}
