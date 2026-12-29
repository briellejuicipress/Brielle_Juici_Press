'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { BrielleLogo } from '@/components/brand/BrielleLogo';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { CustomerAuthForm } from '@/components/auth/CustomerAuthForm';
import { Reveal } from '@/components/motion/Reveal';
import { useAuth } from '@/lib/auth/auth-context';
import { safeRedirectPath } from '@/lib/auth/safe-redirect';
import { mapAuthErrorParam } from '@/lib/auth/oauth-providers';

export default function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, isConfigured, isLoading } = useAuth();
  const [urlError, setUrlError] = React.useState<string | null>(null);
  const [nextPath, setNextPath] = React.useState('/account');

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const target = safeRedirectPath(params.get('next') ?? params.get('redirect'), '/account');
    const err = params.get('error');
    const mappedError = mapAuthErrorParam(err);

    const timer = window.setTimeout(() => {
      setNextPath(target);
      if (mappedError) {
        setUrlError(mappedError);
      }
    }, 0);

    if (!mappedError && isConfigured && !isLoading && isAuthenticated) {
      router.replace(target);
    }
    return () => window.clearTimeout(timer);
  }, [isAuthenticated, isConfigured, isLoading, router]);

  return (
    <main className="bg-noise brielle-welcome-bg flex min-h-dvh flex-col items-center justify-center px-4 py-12 pb-[max(3rem,env(safe-area-inset-bottom))] text-white">
      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center space-y-3 text-center">
          <BrielleLogo size="lg" href="/" leafTone="lime" wordmarkTone="editorial" />
          <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-neutral-200">
            PURE. FRESH. POWERFUL.
          </p>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-white">
            Customer Sign In
          </h1>
          <p className="max-w-xs text-xs leading-relaxed text-neutral-300">
            Sign in to view your saved Accra delivery addresses, orders, and checkout status.
          </p>
        </div>

        <Reveal variant="up">
          {!isConfigured ? (
            <div className="rounded-3xl border border-white/10 bg-[#07110a]/90 p-6 text-center text-sm text-neutral-300">
              Customer sign-in is temporarily unavailable while authentication services are offline.
            </div>
          ) : (
            <div className="space-y-4">
              {urlError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{urlError}</span>
                </div>
              )}

              <div className="rounded-3xl border border-white/10 bg-[#07110a]/85 p-4 shadow-xl backdrop-blur-md sm:p-5">
                <SocialAuthButtons redirectTo={nextPath} compact />
              </div>

              <div className="flex items-center gap-3 px-2">
                <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
                <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-400">
                  or continue with email
                </span>
                <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
              </div>

              <CustomerAuthForm defaultRedirect={nextPath} />
            </div>
          )}
        </Reveal>

        <p className="text-center text-xs text-neutral-400">
          Looking to order fresh juice?{' '}
          <Link
            href="/menu"
            className="inline-flex min-h-[44px] items-center font-medium text-[#a3e635] underline underline-offset-4 hover:text-white"
          >
            Browse the menu
          </Link>
        </p>
      </div>
    </main>
  );
}
