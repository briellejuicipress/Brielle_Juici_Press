import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi, handleApiError } from '@/lib/api-auth';
import { hasAnyRole, ADMIN_ROLES, SUPER_ADMIN_ROLES } from '@/lib/auth/roles';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/security/rate-limit';
import { recordAdminAction } from '@/lib/security/audit';

export const dynamic = 'force-dynamic';

const roleSchema = z.object({
  role: z.enum(['customer', 'staff', 'manager', 'admin', 'super_admin']),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const limited = await rateLimit(request, 'admin:users:roles', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'roles.manage',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    const parsed = roleSchema.safeParse(await request.json());
    const { id } = await params;
    if (!parsed.success || !z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid role assignment' }, { status: 400 });
    }
    if (id === auth.userId) {
      return NextResponse.json({ error: 'You cannot change your own role' }, { status: 403 });
    }
    if (hasAnyRole([parsed.data.role], ADMIN_ROLES)) {
      return NextResponse.json(
        { error: 'Single-owner mode restricts admin and owner roles to the provisioned application owner.' },
        { status: 403 }
      );
    }

    const supabase = await getSupabaseServerClient();
    if (!supabase) return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });

    const { error } = await supabase.rpc('assign_user_role', {
      target_user: id,
      new_role: parsed.data.role,
    });
    if (error) return NextResponse.json({ error: 'Unable to assign role' }, { status: 500 });

    await recordAdminAction('roles.assign', id, { role: parsed.data.role });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const limited = await rateLimit(request, 'admin:users:roles', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'roles.manage',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const role = request.nextUrl.searchParams.get('role') ?? undefined;
    const parsed = roleSchema.shape.role.safeParse(role);
    if (!parsed.success || !z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid role revocation' }, { status: 400 });
    }
    if (id === auth.userId) {
      return NextResponse.json({ error: 'You cannot revoke your own role' }, { status: 403 });
    }
    if (parsed.data === 'super_admin' && !hasAnyRole(auth.context.roles, SUPER_ADMIN_ROLES)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const supabase = await getSupabaseServerClient();
    if (!supabase) return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });

    const { error } = await supabase
      .from('user_roles')
      .delete()
      .eq('user_id', id)
      .eq('role', parsed.data);
    if (error) return NextResponse.json({ error: 'Unable to revoke role' }, { status: 500 });

    await recordAdminAction('roles.revoke', id, { role: parsed.data });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
