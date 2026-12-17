'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CancelOrderButtonProps {
  orderId: string;
  onCancelled?: () => void;
  className?: string;
  label?: string;
  size?: 'default' | 'sm' | 'lg';
}

export function CancelOrderButton({
  orderId,
  onCancelled,
  className,
  label = 'Cancel Order',
  size = 'sm',
}: CancelOrderButtonProps) {
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [notice, setNotice] = React.useState<{ type: 'success' | 'error'; message: string } | null>(null);

  React.useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const confirmCancel = async () => {
    setPending(true);
    try {
      const response = await fetch('/api/orders/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to cancel this order');

      setOpen(false);
      setNotice({ type: 'success', message: `Order #${orderId} cancelled.` });
      onCancelled?.();
    } catch (error) {
      setNotice({
        type: 'error',
        message: error instanceof Error ? error.message : 'Unable to cancel this order',
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size={size}
        state={notice?.type === 'error' ? 'error' : notice?.type === 'success' ? 'success' : 'idle'}
        className={cn('w-full sm:w-auto', className)}
        onClick={() => setOpen(true)}
      >
        <XCircle className="h-4 w-4" />
        {label}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Cancel this order?</DialogTitle>
            <DialogDescription>
              Order #{orderId} will be marked as cancelled. This cannot be undone. Contact us if you
              have already paid and need a refund.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              Keep Order
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="w-full sm:w-auto"
              loading={pending}
              loadingLabel="Cancelling..."
              onClick={() => void confirmCancel()}
            >
              Yes, Cancel Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 z-[80] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-2 rounded-xl border border-white/15 bg-[#121212] px-4 py-3 text-sm text-white shadow-2xl md:bottom-8"
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-white" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-white" />
          )}
          <span>{notice.message}</span>
        </div>
      )}
    </>
  );
}
