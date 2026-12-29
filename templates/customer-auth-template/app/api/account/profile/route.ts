import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi, handleApiError } from '@/lib/api-auth';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const profileSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(50).optional().nullable(),
  avatarUrl: z.string().trim().url().max(500).optional().nullable(),
});

export async function PATCH(request: NextRequest) {
  const limited = await rateLimit(request, 'account:profile', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const parsed = profileSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid profile details' }, { status: 400 });

    const supabase = await getSupabaseServerClient();
    if (!supabase) return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });

    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: parsed.data.fullName,
        phone: parsed.data.phone ?? null,
        avatar_url: parsed.data.avatarUrl ?? null,
      })
      .eq('id', auth.userId)
      .select('id, full_name, email, phone, avatar_url, account_status')
      .maybeSingle();

    if (error) return NextResponse.json({ error: 'Unable to update profile' }, { status: 500 });
    return NextResponse.json({ profile: data });
  } catch (error) {
    return handleApiError(error);
  }
}
