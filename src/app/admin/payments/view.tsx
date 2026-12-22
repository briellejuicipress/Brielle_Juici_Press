'use client';

import * as React from 'react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { isReauthRequiredResponse, useAdminReauth } from '@/hooks/use-admin-reauth';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CreditCard, ArrowUpRight, Filter, RefreshCw, Check, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AdminErrorBanner,
  AdminTableSkeletonRows,
} from '@/components/analytics/AdminChartPrimitives';

type PaymentRow = {
  id: string;
  reference: string;
  externalTransactionId: string | null;
  financialTransactionId: string | null;
  orderNumber: string;
  orderId: string;
  provider: string;
  method: string | null;
  maskedPhoneNumber: string | null;
  amountPesewas: number;
  currency: string;
  status: string;
  providerStatus: string | null;
  failureReason: string | null;
  mode: 'sandbox' | 'production' | 'test' | 'live' | null;
  createdAt: string;
  initiatedAt: string | null;
  completedAt: string | null;
  lastVerifiedAt: string | null;
  paidAt: string | null;
  displayText: string | null;
};

type FlagRow = {
  id: number;
  reference: string | null;
  flagType: string;
  severity: 'low' | 'medium' | 'high';
  detail: string | null;
  status: string;
  resolution: string | null;
  createdAt: string;
};

type Channels = {
  mode: 'sandbox' | 'production' | 'test' | 'live';
  targetEnvironment?: string;
  currency?: string;
  configured: boolean;
  mobileMoney: boolean;
  cashOnDelivery: boolean;
  note: string;
};

type ReconciliationSummary = {
  checked: number;
  settled: number;
  failedOrExpired: number;
  stillPending: number;
  flagged: number;
  errors: Array<{ reference: string; error: string }>;
};

export default function AdminPaymentsPage() {
  const [payments, setPayments] = React.useState<PaymentRow[]>([]);
  const [flags, setFlags] = React.useState<FlagRow[]>([]);
  const [channels, setChannels] = React.useState<Channels | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [reconciling, setReconciling] = React.useState(false);
  const [verifyingRef, setVerifyingRef] = React.useState<string | null>(null);
  const [summary, setSummary] = React.useState<ReconciliationSummary | null>(null);
  const [error, setError] = React.useState('');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [selectedPayment, setSelectedPayment] = React.useState<PaymentRow | null>(null);
  const [reviewFlagTarget, setReviewFlagTarget] = React.useState<{
    flag: FlagRow;
    targetStatus: 'resolved' | 'false_positive' | 'investigating';
  } | null>(null);
  const [reviewReason, setReviewReason] = React.useState('');
  const { promptReauth, dialogProps: reauthDialogProps } = useAdminReauth();
  const [resolvingFlagId, setResolvingFlagId] = React.useState<number | null>(null);

  const loadPaymentsData = React.useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const [adminRes, channelsRes] = await Promise.all([
        fetch('/api/payments/admin', { signal }),
        fetch('/api/payments/channels', { signal }),
      ]);
      const adminData = (await adminRes.json()) as {
        success?: boolean;
        payments?: PaymentRow[];
        flags?: FlagRow[];
        error?: string;
      };
      const channelsData = (await channelsRes.json()) as Channels;
      if (signal?.aborted) return;
      if (!adminRes.ok || !adminData.success) throw new Error(adminData.error || 'Unable to load payments');
      setPayments(adminData.payments ?? []);
      setFlags(adminData.flags ?? []);
      setChannels(channelsData);
    } catch (err) {
      if (!signal?.aborted) setError(err instanceof Error ? err.message : 'Unable to load payments');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadPaymentsData(controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadPaymentsData]);

  const runReconciliation = async () => {
    setReconciling(true);
    setError('');
    try {
      const res = await fetch('/api/payments/reconcile', { method: 'POST' });
      const data = (await res.json()) as {
        success?: boolean;
        summary?: ReconciliationSummary;
        error?: string;
        code?: string;
      };
      if (isReauthRequiredResponse(res.status, data)) {
        promptReauth('run payment reconciliation', runReconciliation);
        return;
      }
      if (!res.ok || !data.success) throw new Error(data.error || 'Reconciliation failed');
      setSummary(data.summary ?? null);
      const adminRes = await fetch('/api/payments/admin');
      const adminData = (await adminRes.json()) as { payments?: PaymentRow[]; flags?: FlagRow[] };
      if (adminData.payments) setPayments(adminData.payments);
      setFlags(adminData.flags ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reconciliation failed');
    } finally {
      setReconciling(false);
    }
  };

  const verifySinglePayment = async (reference: string) => {
    setVerifyingRef(reference);
    setError('');
    try {
      const res = await fetch(`/api/payments/verify?reference=${encodeURIComponent(reference)}`);
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Unable to verify transaction with MTN MoMo');
      await loadPaymentsData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify transaction');
    } finally {
      setVerifyingRef(null);
    }
  };

  const resolveFlag = async (
    flagId: number,
    status: 'resolved' | 'false_positive' | 'investigating',
    resolutionText: string
  ) => {
    setResolvingFlagId(flagId);
    setError('');
    try {
      const res = await fetch('/api/payments/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flagId, status, resolution: resolutionText }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        flag?: FlagRow;
        error?: string;
        code?: string;
      };
      if (isReauthRequiredResponse(res.status, data)) {
        promptReauth('submit reconciliation flag review', () =>
          resolveFlag(flagId, status, resolutionText)
        );
        return;
      }
      if (!res.ok || !data.success || !data.flag) {
        throw new Error(data.error || 'Unable to update reconciliation flag');
      }
      setFlags((current) => current.map((f) => (f.id === flagId ? data.flag! : f)));
      setReviewFlagTarget(null);
      setReviewReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update reconciliation flag');
    } finally {
      setResolvingFlagId(null);
    }
  };

  const filteredPayments = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchesQuery =
        !q ||
        `${p.id} ${p.reference} ${p.externalTransactionId ?? ''} ${p.financialTransactionId ?? ''} ${p.orderNumber} ${p.maskedPhoneNumber ?? ''} ${p.provider} ${p.status}`
          .toLowerCase()
          .includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [payments, searchQuery, statusFilter]);

  const collected = payments
    .filter((payment) => payment.status === 'successful' || payment.status === 'paid')
    .reduce((total, payment) => total + payment.amountPesewas, 0) / 100;
  const pendingCount = payments.filter((payment) =>
    ['initiating', 'pending', 'processing', 'unknown', 'requires_reconciliation'].includes(payment.status)
  ).length;
  const isProduction = channels?.mode === 'production' || channels?.mode === 'live';

  return (
    <AdminPageShell placeholder="Search order #, MTN ref, financial ID, phone..." onSearch={setSearchQuery}>
      <main data-lenis-prevent="true" className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 sm:space-y-6 scrollbar-hide">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
              <CreditCard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">MTN MoMo &amp; Payments</h1>
              <p className="text-xs text-neutral-400">Direct MTN Mobile Money Collections, verification state and reconciliation flags.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <a
              href="/api/payments/admin?format=csv"
              className="cta-base cta-touch inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </a>

            <Button
              type="button"
              variant="lime"
              size="sm"
              state={reconciling ? 'loading' : summary ? 'success' : error ? 'error' : 'idle'}
              loadingLabel="Reconciling..."
              showStateIcon={reconciling || Boolean(summary) || Boolean(error)}
              disabled={reconciling}
              onClick={() => void runReconciliation()}
              className="px-4"
            >
              {!reconciling && !summary && !error && <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>Run Reconciliation</span>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
            <span className="text-xs font-medium text-neutral-400">Verified Collected</span>
            <p className="text-2xl font-black text-white">GH₵ {collected.toFixed(2)}</p>
            <p className="text-[10px] font-semibold text-white flex items-center gap-0.5">
              <ArrowUpRight className="w-3 h-3" />
              <span>From verified local ledger</span>
            </p>
          </div>
          <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
            <span className="text-xs font-medium text-neutral-400">Pending Authorizations</span>
            <p className="text-2xl font-black text-white">{pendingCount}</p>
            <p className="text-[10px] text-neutral-400">Awaiting customer MoMo PIN approval</p>
          </div>
          <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
            <span className="text-xs font-medium text-neutral-400">Reconciliation Flags</span>
            <p className="text-2xl font-black text-white">{flags.filter((flag) => flag.status === 'open').length}</p>
            <p className="text-[10px] text-neutral-400">Open items requiring review</p>
          </div>
          <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
            <span className="text-xs font-medium text-neutral-400">Gateway Environment</span>
            <p className="text-2xl font-black text-white">{isProduction ? 'Production' : 'Sandbox'}</p>
            <p className="text-[10px] text-neutral-400">{channels?.note ?? 'Checking configuration...'}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-white/15 text-white flex items-center justify-center font-bold text-sm">M</div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-white text-base">Direct MTN Mobile Money Collections</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-white border border-white/20 shrink-0">
                  {isProduction ? 'Production' : 'Sandbox'}
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5 break-words">
                Direct RequestToPay Collections API in {channels?.currency ?? 'EUR'} (target={channels?.targetEnvironment ?? 'sandbox'}). Production GHS collection requires explicit merchant onboarding and MTN_MOMO_ALLOW_PRODUCTION=true.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-400 shrink-0">
            <span>MTN MoMo: {channels?.mobileMoney ? 'enabled' : 'unconfigured'}</span>
            <span>•</span>
            <span>Cash on Delivery: enabled</span>
          </div>
        </div>

        {error && <AdminErrorBanner message={error} onRetry={() => void loadPaymentsData()} />}

        {summary && (
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-neutral-300">
            Last reconciliation: {summary.checked} checked, {summary.settled} settled, {summary.failedOrExpired} failed/expired,{' '}
            {summary.stillPending} still pending, {summary.flagged} flagged
            {summary.errors.length > 0 ? `, ${summary.errors.length} errors` : ''}.
          </div>
        )}

        {flags.length > 0 && (
          <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 overflow-hidden">
            <div className="p-4 border-b border-white/8">
              <h3 className="text-sm font-bold text-white">Reconciliation Flags</h3>
            </div>
            <div className="divide-y divide-white/5">
              {flags.slice(0, 10).map((flag) => (
                <div key={flag.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      flag.severity === 'high' ? 'bg-red-500/20 text-red-200' : 'bg-amber-500/20 text-amber-200'
                    }`}>
                      {flag.severity}
                    </span>
                    <span className="font-mono text-white">{flag.reference ?? 'unknown'}</span>
                    <span className="text-neutral-400">{flag.flagType}</span>
                    {flag.status !== 'open' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/10 text-neutral-300">
                        {flag.status}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-neutral-400 break-words">
                      {flag.detail}
                      {flag.resolution ? ` — Audit note: ${flag.resolution}` : ''}
                    </span>
                    {(flag.status === 'open' || flag.status === 'investigating') && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={resolvingFlagId === flag.id}
                          onClick={() => {
                            setReviewReason(flag.resolution ?? '');
                            setReviewFlagTarget({ flag, targetStatus: 'resolved' });
                          }}
                          className="cta-base cta-touch inline-flex items-center gap-1 rounded bg-white px-2.5 py-1.5 text-[11px] font-bold text-black hover:bg-neutral-200 disabled:opacity-50"
                        >
                          <Check className="w-3 h-3" />
                          Resolve
                        </button>
                        <button
                          type="button"
                          disabled={resolvingFlagId === flag.id}
                          onClick={() => {
                            setReviewReason(flag.resolution ?? '');
                            setReviewFlagTarget({ flag, targetStatus: 'false_positive' });
                          }}
                          className="cta-base cta-touch rounded bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-neutral-300 hover:bg-white/20 disabled:opacity-50"
                        >
                          False Positive
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 overflow-hidden">
          <div className="p-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Recent Transactions</h3>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`cta-base cta-touch flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                    statusFilter === 'all' ? 'bg-white/5 text-neutral-300 hover:text-white' : 'bg-white text-black font-semibold'
                  }`}
                >
                  <Filter className="w-3 h-3" />
                  <span>{statusFilter === 'all' ? 'Filter' : statusFilter}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {['all', 'created', 'initiating', 'pending', 'successful', 'failed', 'cancelled', 'expired', 'unknown', 'requires_reconciliation', 'reversed', 'refunded'].map((st) => (
                  <DropdownMenuItem key={st} onClick={() => setStatusFilter(st)}>
                    {st === 'all' ? 'All Statuses' : st}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.02] border-b border-white/8 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                <tr>
                  <th className="py-3 px-4">MTN Reference</th>
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Provider</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Env</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {loading ? (
                  <AdminTableSkeletonRows rows={6} cols={8} />
                ) : filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-neutral-400">
                      {payments.length === 0 ? 'No MTN Mobile Money or Cash on Delivery payment records yet.' : 'No matching transactions.'}
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((payment) => (
                    <tr key={payment.reference} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 font-mono text-[10px] text-white whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedPayment(payment)}
                          className="text-left hover:underline"
                        >
                          {payment.reference}
                        </button>
                        {payment.financialTransactionId && (
                          <div className="text-[10px] text-lime-300">TX #{payment.financialTransactionId}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-neutral-300 whitespace-nowrap">{payment.orderNumber}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-neutral-400 whitespace-nowrap">
                        {payment.maskedPhoneNumber ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-neutral-300 whitespace-nowrap">
                        {payment.provider === 'mtn_momo' ? 'MTN Mobile Money' : payment.provider}
                      </td>
                      <td className="py-3 px-4 font-bold text-white whitespace-nowrap">
                        {payment.currency === 'EUR' ? 'EUR' : 'GH₵'} {(payment.amountPesewas / 100).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-white">
                            {payment.status}
                          </span>
                          {payment.provider === 'mtn_momo' &&
                            ['initiating', 'pending', 'processing', 'unknown', 'requires_reconciliation'].includes(payment.status) && (
                              <button
                                type="button"
                                disabled={verifyingRef === payment.reference}
                                onClick={() => void verifySinglePayment(payment.reference)}
                                className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-white/20 disabled:opacity-50"
                              >
                                {verifyingRef === payment.reference ? 'Checking...' : 'Verify'}
                              </button>
                            )}
                        </div>
                        {payment.failureReason && (
                          <p className="text-[10px] text-red-300 mt-1 max-w-[200px] truncate" title={payment.failureReason}>
                            {payment.failureReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-neutral-400 whitespace-nowrap">{payment.mode ?? 'unknown'}</td>
                      <td className="py-3 px-4 text-neutral-400 whitespace-nowrap">
                        {new Date(payment.lastVerifiedAt ?? payment.completedAt ?? payment.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
      <Dialog open={Boolean(selectedPayment)} onOpenChange={(open) => !open && setSelectedPayment(null)}>
        <DialogContent className="border-white/10 bg-[#0b0b0b] text-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Payment Verification Details</DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Authoritative server record for order {selectedPayment?.orderNumber}. Status settles solely via MTN Collections verification.
            </DialogDescription>
          </DialogHeader>
          {selectedPayment && (
            <div className="space-y-2 text-xs font-mono">
              <div className="grid grid-cols-3 gap-2 border-b border-white/10 py-1.5">
                <span className="text-neutral-400">Internal ID</span>
                <span className="col-span-2 break-all text-white">{selectedPayment.id}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 border-b border-white/10 py-1.5">
                <span className="text-neutral-400">MTN Reference</span>
                <span className="col-span-2 break-all text-white">{selectedPayment.reference}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 border-b border-white/10 py-1.5">
                <span className="text-neutral-400">External TX ID</span>
                <span className="col-span-2 break-all text-white">{selectedPayment.externalTransactionId ?? '—'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 border-b border-white/10 py-1.5">
                <span className="text-neutral-400">MTN Financial ID</span>
                <span className="col-span-2 break-all text-lime-300">{selectedPayment.financialTransactionId ?? '—'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 border-b border-white/10 py-1.5">
                <span className="text-neutral-400">Customer Phone</span>
                <span className="col-span-2 text-white">{selectedPayment.maskedPhoneNumber ?? '—'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 border-b border-white/10 py-1.5">
                <span className="text-neutral-400">Amount</span>
                <span className="col-span-2 text-white">
                  {selectedPayment.currency} {(selectedPayment.amountPesewas / 100).toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 border-b border-white/10 py-1.5">
                <span className="text-neutral-400">Status</span>
                <span className="col-span-2 text-white">
                  {selectedPayment.status} ({selectedPayment.providerStatus ?? 'unknown'})
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 border-b border-white/10 py-1.5">
                <span className="text-neutral-400">Initiated</span>
                <span className="col-span-2 text-white">
                  {selectedPayment.initiatedAt ? new Date(selectedPayment.initiatedAt).toLocaleString() : '—'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 border-b border-white/10 py-1.5">
                <span className="text-neutral-400">Last Verified</span>
                <span className="col-span-2 text-white">
                  {selectedPayment.lastVerifiedAt ? new Date(selectedPayment.lastVerifiedAt).toLocaleString() : '—'}
                </span>
              </div>
              {selectedPayment.failureReason && (
                <div className="grid grid-cols-3 gap-2 py-1.5">
                  <span className="text-neutral-400">Failure Reason</span>
                  <span className="col-span-2 text-red-300">{selectedPayment.failureReason}</span>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            {selectedPayment?.provider === 'mtn_momo' &&
              ['initiating', 'pending', 'processing', 'unknown', 'requires_reconciliation'].includes(selectedPayment.status) && (
                <Button
                  type="button"
                  variant="lime"
                  size="sm"
                  disabled={verifyingRef === selectedPayment.reference}
                  onClick={() => void verifySinglePayment(selectedPayment.reference)}
                >
                  Verify Now with MTN
                </Button>
              )}
            <Button type="button" variant="secondary" size="sm" onClick={() => setSelectedPayment(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(reviewFlagTarget)} onOpenChange={(open) => !open && setReviewFlagTarget(null)}>
        <DialogContent className="border-white/10 bg-[#0b0b0b] text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Reconciliation Audit Review</DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Provide a permanent audit reason for marking flag {reviewFlagTarget?.flag.reference ?? ''} as{' '}
              {reviewFlagTarget?.targetStatus.replace('_', ' ')}. Administrative review never marks an unpaid order as successful without MTN verification.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label htmlFor="reconcile-audit-reason" className="text-xs font-medium text-neutral-300">
              Audit Reason *
            </label>
            <textarea
              id="reconcile-audit-reason"
              rows={3}
              value={reviewReason}
              onChange={(e) => setReviewReason(e.target.value)}
              placeholder="Explain evidence verified (e.g. Verified MTN MoMo portal timeout, customer retried successfully on A2...)"
              className="w-full rounded-xl border border-white/15 bg-black/50 p-3 text-xs text-white focus:border-white/30 focus:outline-none"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" size="sm" onClick={() => setReviewFlagTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="lime"
              size="sm"
              disabled={reviewReason.trim().length < 5 || resolvingFlagId === reviewFlagTarget?.flag.id}
              onClick={() =>
                reviewFlagTarget &&
                void resolveFlag(reviewFlagTarget.flag.id, reviewFlagTarget.targetStatus, reviewReason)
              }
            >
              Submit Audit Decision
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AdminReauthDialog {...reauthDialogProps} />
    </AdminPageShell>
  );
}
