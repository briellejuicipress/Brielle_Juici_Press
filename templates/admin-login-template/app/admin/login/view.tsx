'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Leaf,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordField } from '@/components/auth/PasswordField';

export interface AdminLoginFactor {
  id: string;
  type: string;
  friendlyName: string;
}

export interface AdminLoginViewProps {
  ownerConfigured: boolean;
  initialStep: 'credentials' | 'mfa_verify' | 'mfa_enroll';
  initialFactors: AdminLoginFactor[];
  initialNotice: string | null;
  initialError: string | null;
  redirectTarget: string;
}

export function AdminLoginView({
  ownerConfigured,
  initialStep,
  initialFactors,
  initialNotice,
  initialError,
  redirectTarget,
}: AdminLoginViewProps) {
  const router = useRouter();
  const [step, setStep] = React.useState<'credentials' | 'mfa_verify' | 'mfa_enroll'>(initialStep);
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [factors, setFactors] = React.useState<AdminLoginFactor[]>(initialFactors);
  const [selectedFactorId, setSelectedFactorId] = React.useState<string>(initialFactors[0]?.id ?? '');
  const [totpCode, setTotpCode] = React.useState('');

  const [enrollData, setEnrollData] = React.useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [showEnrollSecret, setShowEnrollSecret] = React.useState(false);
  const [copiedSecret, setCopiedSecret] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [enrolling, setEnrolling] = React.useState(false);
  const [error, setError] = React.useState<string | null>(initialError);
  const [notice, setNotice] = React.useState<string | null>(initialNotice);
  const [cooldownSeconds, setCooldownSeconds] = React.useState(0);

  React.useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const startMfaEnrollment = React.useCallback(async () => {
    setEnrolling(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/admin/mfa/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        factorId?: string;
        qrCode?: string;
        secret?: string;
        error?: string;
      };
      if (!res.ok || !body.factorId || !body.qrCode || !body.secret) {
        setError(body.error ?? 'Unable to initialize authenticator setup.');
        return;
      }
      setEnrollData({
        factorId: body.factorId,
        qrCode: body.qrCode,
        secret: body.secret,
      });
      setSelectedFactorId(body.factorId);
      setTotpCode('');
    } finally {
      setEnrolling(false);
    }
  }, []);

  React.useEffect(() => {
    if (step !== 'mfa_enroll' || enrollData || enrolling) return;
    const timer = window.setTimeout(() => {
      void startMfaEnrollment();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [enrollData, enrolling, startMfaEnrollment, step]);

  const handlePrimarySubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ownerConfigured || cooldownSeconds > 0) return;

    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        step?: 'mfa_verify' | 'mfa_enroll';
        factors?: AdminLoginFactor[];
        error?: string;
        retryAfterSeconds?: number;
      };

      if (typeof body.retryAfterSeconds === 'number' && body.retryAfterSeconds > 0) {
        setCooldownSeconds(body.retryAfterSeconds);
      }

      if (!res.ok || !body.ok) {
        setPassword('');
        setError(body.error ?? 'Invalid credentials or unauthorized access.');
        return;
      }

      setPassword('');
      if (body.step === 'mfa_verify' && Array.isArray(body.factors) && body.factors.length > 0) {
        setFactors(body.factors);
        setSelectedFactorId(body.factors[0].id);
        setTotpCode('');
        setStep('mfa_verify');
        setNotice('Primary credentials verified. Enter your authenticator code to complete sign-in.');
      } else {
        setStep('mfa_enroll');
        setNotice('Multi-factor authentication enrollment is required before entering the admin console.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (cooldownSeconds > 0) return;

    const factorId = step === 'mfa_enroll' ? enrollData?.factorId : selectedFactorId;
    if (!factorId) {
      setError('No authenticator factor selected.');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/admin/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          factorId,
          code: totpCode.trim(),
          next: redirectTarget,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
        retryAfterSeconds?: number;
      };

      if (typeof body.retryAfterSeconds === 'number' && body.retryAfterSeconds > 0) {
        setCooldownSeconds(body.retryAfterSeconds);
      }

      if (!res.ok || !body.ok) {
        setTotpCode('');
        setError(body.error ?? 'Invalid or expired authenticator code.');
        return;
      }

      router.replace(body.redirectTo ?? redirectTarget);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetToCredentials = async () => {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await fetch('/api/auth/admin/logout', { method: 'POST' });
      setEnrollData(null);
      setFactors([]);
      setSelectedFactorId('');
      setTotpCode('');
      setStep('credentials');
    } finally {
      setSubmitting(false);
    }
  };

  const copyEnrollSecret = async () => {
    if (!enrollData?.secret) return;
    try {
      await navigator.clipboard.writeText(enrollData.secret);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      setCopiedSecret(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#050508] text-white px-4 py-12 pb-[max(3rem,env(safe-area-inset-bottom))] flex flex-col items-center justify-center">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold tracking-widest text-white">
            <Leaf className="h-3.5 w-3.5" />
            <span>BRIELLE JUICI PRESS</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Owner Administration</h1>
          <p className="text-xs text-neutral-400">
            Protected console access verified by password and multi-factor authentication (AAL2).
          </p>
        </div>

        <Card className="border-white/10 bg-[#0b0b0b] shadow-2xl">
          <CardHeader className="pb-4 border-b border-white/5">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-white">
                {step === 'credentials' ? (
                  <>
                    <Lock className="h-4 w-4 text-white" />
                    <span>Administrator Sign In</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4 text-white" />
                    <span>
                      {step === 'mfa_verify' ? 'MFA Verification (AAL2)' : 'Authenticator Setup Required'}
                    </span>
                  </>
                )}
              </CardTitle>
              <span className="shrink-0 whitespace-nowrap rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-300">
                Single Owner
              </span>
            </div>
            <div className="mt-3 flex flex-wrap sm:flex-nowrap items-center gap-2 text-[10px] font-medium">
              <span
                className={
                  step === 'credentials'
                    ? 'whitespace-nowrap rounded-full bg-white px-2.5 py-0.5 font-semibold text-black'
                    : 'whitespace-nowrap rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-neutral-300'
                }
              >
                1. Owner Credentials
              </span>
              <span className="hidden min-[360px]:block h-px flex-1 bg-white/10" aria-hidden="true" />
              <span
                className={
                  step !== 'credentials'
                    ? 'whitespace-nowrap rounded-full bg-white px-2.5 py-0.5 font-semibold text-black'
                    : 'whitespace-nowrap rounded-full border border-white/10 bg-transparent px-2.5 py-0.5 text-neutral-500'
                }
              >
                2. AAL2 Verification
              </span>
            </div>
          </CardHeader>

          <CardContent className="pt-5 space-y-4">
            {!ownerConfigured && (
              <div className="rounded-xl border border-white/15 bg-white/5 p-3.5 text-xs text-neutral-300 space-y-1.5">
                <p className="font-semibold text-white">Owner Provisioning Required</p>
                <p className="text-neutral-400 leading-relaxed">
                  Administrative sign-in is locked until server-side owner provisioning is completed.
                </p>
              </div>
            )}

            {notice && (
              <div className="rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-xs text-white">
                {notice}
              </div>
            )}

            {cooldownSeconds > 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                <Clock className="h-4 w-4 shrink-0" />
                <span>Temporary security cooldown active. Try again in {cooldownSeconds}s.</span>
              </div>
            )}

            {step === 'credentials' && (
              <form onSubmit={handlePrimarySubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="adminEmail" className="text-xs font-medium text-neutral-300">
                    Owner Email
                  </Label>
                  <Input
                    id="adminEmail"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="username"
                    placeholder="owner@briellejuicipress.com"
                    required
                    disabled={!ownerConfigured || submitting || cooldownSeconds > 0}
                    className="border-white/15 bg-[#050508] text-white"
                  />
                </div>

                <PasswordField
                  id="adminPassword"
                  label="Password"
                  value={password}
                  onChange={setPassword}
                  autoComplete="current-password"
                  required
                  disabled={!ownerConfigured || submitting || cooldownSeconds > 0}
                  showStrength
                  strengthContext={{ email }}
                />

                {error && (
                  <p className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </p>
                )}

                <Button
                  type="submit"
                  variant="lime"
                  className="w-full"
                  disabled={!ownerConfigured || submitting || cooldownSeconds > 0}
                >
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {submitting ? 'Verifying credentials...' : 'Continue to MFA Verification'}
                </Button>
              </form>
            )}

            {step === 'mfa_verify' && (
              <form onSubmit={handleMfaSubmit} className="space-y-4">
                {factors.length > 1 && (
                  <div className="space-y-1.5">
                    <Label htmlFor="mfaFactor" className="text-xs text-neutral-300">
                      Authenticator Device
                    </Label>
                    <select
                      id="mfaFactor"
                      value={selectedFactorId}
                      onChange={(e) => setSelectedFactorId(e.target.value)}
                      className="h-10 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                    >
                      {factors.map((factor) => (
                        <option key={factor.id} value={factor.id}>
                          {factor.friendlyName} ({factor.type.toUpperCase()})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="adminTotpCode" className="text-xs text-neutral-300">
                    6-Digit Authenticator Code
                  </Label>
                  <Input
                    id="adminTotpCode"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="000000"
                    value={totpCode}
                    onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    required
                    disabled={submitting || cooldownSeconds > 0}
                    className="border-white/15 bg-[#050508] text-center font-mono text-lg tracking-[0.35em] text-white"
                  />
                </div>

                {error && (
                  <p className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </p>
                )}

                <Button
                  type="submit"
                  variant="lime"
                  className="w-full"
                  disabled={submitting || cooldownSeconds > 0 || totpCode.length !== 6}
                >
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {submitting ? 'Confirming AAL2...' : 'Verify & Open Console'}
                </Button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleResetToCredentials()}
                  className="cta-base cta-touch px-1 text-xs text-neutral-400 underline-offset-4 hover:text-white hover:underline"
                >
                  Sign out and start over
                </button>
              </form>
            )}

            {step === 'mfa_enroll' && (
              <div className="space-y-4">
                {enrolling || !enrollData ? (
                  <div className="flex items-center gap-2 py-4 text-xs text-neutral-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Preparing authenticator QR code...</span>
                  </div>
                ) : (
                  <form onSubmit={handleMfaSubmit} className="space-y-4">
                    <p className="text-xs text-neutral-300 leading-relaxed">
                      Scan this QR code in your authenticator app (1Password, Google Authenticator, or Authy), then enter the 6-digit code to activate AAL2 protection.
                    </p>

                    <div className="flex justify-center">
                      <div className="rounded-xl bg-white p-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={enrollData.qrCode} alt="Owner MFA QR code" className="h-40 w-40" />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-neutral-400">
                        <span className="inline-flex items-center gap-1">
                          <KeyRound className="h-3 w-3" />
                          Manual setup secret
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowEnrollSecret((prev) => !prev)}
                            className="cta-base cta-touch inline-flex items-center gap-1 px-2 hover:text-white"
                          >
                            {showEnrollSecret ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            <span>{showEnrollSecret ? 'Hide' : 'Reveal'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void copyEnrollSecret()}
                            className="cta-base cta-touch inline-flex items-center gap-1 px-2 hover:text-white"
                          >
                            {copiedSecret ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedSecret ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                      <p className="rounded-lg border border-white/10 bg-[#050508] px-3 py-2 font-mono text-xs tracking-wider text-white break-all">
                        {showEnrollSecret ? enrollData.secret : '••••••••••••••••••••••••••••••••'}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="adminEnrollTotp" className="text-xs text-neutral-300">
                        6-Digit Verification Code
                      </Label>
                      <Input
                        id="adminEnrollTotp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        placeholder="000000"
                        value={totpCode}
                        onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                        required
                        disabled={submitting}
                        className="border-white/15 bg-[#050508] text-center font-mono text-base sm:text-lg tracking-[0.35em] text-white"
                      />
                    </div>

                    {error && (
                      <p className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{error}</span>
                      </p>
                    )}

                    <Button
                      type="submit"
                      variant="lime"
                      className="w-full"
                      disabled={submitting || totpCode.length !== 6}
                    >
                      {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {submitting ? 'Activating MFA...' : 'Activate MFA & Enter Console'}
                    </Button>
                  </form>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleResetToCredentials()}
                  className="cta-base cta-touch px-1 text-xs text-neutral-400 underline-offset-4 hover:text-white hover:underline"
                >
                  Cancel and sign out
                </button>
              </div>
            )}

            <div className="border-t border-white/5 pt-3 text-[11px] text-neutral-500 flex flex-wrap items-center justify-between gap-2">
              <span>15m idle · 8h max session</span>
              <Link href="/" className="hover:text-neutral-300 transition">
                Return to storefront
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
