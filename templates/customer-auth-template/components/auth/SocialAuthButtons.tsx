'use client';

import * as React from 'react';
import { AlertCircle, Info, Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { getAuthProvidersStatus, useAuthProviders } from '@/hooks/use-auth-providers';
import {
  OAUTH_PROVIDERS,
  type OAuthProviderId,
} from '@/lib/auth/oauth-providers';
import { cn } from '@/lib/utils';

function GoogleBrandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function AppleBrandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={className}>
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
    </svg>
  );
}

function FacebookBrandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M16.671 15.469l.531-3.469h-3.328V9.75c0-.949.465-1.875 1.957-1.875h1.514V4.922s-1.374-.234-2.688-.234c-2.742 0-4.535 1.662-4.535 4.672V12H7.078v3.469h3.044v8.385a12.11 12.11 0 003.752 0v-8.385h2.797Z"
      />
    </svg>
  );
}

export function ProviderIcon({
  provider,
  className = 'h-5 w-5',
}: {
  provider: OAuthProviderId;
  className?: string;
}) {
  if (provider === 'google') return <GoogleBrandIcon className={className} />;
  if (provider === 'apple') return <AppleBrandIcon className={className} />;
  return <FacebookBrandIcon className={className} />;
}

export interface SocialAuthButtonsProps {
  redirectTo?: string;
  onUnconfiguredSelect?: (provider: OAuthProviderId) => void;
  className?: string;
  compact?: boolean;
  presentation?: 'compact-grid' | 'stacked' | 'pill-row';
}

/**
 * Official Google, Apple, and Facebook sign-in actions integrated with Supabase Auth.
 * Inspects live Supabase provider flags via /api/auth/providers so unconfigured providers
 * never trigger fake auth or silent no-ops.
 */
export function SocialAuthButtons({
  redirectTo = '/account',
  onUnconfiguredSelect,
  className,
  compact = false,
  presentation = 'compact-grid',
}: SocialAuthButtonsProps) {
  const { signInWithOAuth, isConfigured } = useAuth();
  const { status, loading: loadingProviders } = useAuthProviders();
  const [activeProvider, setActiveProvider] = React.useState<OAuthProviderId | null>(null);
  const [feedback, setFeedback] = React.useState<{
    kind: 'error' | 'info';
    message: string;
  } | null>(null);

  const handleSelect = async (providerId: OAuthProviderId, providerName: string) => {
    setFeedback(null);

    if (!isConfigured) {
      setFeedback({
        kind: 'info',
        message: 'Authentication services are offline right now. Please try again shortly.',
      });
      return;
    }

    const resolvedStatus = loadingProviders ? await getAuthProvidersStatus() : status;
    if (!resolvedStatus.configured) {
      setFeedback({
        kind: 'info',
        message: 'Authentication services are offline right now. Please try again shortly.',
      });
      return;
    }

    if (!resolvedStatus.providers[providerId]) {
      setFeedback({
        kind: 'info',
        message: `${providerName} sign-in is not yet configured by the store owner. Please use Continue with Email below.`,
      });
      onUnconfiguredSelect?.(providerId);
      return;
    }

    setActiveProvider(providerId);
    try {
      const result = await signInWithOAuth(providerId, { next: redirectTo });
      if (!result.success) {
        setFeedback({
          kind: 'error',
          message: result.error ?? `Unable to connect with ${providerName}.`,
        });
        setActiveProvider(null);
      }
    } catch {
      setFeedback({
        kind: 'error',
        message: `Unable to initiate ${providerName} sign-in right now.`,
      });
      setActiveProvider(null);
    }
  };

  return (
    <div className={cn('space-y-2.5', className)}>
      <div
        className={cn(
          'grid gap-2.5',
          presentation === 'pill-row'
            ? 'grid-cols-1'
            : presentation === 'stacked'
              ? 'grid-cols-1'
              : 'grid-cols-1'
        )}
      >
        {OAUTH_PROVIDERS.map((provider) => {
          const isEnabled = status.configured && status.providers[provider.id];
          const isBusy = activeProvider === provider.id;
          const anyBusy = activeProvider !== null;

          return (
            <button
              key={provider.id}
              type="button"
              disabled={anyBusy}
              aria-busy={isBusy || undefined}
              data-provider={provider.id}
              data-presentation={presentation}
              data-provider-configured={loadingProviders ? 'checking' : isEnabled ? 'true' : 'false'}
              onClick={() => void handleSelect(provider.id, provider.name)}
              className={cn(
                'cta-base group relative flex w-full items-center justify-between border px-4 text-sm font-semibold transition-all duration-200',
                presentation === 'pill-row' ? 'rounded-full' : 'rounded-2xl',
                compact ? 'min-h-[44px] py-2.5' : 'min-h-[48px] py-3',
                isEnabled
                  ? 'border-white/15 bg-[#08130c]/90 text-white shadow-[0_6px_22px_-12px_rgba(0,0,0,0.85)] hover:border-[#84cc16]/45 hover:bg-[#0d1f14]'
                  : 'border-white/12 bg-[#08110b]/75 text-neutral-100 hover:border-white/25 hover:bg-[#0d1811]',
                anyBusy && !isBusy && 'opacity-55'
              )}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center">
                  {isBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#84cc16]" aria-hidden="true" />
                  ) : (
                    <ProviderIcon
                      provider={provider.id}
                      className={cn(
                        'h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-105',
                        provider.id === 'apple' && 'text-white'
                      )}
                    />
                  )}
                </span>
                <span className="truncate">
                  {isBusy ? `Connecting to ${provider.name}...` : provider.buttonLabel}
                </span>
              </span>

              {!loadingProviders && !isEnabled && (
                <span className="ml-2 shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-neutral-400">
                  Setup pending
                </span>
              )}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={cn(
            'flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-xs leading-relaxed',
            feedback.kind === 'error'
              ? 'border-red-500/30 bg-red-500/10 text-red-200'
              : 'border-[#84cc16]/30 bg-[#0b1b10]/90 text-neutral-200'
          )}
        >
          {feedback.kind === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#84cc16]" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}
    </div>
  );
}
