'use client';

import * as React from 'react';
import type { AdminReauthDialogProps } from '@/components/auth/AdminReauthDialog';

export function isReauthRequiredResponse(
  status: number,
  body: { code?: string | null } | null | undefined
): boolean {
  return status === 403 && body?.code === 'REAUTH_REQUIRED';
}

export function useAdminReauth() {
  const [open, setOpen] = React.useState(false);
  const [actionLabel, setActionLabel] = React.useState('complete this sensitive change');
  const pendingRef = React.useRef<(() => Promise<unknown>) | null>(null);

  const promptReauth = React.useCallback((label: string, retry: () => Promise<unknown>) => {
    pendingRef.current = retry;
    setActionLabel(label);
    setOpen(true);
  }, []);

  const dialogProps: AdminReauthDialogProps = {
    open,
    onOpenChange: setOpen,
    actionLabel,
    onVerified: async () => {
      const action = pendingRef.current;
      pendingRef.current = null;
      if (action) await action();
    },
  };

  return { promptReauth, dialogProps };
}
