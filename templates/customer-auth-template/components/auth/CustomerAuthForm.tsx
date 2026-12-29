'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordField } from './PasswordField';
import { useAuth } from '@/lib/auth/auth-context';
import { useAuthProviders } from '@/hooks/use-auth-providers';
import { evaluatePasswordStrength } from '@/lib/auth/password-policy';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { safeRedirectPath } from '@/lib/auth/safe-redirect';
import { cn } from '@/lib/utils';

type AuthMode = 'signin' | 'register' | 'reset' | 'magiclink';

export interface CustomerAuthFormProps {
  defaultRedirect?: string;
  initialError?: string | null;
  initialMode?: AuthMode;
  embedded?: boolean;
  showLegalLinks?: boolean;
  onAuthenticated?: () => void;
}

/**
 * Shared customer email authentication panel supporting Sign In, Create Account,
 * Email Verification (with resend), Password Reset, optional Magic Link (when
 * deliberately enabled), and customer TOTP MFA verification.
 */
export function CustomerAuthForm({
  defaultRedirect = '/account',
  initialError = null,
  initialMode = 'signin',
  embedded = false,
  showLegalLinks = true,
  onAuthenticated,
}: CustomerAuthFormProps) {
  const router = useRouter();
  const {
    signIn,
    signUp,
    resetPassword,
    signInWithMagicLink,
    resendVerificationEmail,
  } = useAuth();
  const { status: providerStatus } = useAuthProviders();

  const [mode, setMode] = React.useState<AuthMode>(initialMode);
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [fullName, setFullName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [mfaStep, setMfaStep] = React.useState<{
    factors: Array<{ id: string; friendlyName: string }>;
    selectedFactorId: string;
    code: string;
  } | null>(null);
  const [error, setError] = React.useState<string | null>(initialError);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [pendingVerifyEmail, setPendingVerifyEmail] = React.useState<string | null>(null);
  const [existingAccountPrompt, setExistingAccountPrompt] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const displayError = error ?? initialError;

  const passwordEvaluation = React.useMemo(
    () => evaluatePasswordStrength(password, { email, fullName }),
    [email, fullName, password]
  );

  const passwordsMatch = password === confirmPassword;

  const resolveDestination = React.useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    const rawTarget = params.get('next') ?? params.get('redirect');
    return {
      hasExplicit: Boolean(rawTarget),
      path: safeRedirectPath(rawTarget, defaultRedirect),
    };
  }, [defaultRedirect]);

  const finishSignInNavigation = React.useCallback(() => {
    onAuthenticated?.();
    const { hasExplicit, path } = resolveDestination();
    if (hasExplicit || window.location.pathname !== path) {
      router.push(path);
      router.refresh();
    }
  }, [onAuthenticated, resolveDestination, router]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setNotice(null);
    setPendingVerifyEmail(null);
    setExistingAccountPrompt(false);
    setPassword('');
    setConfirmPassword('');
    setMfaStep(null);
  };

  const handleResendVerification = async () => {
    const targetEmail = (pendingVerifyEmail ?? email).trim();
    if (!targetEmail || resending) return;
    setResending(true);
    setError(null);
    try {
      const result = await resendVerificationEmail(targetEmail);
      if (!result.success) {
        setError(result.error ?? 'Unable to resend verification email.');
      } else {
        setNotice(`Verification link re-sent to ${targetEmail}. Please check your inbox and spam folder.`);
      }
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setExistingAccountPrompt(false);

    if (mode === 'register') {
      if (!fullName.trim()) {
        setError('Full name is required.');
        return;
      }
      if (!passwordEvaluation.isCompliant) {
        setError(passwordEvaluation.failedRules[0] ?? 'Choose a stronger password.');
        return;
      }
      if (!passwordsMatch) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const result = await signIn(email.trim(), password);
        if (!result.success) {
          setError(result.error ?? 'Unable to sign in.');
          if (result.unconfirmedEmail) {
            setPendingVerifyEmail(email.trim());
          }
          return;
        }
        if (result.requiresMfa && result.factors?.length) {
          setMfaStep({
            factors: result.factors,
            selectedFactorId: result.factors[0].id,
            code: '',
          });
          return;
        }
        finishSignInNavigation();
        return;
      }

      if (mode === 'register') {
        const cleanEmail = email.trim();
        const result = await signUp({
          email: cleanEmail,
          password,
          fullName: fullName.trim(),
          phone: phone.trim() || undefined,
        });
        if (!result.success) {
          setError(result.error ?? 'Unable to create account.');
          if (result.existingAccount) {
            setExistingAccountPrompt(true);
          }
          return;
        }
        if (result.requiresVerification) {
          setPendingVerifyEmail(cleanEmail);
          setNotice(
            `Account created for ${cleanEmail}. Check your email to verify your address before signing in.`
          );
          setMode('signin');
          setPassword('');
          setConfirmPassword('');
          return;
        }
        finishSignInNavigation();
        return;
      }

      if (mode === 'magiclink') {
        const { path } = resolveDestination();
        const result = await signInWithMagicLink(email.trim(), { next: path });
        if (!result.success) {
          setError(result.error ?? 'Unable to send sign-in link.');
          return;
        }
        setNotice(`A one-tap sign-in link has been sent to ${email.trim()}.`);
        return;
      }

      const resetRes = await resetPassword(email.trim());
      if (!resetRes.success) {
        setError(resetRes.error ?? 'Unable to send password reset link.');
        return;
      }
      setNotice('If an account exists for that email address, a password reset link has been sent.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaVerify = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!mfaStep) return;
    setError(null);
    setSubmitting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setError('Authentication service is unavailable.');
        return;
      }
      const { error: mfaError } = await supabase.auth.mfa.challengeAndVerify({
        factorId: mfaStep.selectedFactorId,
        code: mfaStep.code.trim(),
      });
      if (mfaError) {
        setError('Invalid or expired verification code.');
        return;
      }
      finishSignInNavigation();
    } finally {
      setSubmitting(false);
    }
  };

  const renderLegalFooter = () =>
    showLegalLinks ? (
      <div className="border-t border-white/10 pt-3 text-center text-xs text-neutral-400">
        <span>By continuing, you agree to our </span>
        <Link
          href="/privacy-policy"
          className="inline-flex min-h-[44px] items-center px-1 font-medium text-neutral-200 underline underline-offset-4 transition-colors hover:text-[#84cc16]"
        >
          Privacy Policy
        </Link>
        <span aria-hidden="true" className="mx-1 text-neutral-600">
          |
        </span>
        <Link
          href="/terms-of-service"
          className="inline-flex min-h-[44px] items-center px-1 font-medium text-neutral-200 underline underline-offset-4 transition-colors hover:text-[#84cc16]"
        >
          Terms of Service
        </Link>
      </div>
    ) : null;

  if (mfaStep) {
    const mfaBody = (
      <form onSubmit={handleMfaVerify} className="space-y-4">
        <p className="text-xs text-neutral-400">
          Enter the 6-digit code from your authenticator app to complete sign-in.
        </p>
        <div className="space-y-2">
          <Label htmlFor="customerMfaCode" className="text-xs text-neutral-300">
            Authenticator Code
          </Label>
          <Input
            id="customerMfaCode"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder="000000"
            value={mfaStep.code}
            onChange={(e) =>
              setMfaStep((prev) =>
                prev ? { ...prev, code: e.target.value.replace(/\D/g, '').slice(0, 6) } : null
              )
            }
            required
            disabled={submitting}
            className="border-white/15 bg-[#050806] text-center font-mono text-lg tracking-[0.35em]"
          />
        </div>

        {displayError && (
          <p className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{displayError}</span>
          </p>
        )}

        <Button
          type="submit"
          variant="lime"
          className="w-full bg-gradient-to-r from-[#93E848] via-[#84CC16] to-[#65A30D] text-[#041106] hover:brightness-110"
          state={submitting ? 'loading' : displayError ? 'error' : 'idle'}
          loadingLabel="Verifying..."
          disabled={submitting}
        >
          Verify &amp; Sign In
        </Button>
        <button
          type="button"
          onClick={() => {
            setMfaStep(null);
            setError(null);
          }}
          className="cta-base cta-touch px-1 text-xs text-neutral-400 underline-offset-4 hover:text-white hover:underline"
        >
          Back to password sign-in
        </button>
      </form>
    );

    if (embedded) return mfaBody;

    return (
      <Card className="border-white/10 bg-[#08110b]/90">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg text-white">
            <ShieldCheck className="h-5 w-5 text-[#84cc16]" />
            Two-Factor Verification
          </CardTitle>
        </CardHeader>
        <CardContent>{mfaBody}</CardContent>
      </Card>
    );
  }

  const modeHeading =
    mode === 'signin'
      ? 'Sign In'
      : mode === 'register'
        ? 'Create Account'
        : mode === 'magiclink'
          ? 'Email Sign-In Link'
          : 'Reset Password';

  const formContent = (
    <div className="space-y-4">
      {/* Compact segmented mode pills */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#050806] p-1">
        <button
          type="button"
          onClick={() => switchMode('signin')}
          aria-pressed={mode === 'signin'}
          className={cn(
            'cta-base min-h-[44px] rounded-lg px-3 text-xs font-semibold transition-all',
            mode === 'signin'
              ? 'bg-[#84cc16] text-[#041106] shadow-sm'
              : 'text-neutral-300 hover:bg-white/5 hover:text-white'
          )}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => switchMode('register')}
          aria-pressed={mode === 'register'}
          className={cn(
            'cta-base min-h-[44px] rounded-lg px-3 text-xs font-semibold transition-all',
            mode === 'register'
              ? 'bg-[#84cc16] text-[#041106] shadow-sm'
              : 'text-neutral-300 hover:bg-white/5 hover:text-white'
          )}
        >
          Create Account
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'register' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="customerFullName" className="text-xs text-neutral-300">
                Full Name
              </Label>
              <Input
                id="customerFullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
                required
                disabled={submitting}
                className="border-white/15 bg-[#050806]"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customerPhone" className="text-xs text-neutral-300">
                Phone Number
              </Label>
              <Input
                id="customerPhone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                disabled={submitting}
                placeholder="+233..."
                className="border-white/15 bg-[#050806]"
              />
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="customerEmail" className="text-xs text-neutral-300">
            Email
          </Label>
          <Input
            id="customerEmail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="you@example.com"
            required
            disabled={submitting}
            className="border-white/15 bg-[#050806]"
          />
        </div>

        {mode !== 'reset' && mode !== 'magiclink' && (
          <PasswordField
            key={mode}
            id="customerPassword"
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            required
            disabled={submitting}
            allowGenerate={mode === 'register'}
            onGenerate={(generated) => setConfirmPassword(generated)}
            showStrength={mode === 'register'}
            showRequirements={mode === 'register'}
            strengthContext={{ email, fullName }}
            inputClassName="bg-[#050806]"
          />
        )}

        {mode === 'register' && (
          <div className="space-y-2">
            <PasswordField
              id="customerConfirmPassword"
              label="Confirm Password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
              required
              disabled={submitting}
              inputClassName="bg-[#050806]"
            />
            {confirmPassword.length > 0 && (
              <p className={`text-[11px] ${passwordsMatch ? 'text-[#84cc16]' : 'text-red-300'}`}>
                {passwordsMatch ? 'Passwords match.' : 'Passwords do not match.'}
              </p>
            )}
          </div>
        )}

        {displayError && (
          <div
            role="alert"
            className="space-y-2 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-xs text-red-200"
          >
            <p className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{displayError}</span>
            </p>
            {existingAccountPrompt && (
              <div className="flex flex-wrap gap-2 pl-6">
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="cta-base min-h-[36px] rounded-lg border border-white/15 bg-white/10 px-3 text-[11px] font-semibold text-white hover:bg-white/20"
                >
                  Switch to Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="cta-base min-h-[36px] rounded-lg border border-white/10 px-3 text-[11px] font-medium text-neutral-200 hover:bg-white/10"
                >
                  Reset Password
                </button>
              </div>
            )}
          </div>
        )}

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="space-y-2 rounded-xl border border-[#84cc16]/30 bg-[#0b1f10]/80 px-3 py-2.5 text-xs text-white"
          >
            <p className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#84cc16]" />
              <span>{notice}</span>
            </p>
          </div>
        )}

        {pendingVerifyEmail && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-neutral-300">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-[#84cc16]" />
              <span>Didn&apos;t receive the verification email?</span>
            </span>
            <button
              type="button"
              disabled={resending}
              onClick={() => void handleResendVerification()}
              className="cta-base min-h-[36px] rounded-lg border border-[#84cc16]/35 bg-[#84cc16]/10 px-3 text-[11px] font-semibold text-[#a3e635] hover:bg-[#84cc16]/20 disabled:opacity-50"
            >
              {resending ? 'Sending...' : 'Resend link'}
            </button>
          </div>
        )}

        <Button
          type="submit"
          variant="lime"
          className="w-full bg-gradient-to-r from-[#93E848] via-[#84CC16] to-[#65A30D] font-bold text-[#041106] shadow-[0_10px_28px_-10px_rgba(132,204,22,0.55)] hover:brightness-110"
          state={submitting ? 'loading' : displayError ? 'error' : notice ? 'success' : 'idle'}
          loadingLabel="Please wait..."
          disabled={submitting}
        >
          {mode === 'signin'
            ? 'Sign In'
            : mode === 'register'
              ? 'Create Account'
              : mode === 'magiclink'
                ? 'Send One-Tap Sign-In Link'
                : 'Send Reset Link'}
        </Button>

        <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs text-neutral-400">
          {mode !== 'signin' && (
            <button
              type="button"
              className="cta-base cta-touch px-1 underline-offset-4 hover:text-white hover:underline"
              onClick={() => switchMode('signin')}
            >
              Sign in instead
            </button>
          )}
          {mode !== 'register' && (
            <button
              type="button"
              className="cta-base cta-touch px-1 underline-offset-4 hover:text-white hover:underline"
              onClick={() => switchMode('register')}
            >
              Create an account
            </button>
          )}
          {mode !== 'reset' && (
            <button
              type="button"
              className="cta-base cta-touch px-1 underline-offset-4 hover:text-white hover:underline"
              onClick={() => switchMode('reset')}
            >
              Forgot password?
            </button>
          )}
          {providerStatus.passwordlessEnabled && mode !== 'magiclink' && (
            <button
              type="button"
              className="cta-base cta-touch inline-flex items-center gap-1 px-1 text-[#a3e635] underline-offset-4 hover:underline"
              onClick={() => switchMode('magiclink')}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>Email me a sign-in link</span>
            </button>
          )}
        </div>
      </form>

      {renderLegalFooter()}
    </div>
  );

  if (embedded) {
    return (
      <div className="space-y-3">
        <h3 className="sr-only">{modeHeading}</h3>
        {formContent}
      </div>
    );
  }

  return (
    <Card className="border-white/10 bg-[#08110b]/90">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg text-white">{modeHeading}</CardTitle>
      </CardHeader>
      <CardContent>{formContent}</CardContent>
    </Card>
  );
}
