import type { Json } from '@/lib/supabase/database.types';
import { logError } from '@/lib/logging';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getAuthorizationContext } from '@/lib/auth/get-current-user';

export async function recordAdminAction(
  action: string,
  targetUserId: string | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  const admin = createSupabaseAdminClient();
  if (!admin) return;

  const context = await getAuthorizationContext();
  const { error } = await admin.from('admin_audit_log').insert({
    actor_id: context?.user.id ?? null,
    action,
    target_user_id: targetUserId,
    details: details as Json,
  });

  if (error) logError('Failed to record admin audit action', error, { scope: 'admin.audit' });
}
