import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi, handleApiError } from '@/lib/api-auth';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/security/rate-limit';
import { recordAdminAction } from '@/lib/security/audit';

export const dynamic = 'force-dynamic';

const statusSchema = z.object({
  status: z.enum(['active', 'suspended', 'pending_verification']),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const limited = await rateLimit(request, 'admin:users:status', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'users.manage',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    const parsed = statusSchema.safeParse(await request.json());
    const { id } = await params;
    if (!parsed.success || !z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid account status update' }, { status: 400 });
    }
    if (id === auth.userId) {
      return NextResponse.json({ error: 'You cannot change your own account status' }, { status: 403 });
    }

    const supabase = await getSupabaseServerClient();
    if (!supabase) return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });

    const { data, error } = await supabase
      .from('profiles')
      .update({ account_status: parsed.data.status })
      .eq('id', id)
      .select('id, account_status')
      .maybeSingle();

    if (error) return NextResponse.json({ error: 'Unable to update account status' }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    await recordAdminAction('users.status', id, { status: parsed.data.status });
    return NextResponse.json({ profile: data });
  } catch (error) {
    return handleApiError(error);
  }
}
