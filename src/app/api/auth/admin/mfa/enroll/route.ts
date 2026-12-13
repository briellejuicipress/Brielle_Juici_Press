import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { verifyConfiguredOwnerUser } from '@/lib/auth/owner';
import { ADMIN_ROLES, hasAnyRole } from '@/lib/auth/roles';
import { rateLimit } from '@/lib/security/rate-limit';
import { recordSecurityAudit } from '@/lib/security/server-audit';

export const dynamic = 'force-dynamic';

function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store, no-cache, must-revalidate' },
  });
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'auth:admin:mfa:enroll', 5, 300_000);
  if (limited) {
    limited.headers.set('Cache-Control', 'private, no-store');
    return limited;
  }

  if (!isSupabaseConfigured()) {
    return noStoreJson({ error: 'Authentication service is unavailable' }, 503);
  }

  const supabase = await getSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin) {
    return noStoreJson({ error: 'Authentication service is unavailable' }, 503);
  }

  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) {
    return noStoreJson({ error: 'Sign in with primary credentials first.' }, 401);
  }

  const ownerCheck = await verifyConfiguredOwnerUser(user.id);
  const [{ data: profile }, { data: roleRows }] = await Promise.all([
    admin.from('profiles').select('account_status').eq('id', user.id).maybeSingle(),
    admin.from('user_roles').select('role').eq('user_id', user.id),
  ]);

  const roles = (roleRows ?? []).map((row) => row.role);
  if (
    !ownerCheck.state.configured ||
    ownerCheck.state.mismatch ||
    !ownerCheck.ok ||
    profile?.account_status !== 'active' ||
    !hasAnyRole(roles, ADMIN_ROLES)
  ) {
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    return noStoreJson({ error: 'Unauthorized access.' }, 403);
  }

  const existingFactors = await supabase.auth.mfa.listFactors();
  for (const factor of existingFactors.data?.all ?? []) {
    if (factor.status === 'unverified') {
      await supabase.auth.mfa.unenroll({ factorId: factor.id }).catch(() => undefined);
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'BRIELLE Owner Authenticator',
  });

  if (error || !data || data.type !== 'totp') {
    return noStoreJson({ error: 'Unable to initialize authenticator setup.' }, 400);
  }

  await recordSecurityAudit('admin.mfa.enrollment_started', {
    actorId: user.id,
    details: { factorType: 'totp' },
  });

  return noStoreJson({
    ok: true,
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
    uri: data.totp.uri,
  });
}
