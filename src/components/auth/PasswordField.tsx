'use client';

import * as React from 'react';
import { Check, Copy, Eye, EyeOff, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  evaluatePasswordStrength,
  generateStrongPassword,
  type PasswordContext,
} from '@/lib/auth/password-policy';
import { cn } from '@/lib/utils';

export interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  disabled?: boolean;
  minLength?: number;
  allowGenerate?: boolean;
  onGenerate?: (generated: string) => void;
  showStrength?: boolean;
  showRequirements?: boolean;
  strengthContext?: PasswordContext;
  helperText?: string;
  inputClassName?: string;
}

const SCORE_BAR_CLASS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-red-400/80',
  1: 'bg-orange-400/80',
  2: 'bg-amber-300/90',
  3: 'bg-neutral-200',
  4: 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.45)]',
};

const SCORE_TEXT_CLASS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'text-red-300',
  1: 'text-orange-300',
  2: 'text-amber-200',
  3: 'text-neutral-200',
  4: 'text-white',
};

/**
 * Reusable password input featuring accessible show/hide visibility toggle,
 * cryptographically random strong password generation, and live strength checks.
 */
export function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  required,
  disabled,
  minLength,
  allowGenerate = false,
  onGenerate,
  showStrength = false,
  showRequirements = false,
  strengthContext,
  helperText,
  inputClassName,
}: PasswordFieldProps) {
  const [visible, setVisible] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const evaluation = React.useMemo(
    () => evaluatePasswordStrength(value, strengthContext),
    [value, strengthContext]
  );

  const handleGenerate = () => {
    const generated = generateStrongPassword(20);
    onChange(generated);
    onGenerate?.(generated);
    setVisible(true);
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id} className="text-xs font-medium text-neutral-300">
          {label}
        </Label>
        {allowGenerate && (
          <div className="flex items-center gap-2">
            {value.length > 0 && (
              <button
                type="button"
                onClick={() => void handleCopy()}
                disabled={disabled}
                className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-medium text-neutral-300 transition hover:border-white/25 hover:text-white disabled:opacity-50"
              >
                {copied ? <Check className="h-3 w-3 text-white" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleGenerate}
              disabled={disabled}
              className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white transition hover:bg-white hover:text-black disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Generate strong password</span>
            </button>
          </div>
        )}
      </div>

      <div className="relative">
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          minLength={minLength}
          className={cn(
            'pr-11 border-white/15 bg-[#0b0b0b] text-white placeholder:text-neutral-500 focus-visible:border-white/40',
            inputClassName
          )}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          disabled={disabled}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-neutral-400 transition hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-white/30 disabled:opacity-40"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>

      {helperText && <p className="text-[11px] text-neutral-500">{helperText}</p>}

      {(showStrength || showRequirements) && value.length > 0 && (
        <div
          aria-live="polite"
          className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2.5"
        >
          {showStrength && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-neutral-400">
                  <ShieldCheck className="h-3.5 w-3.5 text-neutral-300" />
                  Password strength check
                </span>
                <span className={cn('font-semibold', SCORE_TEXT_CLASS[evaluation.score])}>
                  {evaluation.label}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5" role="presentation">
                {[1, 2, 3, 4].map((step) => {
                  const filled =
                    evaluation.score >= step || (evaluation.score === 0 && step === 1 && value.length > 0);
                  return (
                    <span
                      key={step}
                      className={cn(
                        'h-1.5 rounded-full transition-colors',
                        filled ? SCORE_BAR_CLASS[evaluation.score] : 'bg-white/10'
                      )}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {showRequirements && (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
              {evaluation.requirements.map((req) => (
                <li
                  key={req.id}
                  className={cn(
                    'flex items-center gap-1.5',
                    req.met ? 'text-white' : 'text-neutral-400'
                  )}
                >
                  {req.met ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-white" />
                  ) : (
                    <X className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                  )}
                  <span>{req.label}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
