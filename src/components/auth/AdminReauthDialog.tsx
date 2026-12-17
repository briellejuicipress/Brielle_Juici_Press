'use client';

import * as React from 'react';
import { ShieldCheck, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordField } from './PasswordField';

export interface AdminReauthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionLabel?: string;
  onVerified: () => void | Promise<void>;
}

/**
 * Step-up verification dialog triggered when a privileged admin mutation requires
 * fresh owner password or TOTP verification within the 10-minute reauth window.
 */
export function AdminReauthDialog({
  open,
  onOpenChange,
  actionLabel = 'continue with this sensitive operation',
  onVerified,
}: AdminReauthDialogProps) {
  const [method, setMethod] = React.useState<'totp' | 'password'>('totp');
  const [code, setCode] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setCode('');
      setPassword('');
      setError(null);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload =
        method === 'totp'
          ? { method: 'totp' as const, code: code.trim() }
          : { method: 'password' as const, password };

      const res = await fetch('/api/auth/admin/reauth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? 'Verification failed. Please try again.');
        return;
      }

      handleOpenChange(false);
      await onVerified();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="border-white/10 bg-[#0b0b0b] text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-white">
            <ShieldCheck className="h-5 w-5 text-white" />
            Confirm Administrator Identity
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-400">
            Verify your identity to {actionLabel}. Verification remains active for 10 minutes.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2 border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={() => { setMethod('totp'); setError(null); }}
            className={`cta-base cta-touch flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              method === 'totp' ? 'bg-white text-black' : 'bg-white/5 text-neutral-400 hover:text-white'
            }`}
          >
            Authenticator Code
          </button>
          <button
            type="button"
            onClick={() => { setMethod('password'); setError(null); }}
            className={`cta-base cta-touch flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              method === 'password' ? 'bg-white text-black' : 'bg-white/5 text-neutral-400 hover:text-white'
            }`}
          >
            Owner Password
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {method === 'totp' ? (
            <div className="space-y-2">
              <Label htmlFor="reauthTotp" className="text-xs text-neutral-300">
                6-Digit Authenticator Code
              </Label>
              <Input
                id="reauthTotp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
                disabled={submitting}
                className="border-white/15 bg-[#050508] text-center font-mono text-base sm:text-lg tracking-[0.35em] text-white"
              />
            </div>
          ) : (
            <PasswordField
              id="reauthPassword"
              label="Owner Password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              required
              disabled={submitting}
            />
          )}

          {error && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="lime" disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Verify &amp; Continue
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
