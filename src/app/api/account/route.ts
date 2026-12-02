import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi, handleApiError } from '@/lib/api-auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const deleteSchema = z.object({
  password: z.string().trim().min(1).max(200),
  confirmation: z.literal('DELETE'),
});

export async function DELETE(request: NextRequest) {
  const limited = await rateLimit(request, 'account:delete', 5, 3_600_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const parsed = deleteSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid deletion request' }, { status: 400 });

    const email = auth.context.user.email;
    if (!email) return NextResponse.json({ error: 'Account email is unavailable' }, { status: 400 });

    const supabase = await getSupabaseServerClient();
    const admin = createSupabaseAdminClient();
    if (!supabase || !admin) {
      return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });
    }

    const reauth = await supabase.auth.signInWithPassword({ email, password: parsed.data.password });
    if (reauth.error) return NextResponse.json({ error: 'Incorrect password' }, { status: 401 });

    const { error: auditError } = await admin.from('admin_audit_log').insert({
      actor_id: null,
      action: 'account.delete',
      target_user_id: auth.userId,
      details: { initiated_by: 'self_service' },
    });
    if (auditError) return NextResponse.json({ error: 'Unable to record account deletion' }, { status: 500 });

    const { error } = await admin.auth.admin.deleteUser(auth.userId);
    if (error) return NextResponse.json({ error: 'Unable to delete account' }, { status: 500 });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
