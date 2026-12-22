'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { AdminConfirmDialog } from '@/components/analytics/AdminChartPrimitives';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/auth/PasswordField';
import { evaluatePasswordStrength } from '@/lib/auth/password-policy';
import {
  Settings,
  ShieldCheck,
  Truck,
  Save,
  Building,
  Users,
  Bell,
  CreditCard,
  UserPlus,
  Lock,
  LogOut,
} from 'lucide-react';

type ChannelsStatus = {
  provider?: string;
  mode?: 'sandbox' | 'production' | 'test' | 'live';
  targetEnvironment?: string;
  currency?: string;
  configured?: boolean;
  mobileMoney?: boolean;
  cashOnDelivery?: boolean;
  note?: string;
};

type StaffUser = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  account_status: string;
  roles: string[];
  created_at: string;
};

const DELIVERY_ZONES = [
  { area: 'East Legon / Airport Residential', eta: '35–45 mins' },
  { area: 'Cantonments / Osu / Labone / Ridge', eta: '30–45 mins' },
  { area: 'Dzorwulu / Achimota / Legon Campus', eta: '45–60 mins' },
  { area: 'Spintex / Tema / Adenta / Dansoman', eta: '60–75 mins' },
];

export default function AdminSettingsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState('General');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [rawConfig, setRawConfig] = React.useState<Record<string, unknown>>({});

  const [brandName, setBrandName] = React.useState('BRIELLE Juici Press Ltd');
  const [tagline, setTagline] = React.useState('PURE. FRESH. POWERFUL.');
  const [supportEmail, setSupportEmail] = React.useState('orders@briellejuicipress.com');
  const [whatsapp, setWhatsapp] = React.useState('233593953835');
  const [deliveryFee, setDeliveryFee] = React.useState('15');
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = React.useState('200');

  const [channels, setChannels] = React.useState<ChannelsStatus | null>(null);
  const [staffUsers, setStaffUsers] = React.useState<StaffUser[]>([]);
  const [staffLoading, setStaffLoading] = React.useState(false);
  const [staffError, setStaffError] = React.useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = React.useState('');
  const [inviteName, setInviteName] = React.useState('');
  const [inviteRole, setInviteRole] = React.useState<'staff' | 'manager'>('staff');
  const [inviting, setInviting] = React.useState(false);

  const [reauthOpen, setReauthOpen] = React.useState(false);
  const [reauthLabel, setReauthLabel] = React.useState('complete this sensitive change');
  const pendingActionRef = React.useRef<(() => Promise<void>) | null>(null);

  const [currentOwnerPw, setCurrentOwnerPw] = React.useState('');
  const [newOwnerPw, setNewOwnerPw] = React.useState('');
  const [confirmOwnerPw, setConfirmOwnerPw] = React.useState('');
  const [ownerPwBusy, setOwnerPwBusy] = React.useState(false);
  const [ownerPwError, setOwnerPwError] = React.useState<string | null>(null);
  const [ownerPwNotice, setOwnerPwNotice] = React.useState<string | null>(null);
  const [confirmRevokeOpen, setConfirmRevokeOpen] = React.useState(false);
  const [revokingSessions, setRevokingSessions] = React.useState(false);

  React.useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch('/api/store?key=bjp%3Aconfig', { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((payload: { value?: string | null }) => {
          if (!payload?.value || controller.signal.aborted) return;
          try {
            const parsed = JSON.parse(payload.value) as Record<string, unknown>;
            setRawConfig(parsed);
            if (typeof parsed.brandName === 'string' && parsed.brandName) setBrandName(parsed.brandName);
            if (typeof parsed.tagline === 'string' && parsed.tagline) setTagline(parsed.tagline);
            if (typeof parsed.supportEmail === 'string' && parsed.supportEmail) setSupportEmail(parsed.supportEmail);
            if (typeof parsed.whatsapp === 'string' && parsed.whatsapp) setWhatsapp(parsed.whatsapp);
            if (parsed.deliveryFee !== undefined && Number.isFinite(Number(parsed.deliveryFee))) {
              setDeliveryFee(String(parsed.deliveryFee));
            }
            if (
              parsed.freeDeliveryThreshold !== undefined &&
              Number.isFinite(Number(parsed.freeDeliveryThreshold))
            ) {
              setFreeDeliveryThreshold(String(parsed.freeDeliveryThreshold));
            }
          } catch {
            // keep defaults
          }
        })
        .catch(() => undefined),
      fetch('/api/payments/channels', { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((data: ChannelsStatus) => {
          if (!controller.signal.aborted) setChannels(data);
        })
        .catch(() => undefined),
    ]);
    return () => controller.abort();
  }, []);

  const loadStaffUsers = React.useCallback(async () => {
    setStaffLoading(true);
    setStaffError(null);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as { users?: StaffUser[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Unable to load staff accounts');
      setStaffUsers(Array.isArray(data.users) ? data.users : []);
    } catch (err) {
      setStaffError(err instanceof Error ? err.message : 'Unable to load staff accounts');
    } finally {
      setStaffLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (activeTab !== 'Staff Accounts' || staffUsers.length > 0 || staffLoading) return;
    const timer = window.setTimeout(() => {
      void loadStaffUsers();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeTab, staffUsers.length, staffLoading, loadStaffUsers]);

  const promptReauthAndRetry = React.useCallback((label: string, retryFn: () => Promise<void>) => {
    pendingActionRef.current = retryFn;
    setReauthLabel(label);
    setReauthOpen(true);
  }, []);

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    const feeNum = Number(deliveryFee);
    const thresholdNum = Number(freeDeliveryThreshold);
    if (!Number.isFinite(feeNum) || feeNum < 0 || !Number.isFinite(thresholdNum) || thresholdNum < 0) {
      setError('Delivery fee and free delivery threshold must be non-negative numbers.');
      return;
    }

    setSaving(true);
    try {
      const nextConfig = {
        ...rawConfig,
        brandName: brandName.trim(),
        tagline: tagline.trim(),
        supportEmail: supportEmail.trim(),
        whatsapp: whatsapp.trim(),
        deliveryFee: feeNum,
        freeDeliveryThreshold: thresholdNum,
      };
      const res = await fetch('/api/store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'bjp:config', value: JSON.stringify(nextConfig) }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        promptReauthAndRetry('save system configuration changes', () => handleSave());
        return;
      }
      if (!res.ok) throw new Error(body.error || 'Unable to save settings');
      setRawConfig(nextConfig);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const executeInviteStaff = async () => {
    setStaffError(null);
    setInviting(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          fullName: inviteName.trim(),
          role: inviteRole,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.status === 403 && data.code === 'REAUTH_REQUIRED') {
        promptReauthAndRetry('invite a team account', executeInviteStaff);
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Unable to invite staff member');
      setInviteEmail('');
      setInviteName('');
      await loadStaffUsers();
    } catch (err) {
      setStaffError(err instanceof Error ? err.message : 'Unable to invite staff member');
    } finally {
      setInviting(false);
    }
  };

  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeInviteStaff();
  };

  const updateUserRole = async (id: string, nextRole: string) => {
    setStaffError(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.status === 403 && data.code === 'REAUTH_REQUIRED') {
        promptReauthAndRetry('update an account role', () => updateUserRole(id, nextRole));
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Unable to update role');
      await loadStaffUsers();
    } catch (err) {
      setStaffError(err instanceof Error ? err.message : 'Unable to update role');
    }
  };

  const updateUserStatus = async (id: string, nextStatus: string) => {
    setStaffError(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.status === 403 && data.code === 'REAUTH_REQUIRED') {
        promptReauthAndRetry('update account status', () => updateUserStatus(id, nextStatus));
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Unable to update status');
      await loadStaffUsers();
    } catch (err) {
      setStaffError(err instanceof Error ? err.message : 'Unable to update status');
    }
  };

  const executeOwnerPasswordRotate = async () => {
    setOwnerPwError(null);
    setOwnerPwNotice(null);
    const strength = evaluatePasswordStrength(newOwnerPw);
    if (!strength.isCompliant) {
      setOwnerPwError(strength.failedRules[0] ?? 'Choose a stronger password.');
      return;
    }
    if (newOwnerPw !== confirmOwnerPw) {
      setOwnerPwError('New passwords do not match.');
      return;
    }

    setOwnerPwBusy(true);
    try {
      const res = await fetch('/api/auth/admin/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: currentOwnerPw,
          newPassword: newOwnerPw,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        promptReauthAndRetry('rotate the owner password', executeOwnerPasswordRotate);
        return;
      }
      if (!res.ok) {
        setOwnerPwError(body.error ?? 'Unable to rotate owner password.');
        return;
      }
      setCurrentOwnerPw('');
      setNewOwnerPw('');
      setConfirmOwnerPw('');
      setOwnerPwNotice('Owner password rotated and all prior admin sessions revoked.');
    } finally {
      setOwnerPwBusy(false);
    }
  };

  const handleGlobalAdminSignOut = async () => {
    setRevokingSessions(true);
    try {
      await fetch('/api/auth/admin/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'all' }),
      }).catch(() => undefined);
      setConfirmRevokeOpen(false);
      router.push('/admin/login?reason=signed_out');
      router.refresh();
    } finally {
      setRevokingSessions(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredZones = DELIVERY_ZONES.filter((z) => !q || z.area.toLowerCase().includes(q));
  const filteredStaff = staffUsers.filter(
    (u) => !q || `${u.full_name ?? ''} ${u.email ?? ''} ${(u.roles ?? []).join(' ')}`.toLowerCase().includes(q)
  );

  const gatewayConnected = Boolean(channels?.configured || channels?.mobileMoney);
  const gatewayModeLabel =
    channels?.mode === 'production' || channels?.mode === 'live' ? 'Production' : 'Sandbox';
  const gatewayStatusLabel = channels
    ? gatewayConnected
      ? `Connected (${gatewayModeLabel})`
      : 'Setup Required'
    : 'Checking...';

  return (
    <AdminPageShell placeholder="Search settings, keys, delivery zones..." onSearch={setSearchQuery}>
        <main data-lenis-prevent="true" className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 sm:space-y-6 scrollbar-hide">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 shrink-0 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                <Settings className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">System Settings</h1>
                <p className="text-xs text-neutral-400">
                  Configure brand info, MTN Mobile Money gateway status, Accra delivery fees, and staff access.
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="lime"
              size="sm"
              state={saving ? 'loading' : saved ? 'success' : error ? 'error' : 'idle'}
              loadingLabel="Saving..."
              successLabel="Saved!"
              showStateIcon={saving || saved || Boolean(error)}
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-4 self-start sm:self-auto"
            >
              {!saving && !saved && !error && <Save className="w-4 h-4" aria-hidden="true" />}
              <span>Save All Changes</span>
            </Button>
          </div>

          {error && (
            <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-3.5 py-2.5 break-words">
              {error}
            </p>
          )}

          {/* Setting Tabs */}
          <div className="flex items-center gap-2 border-b border-white/8 pb-3 text-xs overflow-x-auto scrollbar-hide">
            {['General', 'Payment & Gateway', 'Delivery Zones', 'Notifications', 'Staff Accounts'].map((tab) => (
              <button
                type="button"
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`cta-touch shrink-0 px-3 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                  activeTab === tab
                    ? 'bg-white text-black shadow-sm'
                    : 'text-neutral-400 hover:text-white bg-white/5'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Form Content */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              {activeTab === 'General' && (
                <>
                  {/* Business Info Card */}
                  <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 sm:p-6 space-y-4">
                    <h3 className="font-bold text-white text-sm flex items-center gap-2">
                      <Building className="w-4 h-4 text-white shrink-0" />
                      <span>Business &amp; Brand Profile</span>
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-1">
                        <label className="text-neutral-400 font-medium">Brand Legal Name</label>
                        <input
                          type="text"
                          value={brandName}
                          onChange={(e) => setBrandName(e.target.value)}
                          className="w-full h-11 sm:h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-base sm:text-xs focus:outline-none focus:border-white/20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-neutral-400 font-medium">Tagline / Mission</label>
                        <input
                          type="text"
                          value={tagline}
                          onChange={(e) => setTagline(e.target.value)}
                          className="w-full h-11 sm:h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-base sm:text-xs focus:outline-none focus:border-white/20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-neutral-400 font-medium">Support Email</label>
                        <input
                          type="email"
                          value={supportEmail}
                          onChange={(e) => setSupportEmail(e.target.value)}
                          className="w-full h-11 sm:h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-base sm:text-xs focus:outline-none focus:border-white/20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-neutral-400 font-medium">WhatsApp / Hotline (Ghana)</label>
                        <input
                          type="text"
                          value={whatsapp}
                          onChange={(e) => setWhatsapp(e.target.value)}
                          className="w-full h-11 sm:h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-base sm:text-xs focus:outline-none focus:border-white/20"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Delivery Settings Card */}
                  <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 sm:p-6 space-y-4">
                    <h3 className="font-bold text-white text-sm flex items-center gap-2">
                      <Truck className="w-4 h-4 text-white shrink-0" />
                      <span>Delivery Logistics &amp; Fees</span>
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-1">
                        <label className="text-neutral-400 font-medium">Standard Accra Delivery Fee (GH₵)</label>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          value={deliveryFee}
                          onChange={(e) => setDeliveryFee(e.target.value)}
                          className="w-full h-11 sm:h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-base sm:text-xs focus:outline-none focus:border-white/20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-neutral-400 font-medium">Free Delivery Threshold (GH₵)</label>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          value={freeDeliveryThreshold}
                          onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
                          className="w-full h-11 sm:h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-base sm:text-xs focus:outline-none focus:border-white/20"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'Payment & Gateway' && (
                <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-6 space-y-4 text-xs">
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-white" />
                    <span>MTN Mobile Money Collections Configuration</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
                      <p className="text-neutral-400">Gateway Environment</p>
                      <p className="text-base font-bold text-white uppercase">
                        {channels ? `${gatewayModeLabel}${channels.targetEnvironment ? ` (${channels.targetEnvironment})` : ''}` : 'Checking...'}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
                      <p className="text-neutral-400">Enabled Channels</p>
                      <p className="text-sm font-semibold text-white">
                        MTN MoMo: {channels?.mobileMoney ? 'Enabled' : 'Disabled'} · Currency:{' '}
                        {channels?.currency ?? 'EUR'} · COD: Enabled
                      </p>
                    </div>
                  </div>
                  <p className="text-neutral-400">
                    {channels?.note ??
                      'MTN MoMo API User, API Key, and Collection Subscription Keys are managed strictly via server environment variables and never exposed in browser state.'}
                  </p>
                </div>
              )}

              {activeTab === 'Delivery Zones' && (
                <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 sm:p-6 space-y-4 text-xs">
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <Truck className="w-4 h-4 text-white shrink-0" />
                    <span>Accra Cold-Chain Coverage &amp; Rates</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-neutral-400 font-medium">Standard Delivery Fee (GH₵)</label>
                      <input
                        type="number"
                        min={0}
                        value={deliveryFee}
                        onChange={(e) => setDeliveryFee(e.target.value)}
                        className="w-full h-11 sm:h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-base sm:text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-neutral-400 font-medium">Free Delivery Threshold (GH₵)</label>
                      <input
                        type="number"
                        min={0}
                        value={freeDeliveryThreshold}
                        onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
                        className="w-full h-11 sm:h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-base sm:text-xs"
                      />
                    </div>
                  </div>
                  <div className="divide-y divide-white/5 border-t border-white/10 pt-2">
                    {filteredZones.map((zone) => (
                      <div key={zone.area} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-white">{zone.area}</span>
                        <span className="text-neutral-400">{zone.eta}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'Notifications' && (
                <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 sm:p-6 space-y-4 text-xs">
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <Bell className="w-4 h-4 text-white shrink-0" />
                    <span>Order &amp; Dispatch Notifications</span>
                  </h3>
                  <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                    <p className="font-semibold text-white">WhatsApp Thread &amp; In-App Tracking</p>
                    <p className="text-neutral-400 break-words">
                      Customer confirmation threads direct to +{whatsapp}. Real-time order status updates sync over Supabase Realtime.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">Automated SMS / Email Broadcast Gateway</span>
                      <span className="px-2 py-0.5 rounded bg-white/10 text-neutral-300 text-[10px] shrink-0">
                        Setup Required
                      </span>
                    </div>
                    <p className="text-neutral-400">
                      Automated outbound SMS/email notifications require external provider credentials in server environment variables.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'Staff Accounts' && (
                <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 sm:p-6 space-y-5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-white text-sm flex items-center gap-2">
                      <Users className="w-4 h-4 text-white shrink-0" />
                      <span>Staff &amp; Role Management</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => void loadStaffUsers()}
                      className="cta-base cta-touch px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-300"
                    >
                      Refresh
                    </button>
                  </div>

                  <form onSubmit={handleInviteStaff} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 p-3 rounded-xl bg-white/5 border border-white/10">
                    <input
                      type="text"
                      required
                      placeholder="Full Name"
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      className="h-11 sm:h-9 px-3 rounded-lg bg-[#0b0b0b] border border-white/10 text-white text-base sm:text-xs"
                    />
                    <input
                      type="email"
                      required
                      placeholder="staff@brielle.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="h-11 sm:h-9 px-3 rounded-lg bg-[#0b0b0b] border border-white/10 text-white text-base sm:text-xs"
                    />
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as 'staff' | 'manager')}
                      className="h-11 sm:h-9 px-3 rounded-lg bg-[#0b0b0b] border border-white/10 text-white text-base sm:text-xs"
                    >
                      <option value="staff">Staff</option>
                      <option value="manager">Manager</option>
                    </select>
                    <button
                      type="submit"
                      disabled={inviting}
                      className="cta-base cta-touch h-11 sm:h-9 px-3 rounded-lg bg-white text-black font-bold inline-flex items-center justify-center gap-1.5 hover:bg-neutral-200 disabled:opacity-50"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{inviting ? 'Inviting...' : 'Invite'}</span>
                    </button>
                  </form>

                  {staffError && <p className="text-red-300 break-words">{staffError}</p>}

                  {staffLoading ? (
                    <p className="text-neutral-400">Loading accounts...</p>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {filteredStaff.slice(0, 25).map((u) => {
                        const isOwnerAccount =
                          u.roles?.includes('super_admin') || u.roles?.includes('admin');
                        return (
                          <div key={u.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="min-w-0">
                              <p className="font-bold text-white break-words">{u.full_name || 'User'}</p>
                              <p className="text-[11px] text-neutral-400 break-all">{u.email || u.phone || u.id}</p>
                            </div>
                            {isOwnerAccount ? (
                              <span className="inline-flex items-center self-start sm:self-auto rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white shrink-0">
                                Single Owner
                              </span>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <select
                                  value={u.roles?.[0] ?? 'customer'}
                                  onChange={(e) => void updateUserRole(u.id, e.target.value)}
                                  aria-label={`Role for ${u.email ?? u.id}`}
                                  className="h-10 sm:h-8 flex-1 sm:flex-initial rounded-lg bg-white/5 border border-white/10 px-2.5 text-base sm:text-xs text-white"
                                >
                                  <option value="customer">Customer</option>
                                  <option value="staff">Staff</option>
                                  <option value="manager">Manager</option>
                                </select>
                                <select
                                  value={u.account_status || 'active'}
                                  onChange={(e) => void updateUserStatus(u.id, e.target.value)}
                                  aria-label={`Status for ${u.email ?? u.id}`}
                                  className="h-10 sm:h-8 flex-1 sm:flex-initial rounded-lg bg-white/5 border border-white/10 px-2.5 text-base sm:text-xs text-white"
                                >
                                  <option value="active">Active</option>
                                  <option value="suspended">Suspended</option>
                                  <option value="pending_verification">Pending</option>
                                </select>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {!staffLoading && filteredStaff.length === 0 && (
                        <p className="py-4 text-neutral-400">No user accounts found.</p>
                      )}
                    </div>
                  )}

                  <div className="border-t border-white/10 pt-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-bold text-white text-sm flex items-center gap-2">
                        <Lock className="w-4 h-4 text-white" />
                        <span>Owner Security &amp; Password Rotation</span>
                      </h4>
                      <button
                        type="button"
                        onClick={() => setConfirmRevokeOpen(true)}
                        className="cta-base cta-touch rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-neutral-200 hover:bg-white/10 hover:text-white"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Revoke All Admin Sessions</span>
                      </button>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void executeOwnerPasswordRotate();
                      }}
                      className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-4"
                    >
                      <PasswordField
                        id="ownerCurrentPassword"
                        label="Current Owner Password"
                        value={currentOwnerPw}
                        onChange={setCurrentOwnerPw}
                        autoComplete="current-password"
                        required
                        disabled={ownerPwBusy}
                      />
                      <PasswordField
                        id="ownerNewPassword"
                        label="New Owner Password"
                        value={newOwnerPw}
                        onChange={setNewOwnerPw}
                        autoComplete="new-password"
                        required
                        disabled={ownerPwBusy}
                        allowGenerate
                        onGenerate={(generated) => setConfirmOwnerPw(generated)}
                        showStrength
                        showRequirements
                      />
                      <PasswordField
                        id="ownerConfirmPassword"
                        label="Confirm New Owner Password"
                        value={confirmOwnerPw}
                        onChange={setConfirmOwnerPw}
                        autoComplete="new-password"
                        required
                        disabled={ownerPwBusy}
                      />
                      {ownerPwError && <p className="text-red-300 break-words">{ownerPwError}</p>}
                      {ownerPwNotice && <p className="text-white font-medium break-words">{ownerPwNotice}</p>}
                      <button
                        type="submit"
                        disabled={ownerPwBusy}
                        className="cta-base cta-touch h-11 sm:h-9 w-full sm:w-auto px-4 rounded-lg bg-white text-black font-bold hover:bg-neutral-200 disabled:opacity-50"
                      >
                        {ownerPwBusy ? 'Updating password...' : 'Rotate Owner Password'}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>

            {/* Right Side Integrations Summary */}
            <div className="lg:col-span-4 space-y-6">
              <div className="animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-6 space-y-4">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-white" />
                  <span>Connected Gateways</span>
                </h3>

                <div className="p-3 rounded-xl bg-white/5 border border-white/5 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white">
                      MTN MoMo ({gatewayModeLabel})
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/20 text-white">
                      {gatewayStatusLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-400">
                    {channels?.note ?? 'Server-configured MTN MoMo RequestToPay & transaction verification'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white/5 border border-white/5 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white">SMS / Email Dispatch</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/10 text-neutral-300">
                      Setup Required
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-400">
                    WhatsApp quick links active (+{whatsapp}); SMS gateway requires server keys.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </main>
      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel={reauthLabel}
        onVerified={async () => {
          const action = pendingActionRef.current;
          pendingActionRef.current = null;
          if (action) await action();
        }}
      />
      <AdminConfirmDialog
        open={confirmRevokeOpen}
        onOpenChange={(open) => {
          if (!open && !revokingSessions) setConfirmRevokeOpen(false);
        }}
        title="Revoke all active admin sessions?"
        description="Every signed-in admin device including this browser will be logged out immediately and must re-verify owner credentials and AAL2 authenticator codes."
        confirmLabel="Revoke All Sessions"
        busy={revokingSessions}
        onConfirm={handleGlobalAdminSignOut}
      />
    </AdminPageShell>
  );
}
