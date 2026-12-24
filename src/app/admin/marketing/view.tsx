'use client';

import * as React from 'react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import type { CommerceCampaign } from '@/lib/commerce/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AdminConfirmDialog,
  AdminErrorBanner,
  AdminTableSkeletonRows,
} from '@/components/analytics/AdminChartPrimitives';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Megaphone, Plus, BookOpen } from 'lucide-react';
import { AdminEditorialStudio } from '@/components/admin/AdminEditorialStudio';

interface CampaignRow {
  id: string;
  campaign: CommerceCampaign;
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
    id: campaign.id,
    campaign,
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
  const [activeTab, setActiveTab] = React.useState<'campaigns' | 'editorial'>('campaigns');
  const [campaigns, setCampaigns] = React.useState<CommerceCampaign[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({
    code: '',
    type: 'percentage' as 'percentage' | 'fixed',
    discount: '10',
    minOrder: '0',
    description: '',
    status: 'active' as CommerceCampaign['status'],
    isActive: true,
    maxUses: '',
    expiresAt: '',
  });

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

  const openCreateModal = () => {
    setEditingId(null);
    setFormError(null);
    setForm({
      code: '',
      type: 'percentage',
      discount: '10',
      minOrder: '0',
      description: '',
      status: 'active',
      isActive: true,
      maxUses: '',
      expiresAt: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (campaign: CommerceCampaign) => {
    setEditingId(campaign.id);
    setFormError(null);
    setForm({
      code: campaign.code,
      type: campaign.type,
      discount: String(campaign.discount),
      minOrder: String(campaign.minOrder),
      description: campaign.description,
      status: campaign.status,
      isActive: campaign.isActive,
      maxUses: campaign.maxUses != null ? String(campaign.maxUses) : '',
      expiresAt: campaign.expiresAt ? campaign.expiresAt.slice(0, 10) : '',
    });
    setModalOpen(true);
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanCode = form.code.trim().toUpperCase();
    const discountNum = Number(form.discount);
    const minOrderNum = Number(form.minOrder || '0');
    if (!/^[A-Z0-9_-]{2,50}$/.test(cleanCode)) {
      setFormError('Promo code must be 2–50 uppercase letters, numbers, _ or -.');
      return;
    }
    if (!Number.isFinite(discountNum) || discountNum <= 0) {
      setFormError('Discount must be greater than 0.');
      return;
    }
    if (form.type === 'percentage' && discountNum > 100) {
      setFormError('Percentage discount cannot exceed 100%.');
      return;
    }

    const payload = {
      code: cleanCode,
      type: form.type,
      discount: discountNum,
      minOrder: Number.isFinite(minOrderNum) && minOrderNum >= 0 ? minOrderNum : 0,
      description: form.description.trim(),
      status: form.status,
      isActive: form.isActive,
      maxUses: form.maxUses.trim() ? Number(form.maxUses) : null,
      expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59Z`).toISOString() : null,
      stackable: false,
    };

    setSaving(true);
    try {
      const response = await fetch(
        editingId ? `/api/campaigns/${encodeURIComponent(editingId)}` : '/api/campaigns',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? 'Unable to save campaign');
      setModalOpen(false);
      await loadCampaigns();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save campaign');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCampaign = () => {
    if (!editingId) return;
    setConfirmDeleteOpen(true);
  };

  const executeDeleteCampaign = async () => {
    if (!editingId) return;
    setSaving(true);
    setFormError(null);
    try {
      const response = await fetch(`/api/campaigns/${encodeURIComponent(editingId)}`, {
        method: 'DELETE',
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? 'Unable to delete campaign');
      setConfirmDeleteOpen(false);
      setModalOpen(false);
      await loadCampaigns();
    } catch (err) {
      setConfirmDeleteOpen(false);
      setFormError(err instanceof Error ? err.message : 'Unable to delete campaign');
    } finally {
      setSaving(false);
    }
  };

  const rows = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaigns
      .map(toCampaignRow)
      .filter((r) => !q || `${r.name} ${r.code} ${r.status}`.toLowerCase().includes(q));
  }, [campaigns, searchQuery]);

  const activeCampaigns = React.useMemo(
    () => campaigns.filter((campaign) => campaign.status === 'active' && campaign.isActive),
    [campaigns]
  );
  const totalRedemptions = React.useMemo(
    () => campaigns.reduce((sum, campaign) => sum + campaign.usedCount, 0),
    [campaigns]
  );
  const scheduledOrDraft = React.useMemo(
    () => campaigns.filter((c) => c.status === 'scheduled' || c.status === 'draft').length,
    [campaigns]
  );

  return (
    <AdminPageShell
      placeholder={
        activeTab === 'campaigns'
          ? 'Search campaigns, promo codes, discounts...'
          : 'Search editorial drafts, keywords, blueprints...'
      }
      onSearch={setSearchQuery}
    >
        <main data-lenis-prevent="true" className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 sm:space-y-6 scrollbar-hide">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 shrink-0 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                {activeTab === 'campaigns' ? <Megaphone className="w-5 h-5" /> : <BookOpen className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {activeTab === 'campaigns' ? 'Marketing & Campaigns' : 'SEO Content Studio'}
                </h1>
                <p className="text-xs text-neutral-400">
                  {activeTab === 'campaigns'
                    ? 'Manage promo codes, broadcast schedules, and coupon conversion tracking.'
                    : 'Draft, review, approve, and publish grounded BRIELLE JUICI PRESS journal articles.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <div className="inline-flex rounded-xl border border-white/10 bg-[#0b0b0b] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('campaigns')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                    activeTab === 'campaigns'
                      ? 'bg-white text-black'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  Campaigns
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('editorial')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                    activeTab === 'editorial'
                      ? 'bg-white text-black'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  SEO Content Studio
                </button>
              </div>

              {activeTab === 'campaigns' && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="cta-base cta-touch flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black text-xs font-bold hover:bg-neutral-200 transition-colors shadow-[0_0_15px_rgba(255,255,255,0.3)]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Campaign</span>
                </button>
              )}
            </div>
          </div>

          {activeTab === 'editorial' ? (
            <AdminEditorialStudio searchQuery={searchQuery} />
          ) : (
          <>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Total Campaigns</span>
              <p className="text-2xl font-black text-white">{isLoading ? '—' : campaigns.length}</p>
              <p className="text-[10px] text-white">{scheduledOrDraft} draft or scheduled</p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Active Promo Codes</span>
              <p className="text-2xl font-black text-white">{activeCampaigns.length} Codes</p>
              <p className="text-[10px] text-neutral-400">
                {activeCampaigns.map((campaign) => campaign.code).join(', ') || 'No active codes'}
              </p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Promo Redemptions</span>
              <p className="text-2xl font-black text-white">{isLoading ? '—' : totalRedemptions.toLocaleString()}</p>
              <p className="text-[10px] text-neutral-400">Across recorded checkout orders</p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Social / Broadcast API</span>
              <p className="text-2xl font-black text-white">Not Connected</p>
              <p className="text-[10px] text-neutral-400">Requires social OAuth / SMS credentials</p>
            </div>
          </div>

          {loadError && <AdminErrorBanner message={loadError} onRetry={() => void loadCampaigns()} />}

          {/* Campaigns Table */}
          <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 overflow-hidden">
            <div className="p-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Promotional Campaigns</h3>
              <span className="text-xs text-neutral-400">
                {isLoading ? 'Loading campaigns' : `Showing ${rows.length} campaigns`}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.02] border-b border-white/8 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  <tr>
                    <th className="py-3 px-4 whitespace-nowrap">Campaign Name</th>
                    <th className="py-3 px-4 whitespace-nowrap">Coupon Code</th>
                    <th className="py-3 px-4 whitespace-nowrap">Discount</th>
                    <th className="py-3 px-4 whitespace-nowrap">Audience Reach</th>
                    <th className="py-3 px-4 whitespace-nowrap">Conversions</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {isLoading && <AdminTableSkeletonRows rows={5} cols={7} />}
                  {!isLoading && !loadError && rows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-neutral-400">
                        No campaigns found
                      </td>
                    </tr>
                  )}
                  {rows.map((camp) => (
                    <tr key={camp.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 font-bold text-white whitespace-nowrap">{camp.name}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded font-mono font-bold text-white bg-white/10">
                          {camp.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-300 whitespace-nowrap">{camp.discount}</td>
                      <td className="py-3.5 px-4 text-neutral-300 whitespace-nowrap">{camp.reach}</td>
                      <td className="py-3.5 px-4 font-bold text-white whitespace-nowrap">{camp.conversions} orders</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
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
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(camp.campaign)}
                          className="cta-base cta-touch px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 text-xs text-neutral-300 hover:text-white"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          </>
          )}
        </main>

        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingId ? 'Edit Campaign' : 'Create Promotional Campaign'}</DialogTitle>
              <DialogDescription>Configure coupon code rules persisted in PostgreSQL.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveCampaign} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="campCode">Promo Code</Label>
                  <Input
                    id="campCode"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    placeholder="FRESH15"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="campStatus">Status</Label>
                  <select
                    id="campStatus"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as CommerceCampaign['status'] })}
                    className="w-full h-11 sm:h-10 rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-base sm:text-xs text-white"
                  >
                    <option value="draft">Draft</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="expired">Expired</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="campType">Type</Label>
                  <select
                    id="campType"
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as 'percentage' | 'fixed' })}
                    className="w-full h-11 sm:h-10 rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-base sm:text-xs text-white"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed (GH₵)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="campDiscount">Discount</Label>
                  <Input
                    id="campDiscount"
                    type="number"
                    min={1}
                    step="0.5"
                    value={form.discount}
                    onChange={(e) => setForm({ ...form, discount: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="campMin">Min Order (GH₵)</Label>
                  <Input
                    id="campMin"
                    type="number"
                    min={0}
                    step="1"
                    value={form.minOrder}
                    onChange={(e) => setForm({ ...form, minOrder: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="campDesc">Campaign Name / Description</Label>
                <Input
                  id="campDesc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Weekend Wellness Reset 15% Off"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="campMaxUses">Max Uses (optional)</Label>
                  <Input
                    id="campMaxUses"
                    type="number"
                    min={1}
                    value={form.maxUses}
                    onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
                    placeholder="Unlimited"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="campExpires">Expires Date (optional)</Label>
                  <Input
                    id="campExpires"
                    type="date"
                    value={form.expiresAt}
                    onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2.5 min-h-[44px] text-neutral-300 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="h-5 w-5 shrink-0"
                />
                <span>Accept code at checkout when active</span>
              </label>
              {formError && <p className="text-red-300 text-xs break-words">{formError}</p>}
              <DialogFooter className="gap-2">
                {editingId && (
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={saving}
                    onClick={handleDeleteCampaign}
                    className="sm:mr-auto"
                  >
                    Delete
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="lime" disabled={saving}>
                  {saving ? 'Saving...' : editingId ? 'Save Campaign' : 'Create Campaign'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <AdminConfirmDialog
          open={confirmDeleteOpen}
          onOpenChange={(open) => {
            if (!open && !saving) setConfirmDeleteOpen(false);
          }}
          title={form.code ? `Delete campaign ${form.code}?` : 'Delete campaign?'}
          description="This permanently removes the campaign and disables future checkout redemptions for this promo code."
          confirmLabel="Delete Campaign"
          busy={saving}
          onConfirm={executeDeleteCampaign}
        />
    </AdminPageShell>
  );
}
