'use client';

import * as React from 'react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { AdminErrorBanner, AdminTableSkeletonRows } from '@/components/analytics/AdminChartPrimitives';
import { isReauthRequiredResponse, useAdminReauth } from '@/hooks/use-admin-reauth';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import {
  Users, Filter, MoreVertical, ArrowUpRight, Download } from 'lucide-react';
import { useAnalyticsData } from '@/hooks/use-analytics-data';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';

type CustomersResponse = {
  kpis?: {
    total?: number;
    new?: number;
    returning?: number;
    active?: number;
    averageLifetimeValue?: number;
    repeatRate?: number;
  };
  items?: Array<{
    id?: string;
    name?: string;
    email?: string;
    phone?: string;
    location?: string;
    orders?: number;
    totalSpent?: number;
    averageOrderValue?: number;
    status?: string;
    lastOrderAt?: string;
  }>;
  totalCount?: number;
};

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatTierLabel(status: string | undefined): string {
  const key = String(status ?? '').toLowerCase();
  if (key === 'vip') return 'VIP';
  if (key === 'at_risk') return 'At Risk';
  if (key === 'regular') return 'Regular';
  if (key === 'new') return 'New';
  return status || '—';
}

type CustomerListItem = NonNullable<CustomersResponse['items']>[number];

type UserAccessEntry = {
  id: string;
  account_status?: string;
  roles?: string[];
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function AdminCustomersPage() {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [tierFilter, setTierFilter] = React.useState<'all' | 'vip' | 'regular' | 'at_risk' | 'new'>('all');
  const [selectedCustomer, setSelectedCustomer] = React.useState<CustomerListItem | null>(null);
  const [editRole, setEditRole] = React.useState('customer');
  const [editStatus, setEditStatus] = React.useState('active');
  const [actionBusy, setActionBusy] = React.useState(false);
  const [actionNotice, setActionNotice] = React.useState<string | null>(null);
  const [userAccessMap, setUserAccessMap] = React.useState<Record<string, UserAccessEntry>>({});
  const { promptReauth, dialogProps: reauthDialogProps } = useAdminReauth();

  const { data, error, loading, refresh } = useAnalyticsData<CustomersResponse>('/api/admin/analytics/customers?preset=7d');

  const kpis: NonNullable<CustomersResponse['kpis']> = data?.kpis ?? {};
  const customerList = data?.items ?? [];

  const filtered = customerList.filter((c) => {
    const matchesSearch =
      String(c?.name ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(c?.email ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(c?.phone ?? '').includes(searchQuery);
    const normalizedTier = String(c?.status ?? '').toLowerCase();
    const matchesTier = tierFilter === 'all' || normalizedTier === tierFilter;
    return matchesSearch && matchesTier;
  });

  const rawRepeatRate = toNumber(kpis.repeatRate);
  const repeatRate = Math.min(100, Math.max(0, rawRepeatRate));
  const vipCount = customerList.filter(
    (customer) => String(customer?.status ?? '').toLowerCase() === 'vip' || toNumber(customer?.totalSpent) > 1000
  ).length;
  const averageOrderValue = customerList.length > 0
    ? customerList.reduce((sum, customer) => sum + toNumber(customer?.averageOrderValue), 0) / customerList.length
    : 0;

  const openCustomerModal = async (customer: CustomerListItem) => {
    setSelectedCustomer(customer);
    setActionNotice(null);
    const id = String(customer.id ?? '');
    if (UUID_REGEX.test(id)) {
      const cached = userAccessMap[id];
      if (cached) {
        setEditRole(cached.roles?.[0] ?? 'customer');
        setEditStatus(cached.account_status ?? 'active');
        return;
      }
      try {
        const res = await fetch('/api/admin/users', { cache: 'no-store' });
        if (res.ok) {
          const payload = (await res.json()) as { users?: UserAccessEntry[] };
          const map: Record<string, UserAccessEntry> = {};
          for (const u of payload.users ?? []) {
            map[u.id] = u;
          }
          setUserAccessMap(map);
          if (map[id]) {
            setEditRole(map[id].roles?.[0] ?? 'customer');
            setEditStatus(map[id].account_status ?? 'active');
          }
        }
      } catch {
        // leave defaults
      }
    }
  };

  const handleSaveCustomerAccess = async () => {
    if (!selectedCustomer?.id || !UUID_REGEX.test(selectedCustomer.id)) return;
    setActionBusy(true);
    setActionNotice(null);
    try {
      const isOwnerAccount = editRole === 'admin' || editRole === 'super_admin';
      const [roleRes, statusRes] = await Promise.all([
        isOwnerAccount
          ? Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }))
          : fetch(`/api/admin/users/${encodeURIComponent(selectedCustomer.id)}/role`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ role: editRole }),
            }),
        fetch(`/api/admin/users/${encodeURIComponent(selectedCustomer.id)}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: editStatus }),
        }),
      ]);
      const roleData = (await roleRes.json().catch(() => ({}))) as { error?: string; code?: string };
      const statusData = (await statusRes.json().catch(() => ({}))) as { error?: string; code?: string };
      if (
        isReauthRequiredResponse(roleRes.status, roleData) ||
        isReauthRequiredResponse(statusRes.status, statusData)
      ) {
        promptReauth('update customer access and status', handleSaveCustomerAccess);
        return;
      }
      if (!roleRes.ok && !statusRes.ok) {
        throw new Error(roleData.error || statusData.error || 'Unable to update account');
      }
      if (!roleRes.ok) {
        setActionNotice(`Status updated. Role change note: ${roleData.error || 'requires Super Admin/Admin role permission.'}`);
      } else if (!statusRes.ok) {
        setActionNotice(`Role updated. Status change note: ${statusData.error || 'could not update status.'}`);
      } else {
        setActionNotice('Customer role and account status updated.');
      }
      refresh();
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Unable to update customer access.');
    } finally {
      setActionBusy(false);
    }
  };

  const exportCsv = () => {
    const header = ['Customer', 'Email', 'Phone', 'Total Orders', 'Total Spent', 'Tier', 'Last Order'];
    const rows = filtered.map((customer) => [
      customer.name ?? '',
      customer.email ?? '',
      customer.phone ?? '',
      String(toNumber(customer.orders)),
      toNumber(customer.totalSpent).toFixed(2),
      customer.status ?? '',
      customer.lastOrderAt ? formatDate(customer.lastOrderAt) : '',
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'customers.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const errorLine = error ? <AdminErrorBanner message={error} onRetry={refresh} /> : null;

  return (
    <AdminPageShell placeholder="Search customers by name, email, phone..." onSearch={setSearchQuery}>
        <main data-lenis-prevent="true" className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 sm:space-y-6 scrollbar-hide">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 shrink-0 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                <Users className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Customers Directory</h1>
                <p className="text-xs text-neutral-400">
                  Manage customer profiles, purchase frequency, and loyalty tiers.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={exportCsv}
              className="cta-base cta-touch self-start sm:self-auto px-4 py-2 rounded-xl bg-white text-black text-xs font-bold hover:bg-neutral-200 shadow-[0_0_15px_rgba(255,255,255,0.3)]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Customers (CSV)</span>
            </button>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Total Registered</span>
              <p className="text-2xl font-black text-white">{loading ? '—' : formatNumber(toNumber(kpis.total))}</p>
              <p className="text-[10px] text-white font-semibold flex items-center gap-0.5">
                <ArrowUpRight className="w-3 h-3" />
                <span>{loading ? '—' : formatNumber(toNumber(kpis.new))} new</span>
              </p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Repeat Buyers</span>
              <p className="text-2xl font-black text-white">{loading ? '—' : `${Math.round(repeatRate)}%`}</p>
              <p className="text-[10px] text-neutral-400">{loading ? '—' : formatNumber(toNumber(kpis.returning))} returning customers</p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Avg. Order Value</span>
              <p className="text-2xl font-black text-white">{loading ? '—' : formatCurrency(averageOrderValue)}</p>
              <p className="text-[10px] text-neutral-400">Across all orders</p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">VIP Club Members</span>
              <p className="text-2xl font-black text-white">{loading ? '—' : formatNumber(vipCount)}</p>
              <p className="text-[10px] text-neutral-400">Spent &gt; GH₵ 1,000</p>
            </div>
          </div>
          {errorLine}

          {/* Table */}
          <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 overflow-hidden">
            <div className="p-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">All Customers ({loading ? 0 : filtered.length})</h3>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={`cta-base cta-touch flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                      tierFilter === 'all' ? 'bg-white/5 text-neutral-300 hover:text-white' : 'bg-white text-black font-semibold'
                    }`}
                  >
                    <Filter className="w-3 h-3" />
                    <span>{tierFilter === 'all' ? 'Filter' : `Tier: ${formatTierLabel(tierFilter)}`}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setTierFilter('all')}>All Tiers</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTierFilter('vip')}>VIP</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTierFilter('regular')}>Regular</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTierFilter('at_risk')}>At Risk</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTierFilter('new')}>New</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.02] border-b border-white/8 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  <tr>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Total Orders</th>
                    <th className="py-3 px-4">Total Spent</th>
                    <th className="py-3 px-4">Tier</th>
                    <th className="py-3 px-4">Last Order</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {loading && <AdminTableSkeletonRows rows={6} cols={7} />}
                  {error && !loading && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-neutral-400">
                        <span role="alert">{error}</span>
                      </td>
                    </tr>
                  )}
                  {!loading && !error && filtered.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-neutral-400">No customers found</td>
                    </tr>
                  )}
                  {filtered.map((c) => {
                    const tierKey = String(c.status ?? '').toLowerCase();
                    return (
                    <tr
                      key={c.id ?? c.email ?? c.name}
                      onClick={() => void openCustomerModal(c)}
                      className="hover:bg-white/[0.02] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 shrink-0 rounded-full bg-white/20 text-white font-bold flex items-center justify-center text-xs">
                            {String(c.name ?? '—').charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-white whitespace-nowrap">{c.name ?? '—'}</p>
                            <p className="text-[10px] text-neutral-400 truncate max-w-[180px] sm:max-w-none">{c.email ?? '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-300 whitespace-nowrap">{c.phone ?? '—'}</td>
                      <td className="py-3.5 px-4 font-bold text-white whitespace-nowrap">{formatNumber(toNumber(c.orders))} orders</td>
                      <td className="py-3.5 px-4 font-bold text-white whitespace-nowrap">
                        {formatCurrency(toNumber(c.totalSpent))}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            tierKey === 'vip'
                              ? 'bg-white/20 text-white border border-white/30'
                              : tierKey === 'regular'
                              ? 'bg-white/15 text-white border border-white/20'
                              : 'bg-white/10 text-neutral-300'
                          }`}
                        >
                          {formatTierLabel(c.status)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-400 whitespace-nowrap">{c.lastOrderAt ? formatDate(c.lastOrderAt) : '—'}</td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`Manage ${c.name ?? 'customer'}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            void openCustomerModal(c);
                          }}
                          className="cta-base cta-touch-square inline-flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:text-white hover:bg-white/5"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </main>

        <Dialog open={selectedCustomer !== null} onOpenChange={(open) => !open && setSelectedCustomer(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{selectedCustomer?.name ?? 'Customer Details'}</DialogTitle>
              <DialogDescription>
                {selectedCustomer?.email || selectedCustomer?.phone || 'Customer purchase summary'}
              </DialogDescription>
            </DialogHeader>
            {selectedCustomer && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-white/5 min-w-0">
                    <p className="text-neutral-400">Total Spent</p>
                    <p className="text-base font-bold text-white break-words">{formatCurrency(toNumber(selectedCustomer.totalSpent))}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-white/5 min-w-0">
                    <p className="text-neutral-400">Orders / Avg</p>
                    <p className="text-base font-bold text-white break-words">
                      {formatNumber(toNumber(selectedCustomer.orders))} · {formatCurrency(toNumber(selectedCustomer.averageOrderValue))}
                    </p>
                  </div>
                </div>
                <p className="text-neutral-400 break-words">
                  Location: <span className="text-white">{selectedCustomer.location || 'Accra'}</span> · Tier:{' '}
                  <span className="text-white">{formatTierLabel(selectedCustomer.status)}</span>
                </p>

                {UUID_REGEX.test(String(selectedCustomer.id ?? '')) && (
                  <div className="space-y-3 border-t border-white/10 pt-3">
                    <p className="font-semibold text-white">Account Role &amp; Status</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-neutral-400">Role</label>
                        {editRole === 'admin' || editRole === 'super_admin' ? (
                          <div className="h-10 sm:h-9 rounded-lg border border-white/15 bg-white/5 px-2.5 flex items-center text-xs font-semibold text-white">
                            Single Owner
                          </div>
                        ) : (
                          <select
                            value={editRole}
                            onChange={(e) => setEditRole(e.target.value)}
                            className="w-full h-10 sm:h-9 rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-base sm:text-xs text-white"
                          >
                            <option value="customer">Customer</option>
                            <option value="staff">Staff</option>
                            <option value="manager">Manager</option>
                          </select>
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-neutral-400">Status</label>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                          className="w-full h-10 sm:h-9 rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-base sm:text-xs text-white"
                        >
                          <option value="active">Active</option>
                          <option value="suspended">Suspended</option>
                          <option value="pending_verification">Pending Verification</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {actionNotice && <p className="text-white">{actionNotice}</p>}
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setSelectedCustomer(null)}>Close</Button>
              {selectedCustomer && UUID_REGEX.test(String(selectedCustomer.id ?? '')) && (
                <Button variant="lime" disabled={actionBusy} onClick={() => void handleSaveCustomerAccess()}>
                  {actionBusy ? 'Saving...' : 'Update Access'}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <AdminReauthDialog {...reauthDialogProps} />
    </AdminPageShell>
  );
}
