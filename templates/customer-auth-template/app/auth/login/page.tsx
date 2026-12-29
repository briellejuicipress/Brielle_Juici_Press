import { redirect } from 'next/navigation';
import { safeRedirectPath } from '@/lib/auth/safe-redirect';

export const dynamic = 'force-dynamic';

export default async function LegacyAuthLoginRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawNext =
    (typeof params.next === 'string' ? params.next : undefined) ??
    (typeof params.redirect === 'string' ? params.redirect : undefined);

  if (rawNext) {
    const safeNext = safeRedirectPath(rawNext, '/account');
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }

  redirect('/login');
}
