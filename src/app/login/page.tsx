'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Leaf } from 'lucide-react';
import { CustomerAuthForm } from '@/components/auth/CustomerAuthForm';
import { Reveal } from '@/components/motion/Reveal';
import { useAuth } from '@/lib/auth/auth-context';
import { safeRedirectPath } from '@/lib/auth/safe-redirect';

export default function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, isConfigured, isLoading } = useAuth();
  const [urlError, setUrlError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get('error');
    const mappedError =
      err === 'forbidden'
        ? 'Your account does not have permission to access that area.'
        : err === 'auth_unavailable'
          ? 'Authentication is temporarily unavailable.'
          : err === 'auth_callback'
            ? 'We could not verify that authentication link. Please try again.'
            : null;

    if (mappedError) {
      const timer = window.setTimeout(() => setUrlError(mappedError), 0);
      return () => window.clearTimeout(timer);
    }

    if (isConfigured && !isLoading && isAuthenticated) {
      const target = safeRedirectPath(params.get('next') ?? params.get('redirect'), '/account');
      router.replace(target);
    }
    return undefined;
  }, [isAuthenticated, isConfigured, isLoading, router]);

  return (
    <main className="min-h-dvh bg-[#050508] text-white px-4 py-12 pb-[max(3rem,env(safe-area-inset-bottom))] flex flex-col items-center justify-center">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold tracking-widest text-white transition hover:border-white/25"
          >
            <Leaf className="h-3.5 w-3.5" />
            <span>BRIELLE JUICI PRESS</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-white">Customer Sign In</h1>
          <p className="text-xs text-neutral-400">
            Sign in to view your saved Accra delivery addresses, orders, and checkout status.
          </p>
        </div>

        <Reveal variant="up">
          {!isConfigured ? (
            <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 text-center text-sm text-neutral-300">
              Customer sign-in is temporarily unavailable while authentication services are offline.
            </div>
          ) : (
            <CustomerAuthForm defaultRedirect="/account" initialError={urlError} />
          )}
        </Reveal>

        <p className="text-center text-xs text-neutral-500">
          Looking to order fresh juice?{' '}
          <Link href="/menu" className="text-neutral-300 underline underline-offset-4 hover:text-white">
            Browse the menu
          </Link>
        </p>
      </div>
    </main>
  );
}
