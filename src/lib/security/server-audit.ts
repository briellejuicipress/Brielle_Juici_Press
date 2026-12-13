import 'server-only';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { scrubSentryValue } from '@/lib/sentry/config-helpers';
import { logWarn } from '@/lib/logging';
import type { Json } from '@/lib/supabase/database.types';

/**
 * Records an immutable security event into public.admin_audit_log using the
 * server-only service role client. All metadata is scrubbed for PII and secrets.
 */
export async function recordSecurityAudit(
  action: string,
  options: {
    actorId?: string | null;
    targetUserId?: string | null;
    details?: Record<string, unknown>;
  } = {}
): Promise<void> {
  try {
    const admin = createSupabaseAdminClient();
    if (!admin) return;

    const scrubbed = scrubSentryValue(options.details ?? {}) as Json;
    const { error } = await admin.from('admin_audit_log').insert({
      action,
      actor_id: options.actorId ?? null,
      target_user_id: options.targetUserId ?? null,
      details: scrubbed,
    });

    if (error) {
      logWarn('Failed to insert security audit event', {
        scope: 'security.audit',
        action,
        code: error.code ?? 'insert_error',
      });
    }
  } catch {
    logWarn('Unexpected error writing security audit event', {
      scope: 'security.audit',
      action,
    });
  }
}
