'use client';

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { BrielleLogo } from '@/components/brand/BrielleLogo';
import { CustomerAuthForm } from '@/components/auth/CustomerAuthForm';

export interface EmailAuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultRedirect?: string;
  initialMode?: 'signin' | 'register' | 'reset';
  initialError?: string | null;
  onAuthenticated?: () => void;
}

/**
 * Clean, responsive email authentication modal opened on demand when a customer
 * selects "Continue with Email". Keeps the initial landing page completely uncluttered.
 */
export function EmailAuthDialog({
  open,
  onOpenChange,
  defaultRedirect = '/account',
  initialMode = 'signin',
  initialError = null,
  onAuthenticated,
}: EmailAuthDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-[#84cc16]/25 bg-[#07110a] text-white shadow-[0_30px_90px_-15px_rgba(0,0,0,0.95)]">
        <DialogHeader className="items-center space-y-2 text-center sm:items-center sm:text-center">
          <BrielleLogo size="sm" href="" leafTone="lime" />
          <DialogTitle className="text-xl font-bold tracking-tight text-white">
            Continue with Email
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-300">
            Sign in, create your BRIELLE account, verify your email, or reset your password.
          </DialogDescription>
        </DialogHeader>

        <CustomerAuthForm
          embedded
          defaultRedirect={defaultRedirect}
          initialMode={initialMode}
          initialError={initialError}
          onAuthenticated={() => {
            onOpenChange(false);
            onAuthenticated?.();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
