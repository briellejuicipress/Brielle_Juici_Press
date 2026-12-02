import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi, handleApiError } from '@/lib/api-auth';
import type { Database } from '@/lib/supabase/database.types';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const addressSchema = z.object({
  label: z.string().trim().min(1).max(50),
  recipientName: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(1).max(50),
  addressLine1: z.string().trim().min(1).max(200),
  addressLine2: z.string().trim().max(200).optional().nullable(),
  area: z.string().trim().max(100).optional().nullable(),
  city: z.string().trim().min(1).max(100),
  region: z.string().trim().max(100).optional().nullable(),
  deliveryInstructions: z.string().trim().max(500).optional().nullable(),
  isDefault: z.boolean().optional(),
});

const addressIdSchema = z.string().uuid();

function toRow(values: z.infer<typeof addressSchema>, userId: string) {
  return {
    user_id: userId,
    label: values.label,
    recipient_name: values.recipientName,
    phone: values.phone,
    address_line1: values.addressLine1,
    address_line2: values.addressLine2 ?? null,
    area: values.area ?? null,
    city: values.city,
    region: values.region ?? undefined,
    delivery_instructions: values.deliveryInstructions ?? null,
    is_default: values.isDefault ?? false,
  };
}

async function clearDefaults(supabase: NonNullable<Awaited<ReturnType<typeof getSupabaseServerClient>>>, userId: string) {
  const { error } = await supabase
    .from('customer_addresses')
    .update({ is_default: false })
    .eq('user_id', userId)
    .eq('is_default', true);
  return error;
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'account:addresses:read', 60, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const supabase = await getSupabaseServerClient();
    if (!supabase) return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });

    const { data, error } = await supabase
      .from('customer_addresses')
      .select('*')
      .eq('user_id', auth.userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) return NextResponse.json({ error: 'Unable to load addresses' }, { status: 500 });
    return NextResponse.json({ addresses: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'account:addresses:write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const parsed = addressSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid address details' }, { status: 400 });

    const supabase = await getSupabaseServerClient();
    if (!supabase) return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });

    if (parsed.data.isDefault) {
      const error = await clearDefaults(supabase, auth.userId);
      if (error) return NextResponse.json({ error: 'Unable to update addresses' }, { status: 500 });
    }

    const { data, error } = await supabase
      .from('customer_addresses')
      .insert(toRow(parsed.data, auth.userId))
      .select('*')
      .maybeSingle();

    if (error) return NextResponse.json({ error: 'Unable to save address' }, { status: 500 });
    return NextResponse.json({ address: data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const limited = await rateLimit(request, 'account:addresses:write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const payload = await request.json();
    const idParsed = addressIdSchema.safeParse(payload?.id);
    const dataParsed = addressSchema.partial().safeParse(payload ?? {});
    if (!idParsed.success || !dataParsed.success || Object.keys(dataParsed.data).length === 0) {
      return NextResponse.json({ error: 'Invalid address update' }, { status: 400 });
    }

    const supabase = await getSupabaseServerClient();
    if (!supabase) return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });

    if (dataParsed.data.isDefault === true) {
      const error = await clearDefaults(supabase, auth.userId);
      if (error) return NextResponse.json({ error: 'Unable to update addresses' }, { status: 500 });
    }

    const updates = dataParsed.data;
    const row: Partial<Database['public']['Tables']['customer_addresses']['Update']> = {};
    if (updates.label !== undefined) row.label = updates.label;
    if (updates.recipientName !== undefined) row.recipient_name = updates.recipientName;
    if (updates.phone !== undefined) row.phone = updates.phone;
    if (updates.addressLine1 !== undefined) row.address_line1 = updates.addressLine1;
    if (updates.addressLine2 !== undefined) row.address_line2 = updates.addressLine2 ?? undefined;
    if (updates.area !== undefined) row.area = updates.area;
    if (updates.city !== undefined) row.city = updates.city;
    if (updates.region !== undefined) row.region = updates.region ?? undefined;
    if (updates.deliveryInstructions !== undefined) row.delivery_instructions = updates.deliveryInstructions ?? undefined;
    if (updates.isDefault !== undefined) row.is_default = updates.isDefault;

    const { data, error } = await supabase
      .from('customer_addresses')
      .update(row)
      .eq('id', idParsed.data)
      .eq('user_id', auth.userId)
      .select('*')
      .maybeSingle();

    if (error) return NextResponse.json({ error: 'Unable to update address' }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Address not found' }, { status: 404 });
    return NextResponse.json({ address: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  const limited = await rateLimit(request, 'account:addresses:write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const parsed = addressIdSchema.safeParse(request.nextUrl.searchParams.get('id') ?? undefined);
    if (!parsed.success) return NextResponse.json({ error: 'Invalid address id' }, { status: 400 });

    const supabase = await getSupabaseServerClient();
    if (!supabase) return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });

    const { data, error } = await supabase
      .from('customer_addresses')
      .delete()
      .eq('id', parsed.data)
      .eq('user_id', auth.userId)
      .select('id')
      .maybeSingle();

    if (error) return NextResponse.json({ error: 'Unable to delete address' }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Address not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
