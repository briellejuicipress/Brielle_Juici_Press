'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordField } from './PasswordField';
import { useAuth } from '@/lib/auth/auth-context';
import { evaluatePasswordStrength } from '@/lib/auth/password-policy';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { safeRedirectPath } from '@/lib/auth/safe-redirect';

type AuthMode = 'signin' | 'register' | 'reset';

export interface CustomerAuthFormProps {
  defaultRedirect?: string;
  initialError?: string | null;
  onAuthenticated?: () => void;
}

/**
 * Shared customer authentication panel for /login and /account supporting
 * sign-in, strong-password registration with generator/checklist, reset email,
 * and optional customer TOTP MFA verification.
 */
export function CustomerAuthForm({
  defaultRedirect = '/account',
  initialError = null,
  onAuthenticated,
}: CustomerAuthFormProps) {
  const router = useRouter();
  const { signIn, signUp, resetPassword } = useAuth();

  const [mode, setMode] = React.useState<AuthMode>('signin');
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
    setPassword('');
    setConfirmPassword('');
    setMfaStep(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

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
        const result = await signUp({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          phone: phone.trim() || undefined,
        });
        if (!result.success) {
          setError(result.error ?? 'Unable to create account.');
          return;
        }
        if (result.requiresVerification) {
          setNotice('Account created. Check your email to confirm your address before signing in.');
          setMode('signin');
          setPassword('');
          setConfirmPassword('');
          return;
        }
        finishSignInNavigation();
        return;
      }

      await resetPassword(email.trim());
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

  if (mfaStep) {
    return (
      <Card className="border-white/10 bg-[#0b0b0b]">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg text-white">
            <ShieldCheck className="h-5 w-5 text-white" />
            Two-Factor Verification
          </CardTitle>
        </CardHeader>
        <CardContent>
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
                className="border-white/15 bg-[#050508] text-center font-mono text-lg tracking-[0.35em]"
              />
            </div>

            {displayError && (
              <p className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{displayError}</span>
              </p>
            )}

            <Button
              type="submit"
              variant="lime"
              className="w-full"
              state={submitting ? 'loading' : displayError ? 'error' : 'idle'}
              loadingLabel="Verifying..."
              disabled={submitting}
            >
              Verify & Sign In
            </Button>
            <button
              type="button"
              onClick={() => { setMfaStep(null); setError(null); }}
              className="cta-base cta-touch px-1 text-xs text-neutral-400 hover:text-white underline-offset-4 hover:underline"
            >
              Back to password sign-in
            </button>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-white/10 bg-[#0b0b0b]">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg text-white">
          {mode === 'signin'
            ? 'Sign In'
            : mode === 'register'
              ? 'Create Account'
              : 'Reset Password'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  className="border-white/15 bg-[#0b0b0b]"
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
                  className="border-white/15 bg-[#0b0b0b]"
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
              required
              disabled={submitting}
              className="border-white/15 bg-[#0b0b0b]"
            />
          </div>

          {mode !== 'reset' && (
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
              />
              {confirmPassword.length > 0 && (
                <p className={`text-[11px] ${passwordsMatch ? 'text-white' : 'text-red-300'}`}>
                  {passwordsMatch ? 'Passwords match.' : 'Passwords do not match.'}
                </p>
              )}
            </div>
          )}

          {displayError && (
            <p className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </p>
          )}

          {notice && (
            <p className="flex items-start gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </p>
          )}

          <Button
            type="submit"
            variant="lime"
            className="w-full"
            state={submitting ? 'loading' : displayError ? 'error' : notice ? 'success' : 'idle'}
            loadingLabel="Please wait..."
            disabled={submitting}
          >
            {mode === 'signin'
              ? 'Sign In'
              : mode === 'register'
                ? 'Create Account'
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
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
