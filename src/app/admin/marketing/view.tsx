'use client';

import * as React from 'react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import type { CommerceCampaign } from '@/lib/commerce/types';
import {
  Megaphone, Plus } from 'lucide-react';

interface CampaignRow {
  name: string;
  code: string;
  discount: string;
  reach: string;
  clicks: string;
  conversions: string;
  status: string;
}

const CAMPAIGN_STATUS: Record<CommerceCampaign['status'], string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  active: 'Active',
  paused: 'Paused',
  expired: 'Completed',
};

function toCampaignRow(campaign: CommerceCampaign): CampaignRow {
  const usage = campaign.usedCount.toLocaleString();
  return {
    name: campaign.description || campaign.code,
    code: campaign.code,
    discount:
      campaign.type === 'percentage'
        ? `${campaign.discount}% Off`
        : `GH₵ ${campaign.discount.toFixed(2)} Off`,
    reach: usage,
    clicks: '—',
    conversions: usage,
    status: CAMPAIGN_STATUS[campaign.status] ?? campaign.status,
  };
}

export default function AdminMarketingPage() {
  const [campaigns, setCampaigns] = React.useState<CommerceCampaign[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const loadCampaigns = React.useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/campaigns?operational=true', { cache: 'no-store' });
      if (!response.ok) throw new Error('Unable to load campaigns');
      const data = (await response.json()) as { campaigns?: CommerceCampaign[] };
      setCampaigns(Array.isArray(data.campaigns) ? data.campaigns : []);
    } catch {
      setLoadError('We could not load campaigns right now. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    queueMicrotask(() => {
      void loadCampaigns();
    });
  }, [loadCampaigns]);

  const rows = React.useMemo(() => campaigns.map(toCampaignRow), [campaigns]);
  const activeCampaigns = React.useMemo(
    () => campaigns.filter((campaign) => campaign.status === 'active' && campaign.isActive),
    [campaigns]
  );

  return (
    <AdminPageShell placeholder="Search campaigns, promo codes, discounts...">
        <main className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                <Megaphone className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Marketing & Campaigns</h1>
                <p className="text-xs text-neutral-400">
                  Manage promo codes, broadcast SMS/WhatsApp alerts, and track conversion ROI.
                </p>
              </div>
            </div>

            <button className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black text-xs font-bold hover:bg-white shadow-[0_0_15px_rgba(255, 255, 255,0.3)]">
              <Plus className="w-4 h-4" />
              <span>Create Campaign</span>
            </button>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Campaign Revenue</span>
              <p className="text-2xl font-black text-white">GH₵ 14,860.00</p>
              <p className="text-[10px] text-white">43.3% of total monthly sales</p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Active Promo Codes</span>
              <p className="text-2xl font-black text-white">{activeCampaigns.length} Codes</p>
              <p className="text-[10px] text-neutral-400">
                {activeCampaigns.map((campaign) => campaign.code).join(', ') || 'No active codes'}
              </p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">SMS / WhatsApp Broadcasts</span>
              <p className="text-2xl font-black text-white">9,850 Sent</p>
              <p className="text-[10px] text-neutral-400">97.2% delivery rate in Ghana</p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Campaign ROAS</span>
              <p className="text-2xl font-black text-white">5.8x</p>
              <p className="text-[10px] text-neutral-400">Return on advertising spend</p>
            </div>
          </div>

          {/* Campaigns Table */}
          <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 overflow-hidden">
            <div className="p-4 border-b border-white/8 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Promotional Campaigns</h3>
              <span className="text-xs text-neutral-400">
                {isLoading ? 'Loading campaigns' : `Showing ${rows.length} campaigns`}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.02] border-b border-white/8 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  <tr>
                    <th className="py-3 px-4">Campaign Name</th>
                    <th className="py-3 px-4">Coupon Code</th>
                    <th className="py-3 px-4">Discount</th>
                    <th className="py-3 px-4">Audience Reach</th>
                    <th className="py-3 px-4">Conversions</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {isLoading && (
                    <tr>
                      <td colSpan={7} className="animate-pulse py-8 text-center text-neutral-400">
                        Loading campaigns...
                      </td>
                    </tr>
                  )}
                  {loadError && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-neutral-400">
                        <span role="alert">{loadError}</span>{' '}
                        <button
                          onClick={() => void loadCampaigns()}
                          className="rounded bg-white/10 px-2 py-1 text-white"
                        >
                          Try again
                        </button>
                      </td>
                    </tr>
                  )}
                  {!isLoading && !loadError && rows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-neutral-400">
                        No campaigns found
                      </td>
                    </tr>
                  )}
                  {rows.map((camp, idx) => (
                    <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 font-bold text-white">{camp.name}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded font-mono font-bold text-white bg-white/10">
                          {camp.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-300">{camp.discount}</td>
                      <td className="py-3.5 px-4 text-neutral-300">{camp.reach}</td>
                      <td className="py-3.5 px-4 font-bold text-white">{camp.conversions} orders</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            camp.status === 'Active'
                              ? 'bg-white/15 text-white border border-white/20'
                              : camp.status === 'Scheduled'
                              ? 'bg-white/15 text-white border border-white/20'
                              : 'bg-white/10 text-neutral-400'
                          }`}
                        >
                          {camp.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-xs text-neutral-300">
                          Edit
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
