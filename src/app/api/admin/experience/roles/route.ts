import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { EXPERIENCE_PERSONA_MATRIX } from '@/lib/experience/permissions';
import { experienceRoleAssignmentSchema } from '@/lib/experience/schemas';
import {
  listExperienceRoleAssignments,
  upsertExperienceRoleAssignment,
} from '@/lib/experience/automation-engine';
import { assertActorExperienceCapability } from '@/lib/experience/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:roles-read', 60, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const { assignments, schemaReady } = await listExperienceRoleAssignments();

    let teamAccounts: Array<{
      userId: string;
      email: string;
      fullName: string;
      roles: string[];
    }> = [];

    const supabase = createSupabaseAdminClient();
    if (supabase) {
      const { data: roleRows } = await supabase
        .from('user_roles')
        .select('user_id,role')
        .in('role', ['staff', 'manager', 'admin', 'super_admin']);

      const byUser = new Map<string, string[]>();
      for (const r of (roleRows ?? []) as Array<{ user_id: string; role: string }>) {
        const list = byUser.get(r.user_id) ?? [];
        list.push(r.role);
        byUser.set(r.user_id, list);
      }

      const ids = Array.from(byUser.keys());
      if (ids.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id,email,full_name')
          .in('id', ids);

        teamAccounts = ((profiles ?? []) as Array<Record<string, unknown>>).map((p) => {
          const uid = String(p.id ?? '');
          return {
            userId: uid,
            email: String(p.email ?? ''),
            fullName: String(p.full_name ?? ''),
            roles: byUser.get(uid) ?? ['staff'],
          };
        });
      }
    }

    return NextResponse.json(
      {
        matrix: Object.values(EXPERIENCE_PERSONA_MATRIX),
        assignments,
        teamAccounts,
        schemaReady,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:roles-write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'roles.manage',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    await assertActorExperienceCapability({
      userId: auth.userId,
      roles: auth.context.roles,
      capability: 'users.manage',
    });

    const raw = await request.json().catch(() => null);
    const parsed = experienceRoleAssignmentSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid role assignment payload' },
        { status: 400 }
      );
    }

    const assignment = await upsertExperienceRoleAssignment({
      userId: parsed.data.userId,
      persona: parsed.data.persona,
      notes: parsed.data.notes,
      actorId: auth.userId,
    });

    return NextResponse.json({ assignment });
  } catch (error) {
    return experienceApiError(error);
  }
}
