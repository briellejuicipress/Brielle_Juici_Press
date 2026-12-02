import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi, handleApiError } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/security/rate-limit';
import { recordAdminAction } from '@/lib/security/audit';

export const dynamic = 'force-dynamic';

const inviteSchema = z.object({
  email: z.string().trim().email().max(254),
  fullName: z.string().trim().min(1).max(120),
  role: z.enum(['staff', 'manager', 'admin']),
});

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'admin:users:read', 60, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'users.manage' });
    if (!auth.ok) return auth.response;

    const supabase = await getSupabaseServerClient();
    const admin = createSupabaseAdminClient();
    if (!supabase || !admin) return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });

    const [profilesResult, rolesResult, auditResult] = await Promise.all([
      supabase.from('profiles').select('id, email, full_name, phone, account_status, created_at').order('created_at', { ascending: false }).limit(200),
      supabase.from('user_roles').select('user_id, role'),
      supabase.from('admin_audit_log').select('id, actor_id, action, target_user_id, details, created_at').order('created_at', { ascending: false }).limit(50),
    ]);

    if (profilesResult.error || rolesResult.error) {
      return NextResponse.json({ error: 'Unable to load users' }, { status: 500 });
    }

    const rolesByUser = new Map<string, string[]>();
    for (const row of rolesResult.data ?? []) {
      const list = rolesByUser.get(row.user_id) ?? [];
      list.push(row.role);
      rolesByUser.set(row.user_id, list);
    }

    return NextResponse.json({
      users: (profilesResult.data ?? []).map((profile) => ({ ...profile, roles: rolesByUser.get(profile.id) ?? [] })),
      activity: auditResult.error ? [] : auditResult.data,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'admin:users:write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'users.manage' });
    if (!auth.ok) return auth.response;

    const parsed = inviteSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid staff account details' }, { status: 400 });

    if (parsed.data.role === 'admin' && !hasPermission(auth.context.roles, 'roles.manage')) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const admin = createSupabaseAdminClient();
    if (!admin) return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });

    const invited = await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
      data: { full_name: parsed.data.fullName },
    });
    if (invited.error || !invited.data.user) {
      return NextResponse.json({ error: 'Unable to invite user' }, { status: 500 });
    }

    const userId = invited.data.user.id;
    const { error: roleError } = await admin.from('user_roles').insert({
      user_id: userId,
      role: parsed.data.role,
      granted_by: auth.userId,
    });
    if (roleError) {
      return NextResponse.json({ error: 'Unable to assign role' }, { status: 500 });
    }

    await recordAdminAction('users.invite', userId, { role: parsed.data.role });
    return NextResponse.json({ user: { id: userId, email: parsed.data.email, role: parsed.data.role } }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
