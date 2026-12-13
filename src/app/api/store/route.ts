import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { storeGet, storeSet, storeDelete, storeList } from '@/lib/server-store';
import { authorizeApi, handleApiError } from '@/lib/api-auth';
import type { Permission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';
import { getCommerceConfig, updateCommerceConfig } from '@/lib/commerce/config';

export const dynamic = 'force-dynamic';

const keySchema = z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9._:-]+$/);
const valueSchema = z.string().max(1_000_000);
const mutationSchema = z.object({ key: keySchema, value: valueSchema.optional() });

const CONFIG_KEY = 'bjp:config';
const ORDER_PREFIX = 'bjp:order:';

const KEY_PERMISSIONS: Readonly<Record<string, Permission>> = {
  brielle_all_orders: 'orders.update',
  'brielle:sales': 'ledger.read',
  'brielle:expenses': 'ledger.read',
};

function permissionForKey(key: string | null, prefix: string | null, reading: boolean): Permission {
  const target = key ?? prefix ?? '';
  if (target.startsWith(ORDER_PREFIX) || target.startsWith('bjp_order_')) {
    return reading ? 'fulfil.read' : 'fulfil.update';
  }
  if (target === CONFIG_KEY || target === 'bjp_config') return 'settings.manage';
  if (KEY_PERMISSIONS[target]) return KEY_PERMISSIONS[target]!;
  if (target.startsWith('brielle_all_orders') || target.startsWith('brielle:sales') || target.startsWith('brielle:expenses')) {
    return reading ? 'orders.read' : 'orders.update';
  }
  return 'settings.manage';
}

async function denyUnless(
  permission: Permission,
  requireRecentReauth = false
): Promise<NextResponse | null> {
  const auth = await authorizeApi({
    permission,
    requireOwner: true,
    requireRecentReauth,
  });
  return auth.ok ? null : auth.response;
}

async function commerceConfigValue(value: string | null): Promise<string | null> {
  const database = await getCommerceConfig();
  let parsed: Record<string, unknown> = {};

  if (value) {
    try {
      const decoded = JSON.parse(value) as Record<string, unknown>;
      if (decoded && typeof decoded === 'object') parsed = decoded;
    } catch {
      return null;
    }
  }

  const merged: Record<string, unknown> = { ...parsed };
  if (database) {
    merged.businessName = database.businessName;
    merged.whatsapp = database.whatsapp;
    merged.deliveryFee = database.deliveryFee;
    merged.freeDeliveryThreshold = database.freeDeliveryThreshold;
    if (Object.keys(database.pricing).length > 0) merged.prices = database.pricing;
  }

  delete merged.pin;
  delete merged.pin_hash;

  return JSON.stringify(merged);
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'store:read', 120, 60_000);
  if (limited) return limited;

  try {
    const key = request.nextUrl.searchParams.get('key');
    const prefix = request.nextUrl.searchParams.get('prefix');

    if (
      (key !== null && !keySchema.safeParse(key).success) ||
      (prefix !== null && !keySchema.safeParse(prefix).success)
    ) {
      return NextResponse.json({ ok: false, error: 'Invalid store key' }, { status: 400 });
    }

    if (!key && !prefix) {
      const denied = await denyUnless('settings.manage');
      return denied ?? NextResponse.json({ keys: [] });
    }

    if (key === CONFIG_KEY) {
      const result = await storeGet(key);
      return NextResponse.json({ value: await commerceConfigValue(result.value) });
    }

    const denied = await denyUnless(permissionForKey(key, prefix, true));
    if (denied) return denied;

    if (key) return NextResponse.json(await storeGet(key));
    return NextResponse.json(await storeList(prefix!));
  } catch (error) {
    return handleApiError(error);
  }
}

async function writeEntry(request: NextRequest): Promise<NextResponse> {
  const limited = await rateLimit(request, 'store:write', 30, 60_000);
  if (limited) return limited;

  try {
    const parsed = mutationSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid store entry' }, { status: 400 });
    }

    const { key, value } = parsed.data;
    let denied: NextResponse | null;

    if (key.startsWith(ORDER_PREFIX) || key.startsWith('bjp_order_')) {
      const existing = await storeGet(key);
      if (existing.value === null) {
        const auth = await authorizeApi();
        denied = auth.ok ? null : auth.response;
      } else {
        denied = await denyUnless('fulfil.update');
      }
    } else {
      denied = await denyUnless(
        permissionForKey(key, null, false),
        key === CONFIG_KEY || key === 'bjp_config'
      );
    }
    if (denied) return denied;

    const ok = await storeSet(key, value ?? '');
    if (ok && key === CONFIG_KEY && value) {
      try {
        const parsed = JSON.parse(value) as Record<string, unknown>;
        await updateCommerceConfig({
          whatsapp: typeof parsed.whatsapp === 'string' ? parsed.whatsapp : undefined,
          pricing: parsed.prices && typeof parsed.prices === 'object' ? (parsed.prices as Record<string, unknown>) : undefined,
        });
      } catch {
        return NextResponse.json({ ok: false, error: 'Invalid store entry' }, { status: 400 });
      }
    }
    return NextResponse.json({ ok });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  return writeEntry(request);
}

export async function POST(request: NextRequest) {
  return writeEntry(request);
}

export async function DELETE(request: NextRequest) {
  const limited = await rateLimit(request, 'store:write', 30, 60_000);
  if (limited) return limited;

  try {
    const key = request.nextUrl.searchParams.get('key');
    if (!key || !keySchema.safeParse(key).success) {
      return NextResponse.json({ ok: false, error: 'Invalid store key' }, { status: 400 });
    }

    const denied = key.startsWith(ORDER_PREFIX)
      ? await denyUnless('fulfil.update', true)
      : await denyUnless(permissionForKey(key, null, false), true);
    if (denied) return denied;

    const ok = await storeDelete(key);
    return NextResponse.json({ ok });
  } catch (error) {
    return handleApiError(error);
  }
}
