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
import { CreditCard, ArrowUpRight, Filter, RefreshCw, AlertCircle, Loader2, Check } from 'lucide-react';

type PaymentRow = {
  reference: string;
  orderNumber: string;
  orderId: string;
  method: string | null;
  amountPesewas: number;
  currency: string;
  status: string;
  providerStatus: string | null;
  mode: 'test' | 'live' | null;
  createdAt: string;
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
  createdAt: string;
};

type Channels = { mode: 'test' | 'live'; card: boolean; mobileMoney: boolean; note: string };

type ReconciliationSummary = {
  examined: number;
  flagsCreated: number;
  providerErrors: number;
};

export default function AdminPaymentsPage() {
  const [payments, setPayments] = React.useState<PaymentRow[]>([]);
  const [flags, setFlags] = React.useState<FlagRow[]>([]);
  const [channels, setChannels] = React.useState<Channels | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [reconciling, setReconciling] = React.useState(false);
  const [summary, setSummary] = React.useState<ReconciliationSummary | null>(null);
  const [error, setError] = React.useState('');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const { promptReauth, dialogProps: reauthDialogProps } = useAdminReauth();
  const [resolvingFlagId, setResolvingFlagId] = React.useState<number | null>(null);

  React.useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      try {
        const [adminRes, channelsRes] = await Promise.all([
          fetch('/api/payments/admin', { signal: controller.signal }),
          fetch('/api/payments/channels', { signal: controller.signal }),
        ]);
        const adminData = (await adminRes.json()) as {
          success?: boolean;
          payments?: PaymentRow[];
          flags?: FlagRow[];
          error?: string;
        };
        const channelsData = (await channelsRes.json()) as Channels;
        if (controller.signal.aborted) return;
        if (!adminRes.ok || !adminData.success) throw new Error(adminData.error || 'Unable to load payments');
        setPayments(adminData.payments ?? []);
        setFlags(adminData.flags ?? []);
        setChannels(channelsData);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Unable to load payments');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void load();
    return () => controller.abort();
  }, []);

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
      const adminData = (await adminRes.json()) as { flags?: FlagRow[] };
      setFlags(adminData.flags ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reconciliation failed');
    } finally {
      setReconciling(false);
    }
  };

  const resolveFlag = async (flagId: number, status: 'resolved' | 'dismissed') => {
    setResolvingFlagId(flagId);
    setError('');
    try {
      const res = await fetch('/api/payments/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: flagId, status }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        flag?: FlagRow;
        error?: string;
        code?: string;
      };
      if (isReauthRequiredResponse(res.status, data)) {
        promptReauth(`${status === 'resolved' ? 'resolve' : 'dismiss'} a reconciliation flag`, () =>
          resolveFlag(flagId, status)
        );
        return;
      }
      if (!res.ok || !data.success || !data.flag) {
        throw new Error(data.error || 'Unable to update reconciliation flag');
      }
      setFlags((current) => current.map((f) => (f.id === flagId ? data.flag! : f)));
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
        `${p.reference} ${p.orderNumber} ${p.method ?? ''} ${p.status}`.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [payments, searchQuery, statusFilter]);

  const collected = payments
    .filter((payment) => payment.status === 'successful' || payment.status === 'paid')
    .reduce((total, payment) => total + payment.amountPesewas, 0) / 100;
  const pendingCount = payments.filter((payment) => ['pending', 'processing'].includes(payment.status)).length;
  const isLive = channels?.mode === 'live';

  return (
    <AdminPageShell placeholder="Search transactions, references, customers..." onSearch={setSearchQuery}>
      <main className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Payments &amp; Gateways</h1>
              <p className="text-xs text-neutral-400">Paystack transactions, verification state and reconciliation flags.</p>
            </div>
          </div>

          <button
            onClick={() => void runReconciliation()}
            disabled={reconciling}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-neutral-200 text-black text-xs font-bold transition-all disabled:opacity-50"
          >
            {reconciling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>Run Reconciliation</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            <p className="text-[10px] text-neutral-400">Awaiting webhook or verification</p>
          </div>
          <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
            <span className="text-xs font-medium text-neutral-400">Reconciliation Flags</span>
            <p className="text-2xl font-black text-white">{flags.filter((flag) => flag.status === 'open').length}</p>
            <p className="text-[10px] text-neutral-400">Open items requiring review</p>
          </div>
          <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
            <span className="text-xs font-medium text-neutral-400">Gateway Mode</span>
            <p className="text-2xl font-black text-white">{isLive ? 'Live' : 'Test'}</p>
            <p className="text-[10px] text-neutral-400">{channels?.note ?? 'Checking configuration...'}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 text-white flex items-center justify-center font-bold text-lg">P</div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-white text-base">Paystack Ghana Integration</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-white border border-white/20">
                  {isLive ? 'Live' : 'Test mode'}
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5">
                Card, MTN MoMo, Telecel Cash and AT Money in GH₵. Live mode requires explicit authorization.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-neutral-400">
            <span>Cards: {channels?.card ? 'enabled' : 'unconfigured'}</span>
            <span>•</span>
            <span>MoMo: {channels?.mobileMoney ? 'enabled' : 'unconfigured'}</span>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-200 text-xs">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {summary && (
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-neutral-300">
            Last reconciliation: {summary.examined} payments examined, {summary.flagsCreated} new flags,{' '}
            {summary.providerErrors} provider errors.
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
                    <span className="text-neutral-500">{flag.detail}</span>
                    {flag.status === 'open' && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={resolvingFlagId === flag.id}
                          onClick={() => void resolveFlag(flag.id, 'resolved')}
                          className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 text-[10px] font-bold text-black hover:bg-neutral-200 disabled:opacity-50"
                        >
                          <Check className="w-3 h-3" />
                          Resolve
                        </button>
                        <button
                          type="button"
                          disabled={resolvingFlagId === flag.id}
                          onClick={() => void resolveFlag(flag.id, 'dismissed')}
                          className="rounded bg-white/10 px-2 py-1 text-[10px] font-semibold text-neutral-300 hover:bg-white/20 disabled:opacity-50"
                        >
                          Dismiss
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
          <div className="p-4 border-b border-white/8 flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Recent Transactions</h3>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                    statusFilter === 'all' ? 'bg-white/5 text-neutral-300 hover:text-white' : 'bg-white text-black font-semibold'
                  }`}
                >
                  <Filter className="w-3 h-3" />
                  <span>{statusFilter === 'all' ? 'Filter' : statusFilter}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {['all', 'successful', 'pending', 'processing', 'failed', 'abandoned', 'reversed', 'refunded'].map((st) => (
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
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-neutral-400">
                      <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Loading payments...
                    </td>
                  </tr>
                ) : filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-neutral-400">
                      {payments.length === 0 ? 'No Paystack transactions yet.' : 'No matching transactions.'}
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((payment) => (
                    <tr key={payment.reference} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 font-mono text-[10px] text-white">{payment.reference}</td>
                      <td className="py-3 px-4 text-neutral-300">{payment.orderNumber}</td>
                      <td className="py-3 px-4 text-neutral-300">{payment.method ?? 'unknown'}</td>
                      <td className="py-3 px-4 font-bold text-white">
                        GH₵ {(payment.amountPesewas / 100).toFixed(2)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-white">
                          {payment.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-neutral-400">{payment.mode ?? 'unknown'}</td>
                      <td className="py-3 px-4 text-neutral-400">
                        {new Date(payment.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
      <AdminReauthDialog {...reauthDialogProps} />
    </AdminPageShell>
  );
}
