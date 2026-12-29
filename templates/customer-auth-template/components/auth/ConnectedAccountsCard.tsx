'use client';

import * as React from 'react';
import type { UserIdentity } from '@supabase/supabase-js';
import { AlertCircle, CheckCircle2, Link2, Loader2, Mail, Unlink } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-context';
import { useAuthProviders } from '@/hooks/use-auth-providers';
import { OAUTH_PROVIDERS, type OAuthProviderId } from '@/lib/auth/oauth-providers';
import { ProviderIcon } from '@/components/auth/SocialAuthButtons';
import { Button } from '@/components/ui/button';

/**
 * Displays and manages linked authentication identities (Email & Password, Google,
 * Apple, Facebook) for the signed-in customer account when supported by Supabase Auth.
 */
export function ConnectedAccountsCard() {
  const { getLinkedIdentities, linkOAuthProvider, unlinkOAuthIdentity, user } = useAuth();
  const { status } = useAuthProviders();

  const [identities, setIdentities] = React.useState<UserIdentity[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const loadIdentities = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await getLinkedIdentities();
    if (result.error) {
      setError(result.error);
    } else {
      setIdentities(result.identities);
    }
    setLoading(false);
  }, [getLinkedIdentities]);

  React.useEffect(() => {
    let active = true;
    void getLinkedIdentities().then((result) => {
      if (!active) return;
      if (result.error) {
        setError(result.error);
      } else {
        setIdentities(result.identities);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [getLinkedIdentities]);

  const handleLink = async (provider: OAuthProviderId, providerName: string) => {
    setError(null);
    setNotice(null);
    if (!status.providers[provider]) {
      setError(
        `${providerName} sign-in is not yet configured on the authentication server.`
      );
      return;
    }

    setBusyKey(`link:${provider}`);
    try {
      const result = await linkOAuthProvider(provider);
      if (!result.success) {
        setError(result.error ?? `Unable to link ${providerName}.`);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnlink = async (identity: UserIdentity) => {
    if (identities.length <= 1) {
      setError('Keep at least one active sign-in method on your account.');
      return;
    }
    setError(null);
    setNotice(null);
    setBusyKey(`unlink:${identity.id}`);
    try {
      const result = await unlinkOAuthIdentity(identity);
      if (!result.success) {
        setError(result.error ?? 'Unable to unlink that sign-in method.');
        return;
      }
      setNotice('Sign-in method unlinked.');
      await loadIdentities();
    } finally {
      setBusyKey(null);
    }
  };

  const emailIdentity = identities.find((item) => item.provider === 'email');

  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-white">Connected Sign-In Methods</p>
          <p className="text-xs text-neutral-400">
            Link social accounts to your existing BRIELLE profile to keep one order history.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-2 text-xs text-neutral-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Checking connected accounts...</span>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080d09] px-3 py-2.5 text-xs">
            <div className="flex min-w-0 items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-[#84cc16]" />
              <div className="min-w-0">
                <p className="font-semibold text-white">Email &amp; Password</p>
                <p className="truncate text-[11px] text-neutral-400">
                  {emailIdentity
                    ? (emailIdentity.identity_data?.email as string | undefined) || user?.email || 'Connected'
                    : 'Not linked'}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-medium text-neutral-200">
              {emailIdentity ? 'Connected' : 'Available'}
            </span>
          </div>

          {OAUTH_PROVIDERS.map((provider) => {
            const linked = identities.find((item) => item.provider === provider.id);
            const providerEnabled = status.configured && status.providers[provider.id];
            const isLinking = busyKey === `link:${provider.id}`;
            const isUnlinking = linked && busyKey === `unlink:${linked.id}`;
            const canUnlink = Boolean(linked && identities.length > 1);

            return (
              <div
                key={provider.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080d09] px-3 py-2.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <ProviderIcon provider={provider.id} className="h-4 w-4 shrink-0 text-white" />
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{provider.name}</p>
                    <p className="truncate text-[11px] text-neutral-400">
                      {linked
                        ? (linked.identity_data?.email as string | undefined) || 'Connected'
                        : providerEnabled
                          ? 'Ready to link'
                          : 'Provider setup pending'}
                    </p>
                  </div>
                </div>

                {linked ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!canUnlink || busyKey !== null}
                    onClick={() => void handleUnlink(linked)}
                    className="h-9 min-h-[36px] gap-1.5 border-white/15 text-xs"
                  >
                    {isUnlinking ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Unlink className="h-3.5 w-3.5" />
                    )}
                    <span>{canUnlink ? 'Unlink' : 'Primary'}</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyKey !== null}
                    onClick={() => void handleLink(provider.id, provider.name)}
                    className="h-9 min-h-[36px] gap-1.5 border-white/15 text-xs"
                  >
                    {isLinking ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" />
                    )}
                    <span>{providerEnabled ? 'Connect' : 'Unavailable'}</span>
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <p className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
      {notice && (
        <p className="flex items-start gap-2 rounded-xl border border-[#84cc16]/30 bg-[#84cc16]/10 px-3 py-2 text-xs text-white">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#84cc16]" />
          <span>{notice}</span>
        </p>
      )}
    </div>
  );
}
