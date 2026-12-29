'use client';

import * as React from 'react';
import { Check, Copy, Eye, EyeOff, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface TotpFactorSummary {
  id: string;
  friendlyName: string;
  status: string;
}

export interface MfaEnrollmentCardProps {
  onStatusChanged?: () => void;
}

/**
 * Self-service TOTP multi-factor authentication setup & factor management widget
 * for authenticated customer accounts on /account.
 */
export function MfaEnrollmentCard({ onStatusChanged }: MfaEnrollmentCardProps) {
  const [loading, setLoading] = React.useState(true);
  const [factors, setFactors] = React.useState<TotpFactorSummary[]>([]);
  const [pendingFactorId, setPendingFactorId] = React.useState<string | null>(null);
  const [qrCode, setQrCode] = React.useState<string | null>(null);
  const [secret, setSecret] = React.useState<string | null>(null);
  const [showSecret, setShowSecret] = React.useState(false);
  const [copiedSecret, setCopiedSecret] = React.useState(false);
  const [verifyCode, setVerifyCode] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const fetchFactorsList = React.useCallback(async (): Promise<{
    factors: TotpFactorSummary[];
    errorMessage: string | null;
  }> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return { factors: [], errorMessage: 'Authentication service is not configured.' };
    }
    const { data, error: listErr } = await supabase.auth.mfa.listFactors();
    if (listErr) {
      return { factors: [], errorMessage: 'Unable to check MFA status.' };
    }
    const verified = (data?.all ?? [])
      .filter((f) => f.status === 'verified')
      .map((f) => ({
        id: f.id,
        friendlyName: f.friendly_name ?? 'Authenticator App',
        status: f.status,
      }));
    return { factors: verified, errorMessage: null };
  }, []);

  const loadFactors = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFactorsList();
      setFactors(result.factors);
      setError(result.errorMessage);
    } finally {
      setLoading(false);
    }
  }, [fetchFactorsList]);

  React.useEffect(() => {
    let active = true;
    void fetchFactorsList().then((result) => {
      if (!active) return;
      setFactors(result.factors);
      setError(result.errorMessage);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchFactorsList]);

  const startEnrollment = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;

      const existing = await supabase.auth.mfa.listFactors();
      for (const factor of existing.data?.all ?? []) {
        if (factor.status === 'unverified') {
          await supabase.auth.mfa.unenroll({ factorId: factor.id }).catch(() => undefined);
        }
      }

      const { data, error: enrollErr } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'BRIELLE Authenticator',
      });
      if (enrollErr || !data || data.type !== 'totp') {
        setError(enrollErr?.message ?? 'Unable to begin two-factor setup.');
        return;
      }

      setPendingFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
      setVerifyCode('');
    } finally {
      setBusy(false);
    }
  };

  const confirmEnrollment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!pendingFactorId) return;
    setError(null);
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
        factorId: pendingFactorId,
        code: verifyCode.trim(),
      });
      if (verifyErr) {
        setError('Invalid or expired verification code. Check your authenticator app and try again.');
        return;
      }
      setPendingFactorId(null);
      setQrCode(null);
      setSecret(null);
      setVerifyCode('');
      setNotice('Two-factor authentication is now enabled.');
      await loadFactors();
      onStatusChanged?.();
    } finally {
      setBusy(false);
    }
  };

  const removeFactor = async (factorId: string) => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      const { error: unenrollErr } = await supabase.auth.mfa.unenroll({ factorId });
      if (unenrollErr) {
        setError(unenrollErr.message ?? 'Unable to remove factor. Ensure your current session is AAL2 verified.');
        return;
      }
      setNotice('Authenticator factor removed.');
      await loadFactors();
      onStatusChanged?.();
    } finally {
      setBusy(false);
    }
  };

  const handleCopySecret = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      setCopiedSecret(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-4 text-xs text-neutral-400">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Checking two-factor authentication status...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {factors.length > 0 && (
        <div className="space-y-2">
          {factors.map((factor) => (
            <div
              key={factor.id}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-white" />
                <div>
                  <p className="font-semibold text-white">{factor.friendlyName}</p>
                  <p className="text-[11px] text-neutral-400">Verified TOTP factor</p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void removeFactor(factor.id)}
                className="h-7 gap-1 border-white/15 px-2.5 text-[11px]"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </Button>
            </div>
          ))}
        </div>
      )}

      {pendingFactorId && qrCode ? (
        <form onSubmit={confirmEnrollment} className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
          <p className="text-xs text-neutral-300">
            Scan this QR code in Google Authenticator, 1Password, or Authy, then enter the 6-digit code below.
          </p>
          <div className="flex justify-center">
            <div className="rounded-xl bg-white p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrCode} alt="Authenticator QR code" className="h-36 w-36" />
            </div>
          </div>
          {secret && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span>Manual setup key</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSecret((prev) => !prev)}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    {showSecret ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    <span>{showSecret ? 'Hide' : 'Reveal'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopySecret()}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    {copiedSecret ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedSecret ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
              <p className="rounded-lg border border-white/10 bg-[#050508] px-2.5 py-1.5 font-mono text-xs tracking-wider text-white break-all">
                {showSecret ? secret : '••••••••••••••••••••••••••••••••'}
              </p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="customerTotpConfirm" className="text-xs text-neutral-300">
              Verification Code
            </Label>
            <Input
              id="customerTotpConfirm"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="000000"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              required
              disabled={busy}
              className="border-white/15 bg-[#050508] text-center font-mono text-base tracking-[0.3em]"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => { setPendingFactorId(null); setQrCode(null); setSecret(null); }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="lime" size="sm" className="flex-1" disabled={busy}>
              {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Verify &amp; Activate
            </Button>
          </div>
        </form>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void startEnrollment()}
          className="w-full justify-center gap-2 border-white/15"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          <span>{factors.length > 0 ? 'Add Another Authenticator App' : 'Enable Authenticator App (TOTP)'}</span>
        </Button>
      )}

      {error && <p className="text-xs text-red-300">{error}</p>}
      {notice && <p className="text-xs text-white">{notice}</p>}
    </div>
  );
}
