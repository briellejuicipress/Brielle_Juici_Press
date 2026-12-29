'use client';

import * as React from 'react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { Archive, CreditCard } from 'lucide-react';

export default function AdminPaymentsPage() {
  return (
    <AdminPageShell placeholder="Payments retired...">
      <div className="mb-4">
        <h1 className="font-serif text-2xl font-bold text-white">Payments</h1>
        <p className="text-sm text-neutral-400">
          Online payment processing has been retired from the live system.
        </p>
      </div>
      <div className="rounded-2xl border border-white/10 bg-[#0b0d0b] p-6 text-white sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#84cc16]/25 bg-[#84cc16]/10 text-[#a3e635]">
            <CreditCard className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="text-lg font-bold">Payment Processing Removed &amp; Archived</h2>
            <p className="max-w-2xl text-sm leading-relaxed text-neutral-300">
              Online checkout and payment gateway routes (<code>/checkout</code>,{' '}
              <code>/api/payments/*</code>, and <code>src/lib/payments/*</code>) have been
              removed from the active codebase.
            </p>
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-white/10 bg-black/40 p-3 text-xs text-neutral-300">
              <Archive className="mt-0.5 h-4 w-4 shrink-0 text-[#a3e635]" aria-hidden="true" />
              <span>
                The full payment &amp; checkout implementation is preserved as a reusable
                template at <code>templates/payment-checkout-template/</code>. Existing
                Supabase database tables and historical records remain untouched.
              </span>
            </div>
          </div>
        </div>
      </div>
    </AdminPageShell>
  );
}
