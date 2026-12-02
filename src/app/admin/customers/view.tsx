'use client';

import * as React from 'react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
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

export default function AdminCustomersPage() {
  const [searchQuery, setSearchQuery] = React.useState('');
  const { data, error, loading } = useAnalyticsData<CustomersResponse>('/api/admin/analytics/customers?preset=7d');

  const kpis: NonNullable<CustomersResponse['kpis']> = data?.kpis ?? {};
  const customerList = data?.items ?? [];

  const filtered = customerList.filter(
    (c) =>
      String(c?.name ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(c?.email ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(c?.phone ?? '').includes(searchQuery)
  );

  const rawRepeatRate = toNumber(kpis.repeatRate);
  const repeatRate = rawRepeatRate > 0 && rawRepeatRate <= 1 ? rawRepeatRate * 100 : rawRepeatRate;
  const vipCount = customerList.filter((customer) => toNumber(customer?.totalSpent) > 1000).length;
  const averageOrderValue = customerList.length > 0
    ? customerList.reduce((sum, customer) => sum + toNumber(customer?.averageOrderValue), 0) / customerList.length
    : 0;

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

  const errorLine = error ? <p className="text-[10px] text-neutral-400">{error}</p> : null;

  return (
    <AdminPageShell placeholder="Search customers by name, email, phone..." onSearch={setSearchQuery}>
        <main className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Customers Directory</h1>
                <p className="text-xs text-neutral-400">
                  Manage customer profiles, purchase frequency, and loyalty tiers.
                </p>
              </div>
            </div>

            <button onClick={exportCsv} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black text-xs font-bold hover:bg-white shadow-[0_0_15px_rgba(255, 255, 255,0.3)]">
              <Download className="w-3.5 h-3.5" />
              <span>Export Customers (CSV)</span>
            </button>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            <div className="p-4 border-b border-white/8 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">All Customers ({loading ? 0 : filtered.length})</h3>
              <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 text-xs text-neutral-300">
                <Filter className="w-3 h-3" />
                <span>Filter</span>
              </button>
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
                  {loading && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-neutral-400">Loading customers...</td>
                    </tr>
                  )}
                  {error && !loading && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-neutral-400"><span role="alert">{error}</span></td>
                    </tr>
                  )}
                  {!loading && !error && filtered.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-neutral-400">No customers found</td>
                    </tr>
                  )}
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-white/20 text-white font-bold flex items-center justify-center text-xs">
                            {String(c.name ?? '—').charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold text-white">{c.name ?? '—'}</p>
                            <p className="text-[10px] text-neutral-400">{c.email ?? '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-300">{c.phone ?? '—'}</td>
                      <td className="py-3.5 px-4 font-bold text-white">{formatNumber(toNumber(c.orders))} orders</td>
                      <td className="py-3.5 px-4 font-bold text-white">
                        {formatCurrency(toNumber(c.totalSpent))}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            c.status === 'VIP'
                              ? 'bg-white/20 text-white border border-white/30'
                              : c.status === 'Gold'
                              ? 'bg-white/20 text-white border border-white/30'
                              : 'bg-white/10 text-neutral-300'
                          }`}
                        >
                          {c.status ?? '—'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-400">{c.lastOrderAt ? formatDate(c.lastOrderAt) : '—'}</td>
                      <td className="py-3.5 px-4 text-right">
                        <button className="p-1 text-neutral-500 hover:text-white">
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </main>
    </AdminPageShell>
  );
}
