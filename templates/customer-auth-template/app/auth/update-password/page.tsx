'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Leaf, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/auth/PasswordField';
import { useAuth } from '@/lib/auth/auth-context';
import { evaluatePasswordStrength } from '@/lib/auth/password-policy';

export default function UpdatePasswordPage() {
  const router = useRouter();
  const { user, isAuthenticated, isConfigured, isLoading, updatePassword } = useAuth();
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const strength = React.useMemo(
    () => evaluatePasswordStrength(newPassword, { email: user?.email, fullName: user?.name }),
    [newPassword, user?.email, user?.name]
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!strength.isCompliant) {
      setError(strength.failedRules[0] ?? 'Choose a stronger password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await updatePassword(newPassword);
      if (!result.success) {
        setError(result.error ?? 'Unable to update password.');
        return;
      }
      setDone(true);
      window.setTimeout(() => router.replace('/account'), 1200);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#050508] text-white px-4 py-12 pb-[max(3rem,env(safe-area-inset-bottom))] flex flex-col items-center justify-center">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold tracking-widest text-white"
          >
            <Leaf className="h-3.5 w-3.5" />
            <span>BRIELLE JUICI PRESS</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">Set New Password</h1>
          <p className="text-xs text-neutral-400">
            Create a strong unique password for your account. Other open sessions will be signed out.
          </p>
        </div>

        <Card className="border-white/10 bg-[#0b0b0b]">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-white">Password Recovery</CardTitle>
          </CardHeader>
          <CardContent>
            {isConfigured && isLoading ? (
              <div className="flex items-center gap-2 text-xs text-neutral-400 py-4">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Verifying recovery session...</span>
              </div>
            ) : !isAuthenticated ? (
              <div className="space-y-4 text-xs text-neutral-300">
                <p>
                  Your recovery link has expired or you are not currently signed in. Request a fresh password reset link below.
                </p>
                <Button asChild variant="lime" className="w-full">
                  <Link href="/login">Return to Sign In</Link>
                </Button>
              </div>
            ) : done ? (
              <p className="flex items-center gap-2 text-sm text-white py-2">
                <CheckCircle2 className="h-4 w-4" />
                <span>Password updated. Redirecting to your account...</span>
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <PasswordField
                  id="recoveryNewPassword"
                  label="New Password"
                  value={newPassword}
                  onChange={setNewPassword}
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                  allowGenerate
                  onGenerate={(generated) => setConfirmPassword(generated)}
                  showStrength
                  showRequirements
                  strengthContext={{ email: user?.email, fullName: user?.name }}
                />

                <PasswordField
                  id="recoveryConfirmPassword"
                  label="Confirm New Password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                />

                {confirmPassword.length > 0 && newPassword !== confirmPassword && (
                  <p className="text-[11px] text-red-300">Passwords do not match.</p>
                )}

                {error && (
                  <p className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </p>
                )}

                <Button type="submit" variant="lime" className="w-full" disabled={submitting}>
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {submitting ? 'Updating password...' : 'Update Password'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
