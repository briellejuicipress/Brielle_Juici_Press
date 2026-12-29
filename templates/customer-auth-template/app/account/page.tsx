'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/marketing/Navbar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/utils';
import { User, ShoppingBag, MapPin, Settings, LogOut, Edit, Plus, ChevronRight, Bell, Shield, Star, Package, Trash2 } from 'lucide-react';
import { Reveal } from '@/components/motion/Reveal';
import { CancelOrderButton } from '@/components/customer/CancelOrderButton';
import { OrderStatusSummary } from '@/components/customer/OrderStatusSummary';
import { CustomerAuthForm } from '@/components/auth/CustomerAuthForm';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { ConnectedAccountsCard } from '@/components/auth/ConnectedAccountsCard';
import { MfaEnrollmentCard } from '@/components/auth/MfaEnrollmentCard';
import { PasswordField } from '@/components/auth/PasswordField';
import { useAuth } from '@/lib/auth/auth-context';
import { mapAuthErrorParam } from '@/lib/auth/oauth-providers';
import { evaluatePasswordStrength } from '@/lib/auth/password-policy';
import { useCustomerOrderSummary } from '@/hooks/use-customer-order-summary';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

interface AccountAddress {
  id: string;
  label: string;
  name: string;
  phone: string;
  line1: string;
  line2: string;
  area: string;
  city: string;
  isDefault: boolean;
  createdAt: string;
}

interface AccountOrder {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  createdAt: string;
}

const statusColors = {
  pending: 'bg-white/5 text-neutral-400 border border-white/10',
  confirmed: 'bg-white/10 text-neutral-200 border border-white/15',
  preparing: 'bg-white/10 text-white border border-white/15',
  processing: 'bg-white/10 text-white border border-white/15',
  out_for_delivery: 'bg-white/15 text-white border border-white/20',
  shipped: 'bg-white/15 text-white border border-white/20',
  delivered: 'bg-white text-black border border-white',
  cancelled: 'bg-transparent text-neutral-500 border border-white/15',
};

export default function AccountPage() {
  const router = useRouter();
  const { user, isAuthenticated, isConfigured, isLoading, signOut, updatePassword, updateProfile } = useAuth();
  const { summary, revision, refresh: refreshSummary } = useCustomerOrderSummary();
  const [activeTab, setActiveTab] = React.useState('profile');
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [authNotice, setAuthNotice] = React.useState<string | null>(null);
  const [editingProfile, setEditingProfile] = React.useState(false);
  const [profileName, setProfileName] = React.useState('');
  const [profilePhone, setProfilePhone] = React.useState('');
  const [passwordDialogOpen, setPasswordDialogOpen] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmNewPassword, setConfirmNewPassword] = React.useState('');
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  const [passwordBusy, setPasswordBusy] = React.useState(false);
  const [addresses, setAddresses] = React.useState<AccountAddress[]>([]);
  const [orders, setOrders] = React.useState<AccountOrder[]>([]);
  const [addressDialogOpen, setAddressDialogOpen] = React.useState(false);
  const [editingAddressId, setEditingAddressId] = React.useState<string | null>(null);
  const [addressForm, setAddressForm] = React.useState({
    label: 'Home',
    recipientName: '',
    phone: '',
    line1: '',
    line2: '',
    area: '',
    city: 'Accra',
    isDefault: false,
  });
  const [addressError, setAddressError] = React.useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deletePassword, setDeletePassword] = React.useState('');
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [actionBusy, setActionBusy] = React.useState(false);
  const [orderNotice, setOrderNotice] = React.useState<string | null>(null);
  const [notifPrefs, setNotifPrefs] = React.useState({
    orderUpdates: true,
    deliveryUpdates: true,
    promotionalOffers: false,
    newsletter: true,
  });
  const [notifSavedNotice, setNotifSavedNotice] = React.useState(false);
  const [securityModal, setSecurityModal] = React.useState<'mfa' | 'sessions' | null>(null);
  const [securityDetail, setSecurityDetail] = React.useState<string>('');
  const [securityLoading, setSecurityLoading] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem('brielle-notification-prefs');
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<typeof notifPrefs>;
          setNotifPrefs((prev) => ({ ...prev, ...parsed }));
        }
      } catch {
        // ignore invalid saved preferences
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const message = mapAuthErrorParam(params.get('error'));
    const authNoticeParam = params.get('auth_notice');
    const noticeMessage =
      authNoticeParam === 'linked'
        ? 'Social sign-in method connected to your existing BRIELLE account.'
        : authNoticeParam === 'welcome_back'
          ? 'Welcome back! Signed in to your existing BRIELLE account.'
          : authNoticeParam === 'welcome'
            ? 'Welcome to BRIELLE JUICI PRESS! Your customer account is ready.'
            : null;
    if (!message && !noticeMessage) return;
    const timer = window.setTimeout(() => {
      if (message) setAuthError(message);
      if (noticeMessage) setAuthNotice(noticeMessage);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    if (!isConfigured || !user) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    let active = true;

    void supabase
      .from('customer_addresses')
      .select('id, label, recipient_name, phone, address_line1, address_line2, area, city, is_default, created_at')
      .eq('user_id', user.id)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false })
      .then((result) => {
        if (!active || !result.data) return;
        setAddresses(
          result.data.map((row) => ({
            id: row.id,
            label: row.label,
            name: row.recipient_name,
            phone: row.phone,
            line1: row.address_line1,
            line2: row.address_line2 ?? '',
            area: row.area ?? '',
            city: row.city,
            isDefault: row.is_default,
            createdAt: row.created_at,
          }))
        );
      });

    return () => {
      active = false;
    };
  }, [isConfigured, user]);

  React.useEffect(() => {
    if (!isConfigured || !user) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    let active = true;

    void supabase
      .from('orders')
      .select('id, order_number, status, total, placed_at')
      .eq('customer_id', user.id)
      .order('placed_at', { ascending: false })
      .limit(20)
      .then((result) => {
        if (!active || !result.data) return;
        setOrders(
          result.data.map((row) => ({
            id: row.id,
            orderNumber: row.order_number,
            status: row.status,
            total: Number(row.total),
            createdAt: row.placed_at,
          }))
        );
      });

    return () => {
      active = false;
    };
  }, [isConfigured, user, revision]);

  const displayUser = user
    ? {
        name: user.name,
        email: user.email,
        phone: user.phone ?? '',
        avatar: user.avatar ?? null,
        joinDate: user.createdAt,
      }
    : {
        name: 'Guest',
        email: '',
        phone: '',
        avatar: null as string | null,
        joinDate: new Date().toISOString(),
      };

  const completedOrders = orders.filter((order) => order.status !== 'cancelled');
  const totalSpent = completedOrders.reduce((sum, order) => sum + order.total, 0);
  const averageOrder = completedOrders.length > 0 ? totalSpent / completedOrders.length : 0;

  const startEditingProfile = () => {
    setProfileName(displayUser.name);
    setProfilePhone(displayUser.phone);
    setAuthError(null);
    setEditingProfile(true);
  };

  const handleProfileSave = async () => {
    const cleanName = profileName.trim();
    if (!cleanName) {
      setAuthError('Full name is required.');
      return;
    }
    setActionBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const result = await updateProfile({ fullName: cleanName, phone: profilePhone.trim() });
      if (result.success) {
        setEditingProfile(false);
        setAuthNotice('Profile updated.');
      } else {
        setAuthError(result.error ?? 'Unable to update profile.');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handlePasswordChange = async () => {
    setPasswordError(null);
    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    const strength = evaluatePasswordStrength(newPassword, {
      email: user?.email,
      fullName: user?.name,
    });
    if (!strength.isCompliant) {
      setPasswordError(strength.failedRules[0] ?? 'Choose a stronger password.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase || !user?.email) {
        setPasswordError('Authentication service is unavailable.');
        return;
      }
      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (verifyErr) {
        setPasswordError('Current password is incorrect.');
        return;
      }

      const result = await updatePassword(newPassword);
      if (!result.success) {
        setPasswordError(result.error ?? 'Unable to update password.');
        return;
      }
      setPasswordDialogOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setAuthNotice('Password updated and other sessions signed out.');
    } finally {
      setPasswordBusy(false);
    }
  };

  const refreshAddresses = async () => {
    const response = await fetch('/api/account/addresses', { cache: 'no-store' });
    if (!response.ok) return;
    const payload = (await response.json()) as { addresses: Array<Record<string, unknown>> };
    setAddresses(
      payload.addresses.map((row) => ({
        id: String(row.id),
        label: String(row.label),
        name: String(row.recipient_name),
        phone: String(row.phone),
        line1: String(row.address_line1),
        line2: typeof row.address_line2 === 'string' ? row.address_line2 : '',
        area: typeof row.area === 'string' ? row.area : '',
        city: String(row.city),
        isDefault: Boolean(row.is_default),
        createdAt: String(row.created_at),
      }))
    );
  };

  const openAddressDialog = (address?: AccountAddress) => {
    setAddressError(null);
    setEditingAddressId(address?.id ?? null);
    setAddressForm({
      label: address?.label ?? 'Home',
      recipientName: address?.name ?? displayUser.name,
      phone: address?.phone ?? displayUser.phone,
      line1: address?.line1 ?? '',
      line2: address?.line2 ?? '',
      area: address?.area ?? '',
      city: address?.city ?? 'Accra',
      isDefault: address?.isDefault ?? false,
    });
    setAddressDialogOpen(true);
  };

  const saveAddress = async () => {
    setAddressError(null);
    if (!addressForm.recipientName.trim() || !addressForm.phone.trim() || !addressForm.line1.trim() || !addressForm.city.trim()) {
      setAddressError('Recipient name, phone, address line 1, and city are required.');
      return;
    }
    setActionBusy(true);
    try {
      const payload = {
        label: addressForm.label.trim() || 'Home',
        recipientName: addressForm.recipientName.trim(),
        phone: addressForm.phone.trim(),
        addressLine1: addressForm.line1.trim(),
        addressLine2: addressForm.line2.trim() || null,
        area: addressForm.area.trim() || null,
        city: addressForm.city.trim(),
        isDefault: addressForm.isDefault,
      };
      const response = await fetch('/api/account/addresses', {
        method: editingAddressId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingAddressId ? { id: editingAddressId, ...payload } : payload),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setAddressError(body.error || 'Unable to save address. Check the details and try again.');
        return;
      }
      setAddressDialogOpen(false);
      await refreshAddresses();
    } finally {
      setActionBusy(false);
    }
  };

  const setDefaultAddress = async (id: string) => {
    const response = await fetch('/api/account/addresses', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, isDefault: true }),
    });
    if (response.ok) await refreshAddresses();
  };

  const deleteAddress = async (id: string) => {
    const response = await fetch(`/api/account/addresses?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (response.ok) await refreshAddresses();
  };

  const deleteAccount = async () => {
    setDeleteError(null);
    if (!deletePassword) {
      setDeleteError('Please enter your password to confirm account deletion.');
      return;
    }
    setActionBusy(true);
    try {
      const response = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deletePassword, confirmation: 'DELETE' }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setDeleteError(body.error || 'Unable to delete account. Check your password and try again.');
        return;
      }
      await signOut();
      router.push('/');
    } finally {
      setActionBusy(false);
    }
  };

  const openSecurityModal = async (kind: 'mfa' | 'sessions') => {
    setSecurityModal(kind);
    if (kind === 'mfa') {
      setSecurityLoading(false);
      return;
    }
    setSecurityLoading(true);
    setSecurityDetail('');
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setSecurityDetail('Authentication service is not configured in this environment.');
        return;
      }
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) {
        setSecurityDetail('No active browser session found.');
      } else {
        const expires = data.session.expires_at
          ? new Date(data.session.expires_at * 1000).toLocaleString()
          : 'Active';
        setSecurityDetail(
          `Signed in as ${data.session.user.email ?? displayUser.email}. Current session expires: ${expires}. Use Sign Out below to revoke this session.`
        );
      }
    } finally {
      setSecurityLoading(false);
    }
  };

  const updateNotificationPreference = (key: keyof typeof notifPrefs, checked: boolean) => {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: checked };
      try {
        window.localStorage.setItem('brielle-notification-prefs', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    setNotifSavedNotice(true);
    window.setTimeout(() => setNotifSavedNotice(false), 2500);
  };

  if (isConfigured && isLoading) {
    return (
      <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
        <Navbar />
        <main aria-busy="true" className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-[calc(6.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white">My Account</h1>
            <p className="text-neutral-400 mt-1">Checking your session...</p>
          </div>
          <div className="skeleton-shimmer h-12 rounded-xl border border-white/8" />
          <div className="skeleton-shimmer h-64 rounded-2xl border border-white/8" />
        </main>
      </div>
    );
  }

  if (!isConfigured) {
    return (
      <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
        <Navbar />
        <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-[calc(6.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white">My Account</h1>
            <p className="text-neutral-400 mt-1">Manage your profile and preferences</p>
          </div>
          <Card className="border-white/10 bg-[#0b0b0b]">
            <CardContent className="p-6 space-y-3 text-sm text-neutral-300">
              {authError && <p className="text-red-300">{authError}</p>}
              <p>Customer authentication services are currently unavailable in this environment.</p>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  if (isConfigured && !isLoading && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
        <Navbar />
        <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-[calc(6.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white">My Account</h1>
              <p className="text-neutral-400 mt-1">Manage your profile and preferences</p>
            </div>
          </div>

          <Reveal variant="up">
            <div data-tour="account-auth-card" className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-[#08110b]/90 p-5 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-400">
                  Quick Social Sign In
                </p>
                <SocialAuthButtons redirectTo="/account" compact />
              </div>
              <CustomerAuthForm defaultRedirect="/account" initialError={authError} />
            </div>
          </Reveal>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050508] text-white selection:bg-white selection:text-black">
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-[calc(6.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white">My Account</h1>
          <p className="text-neutral-400 mt-1">Manage your profile and preferences</p>
        </div>
      </div>

      {authNotice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[#84cc16]/30 bg-[#0b1f10]/85 px-4 py-3 text-xs text-white"
        >
          {authNotice}
        </div>
      )}

      <Reveal variant="up">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList
          data-tour="account-tabs"
          className="grid h-auto w-full grid-cols-2 gap-1 p-1 sm:grid-cols-4 sm:gap-0"
        >
          <TabsTrigger value="profile" className="flex items-center gap-2">
            <User className="h-4 w-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="addresses" className="flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            Addresses
          </TabsTrigger>
          <TabsTrigger value="orders" className="flex items-center gap-2">
            <span className="relative inline-flex">
              <ShoppingBag className="h-4 w-4" />
              {summary.active > 0 && (
                <span
                  key={summary.active}
                  className="animate-badge-pop absolute -right-2 -top-2 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-white px-1 text-[9px] font-bold text-black"
                >
                  {summary.active > 9 ? '9+' : summary.active}
                </span>
              )}
            </span>
            Orders
          </TabsTrigger>
          <TabsTrigger value="settings" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6 animate-rise">
          <Card data-tour="account-profile-card">
            <CardHeader className="pb-3">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <Avatar className="h-20 w-20 sm:h-24 sm:w-24">
                  {displayUser.avatar && <AvatarImage src={displayUser.avatar} alt={displayUser.name} />}
                  <AvatarFallback className="text-2xl font-bold">{displayUser.name.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 w-full flex-1">
                  <h2 className="truncate text-2xl font-bold text-white">{displayUser.name}</h2>
                  <p className="truncate text-neutral-400">{displayUser.email}</p>
                  <p className="text-sm text-neutral-400 mt-1">Member since {formatDate(displayUser.joinDate)}</p>
                </div>
                {isConfigured && (
                  <Button
                    variant="outline"
                    size="sm"
                    state={
                      editingProfile
                        ? actionBusy
                          ? 'loading'
                          : authError
                            ? 'error'
                            : 'idle'
                        : authNotice
                          ? 'success'
                          : 'idle'
                    }
                    loadingLabel="Saving..."
                    disabled={actionBusy}
                    onClick={editingProfile ? handleProfileSave : startEditingProfile}
                  >
                    {!actionBusy && (!authNotice || editingProfile) && <Edit className="h-4 w-4" />}
                    <span>{editingProfile ? 'Save Profile' : 'Edit Profile'}</span>
                  </Button>
                )}
                {!isConfigured && (
                  <Button variant="outline" size="sm" disabled title="Sign-in backend required">
                    <Edit className="h-4 w-4 mr-2" />
                    Edit Profile
                  </Button>
                )}
              </div>
            </CardHeader>
            <Separator />
            <CardContent className="space-y-4 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  {editingProfile && isConfigured ? (
                    <Input value={profileName} onChange={(event) => setProfileName(event.target.value)} />
                  ) : (
                    <Input defaultValue={displayUser.name} disabled />
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input type="email" defaultValue={displayUser.email} disabled />
                </div>
                <div className="space-y-2">
                  <Label>Phone Number</Label>
                  {editingProfile && isConfigured ? (
                    <Input value={profilePhone} onChange={(event) => setProfilePhone(event.target.value)} />
                  ) : (
                    <Input defaultValue={displayUser.phone} disabled />
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Member Since</Label>
                  <Input defaultValue={formatDate(displayUser.joinDate)} disabled />
                </div>
              </div>
              <Separator className="my-4" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-white/5 rounded-xl text-center transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/10">
                  <p className="text-3xl font-bold text-white">{summary.total}</p>
                  <p className="text-sm text-neutral-400">Total Orders</p>
                </div>
                <div className="p-4 bg-white/5 rounded-xl text-center transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/10">
                  <p className="text-3xl font-bold text-white">{formatCurrency(totalSpent)}</p>
                  <p className="text-sm text-neutral-400">Total Spent</p>
                </div>
                <div className="p-4 bg-white/5 rounded-xl text-center transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/10">
                  <p className="text-3xl font-bold text-white">{formatCurrency(averageOrder)}</p>
                  <p className="text-sm text-neutral-400">Avg Order Value</p>
                </div>
              </div>
              {authError && <p className="text-sm text-neutral-300">{authError}</p>}
              {authNotice && <p className="text-sm text-white">{authNotice}</p>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="addresses" className="space-y-6 animate-rise">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Saved Addresses</h2>
            <Button variant="lime" size="sm" onClick={() => openAddressDialog()}>
              <Plus className="h-4 w-4 mr-2" />
              Add Address
            </Button>
          </div>
          <div className="space-y-4">
            {addresses.length === 0 && (
              <Card>
                <CardContent className="p-6 text-sm text-neutral-400">No saved addresses yet.</CardContent>
              </Card>
            )}
            {addresses.map((address) => (
              <Card key={address.id} className="relative transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md">
                <CardContent className="p-4 sm:p-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                      <div className="shrink-0 p-3 bg-white/10 rounded-lg">
                        <MapPin className="h-5 w-5 text-white" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-white break-words">{address.name}</p>
                          {address.isDefault && <Badge variant="success" className="text-xs">Default</Badge>}
                          <Badge variant="outline" className="text-xs capitalize">{address.label}</Badge>
                        </div>
                        <p className="text-sm text-neutral-400 mt-1 break-words">{address.line1}{address.line2 ? `, ${address.line2}` : ''}</p>
                        <p className="text-sm text-neutral-400 break-words">{address.area}, {address.city}</p>
                        <p className="text-sm text-neutral-400">{address.phone}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-2">
                      <Button variant="ghost" size="icon" aria-label={`Edit ${address.label} address`} onClick={() => openAddressDialog(address)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      {!address.isDefault && (
                        <Button variant="ghost" size="icon" aria-label={`Set ${address.label} as default address`} className="text-white hover:bg-white/10" onClick={() => void setDefaultAddress(address.id)}>
                          <Star className="h-4 w-4" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" aria-label={`Delete ${address.label} address`} className="text-neutral-400 hover:bg-white/10" onClick={() => void deleteAddress(address.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="orders" className="space-y-6 animate-rise">
          <OrderStatusSummary summary={summary} />
          {orderNotice && (
            <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs text-white">
              {orderNotice}
            </div>
          )}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Order History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="space-y-4 p-4">
                {orders.length === 0 && <p className="text-sm text-neutral-400">No orders yet.</p>}
                {orders.map((order) => (
                  <div key={order.id} className="flex flex-col gap-3 p-4 border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                      <div className="shrink-0 p-2 bg-white/10 rounded-lg">
                        <Package className="h-5 w-5 text-neutral-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="break-all font-mono font-medium text-white">{order.orderNumber}</p>
                        <p className="text-sm text-neutral-400">{formatDateTime(order.createdAt)}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-3">
                      <Badge variant="outline" className={statusColors[order.status as keyof typeof statusColors]}>
                        {order.status.replace('_', ' ')}
                      </Badge>
                      <p className="font-semibold text-lg">{formatCurrency(order.total)}</p>
                      {['pending', 'confirmed', 'processing', 'preparing'].includes(order.status) && (
                        <CancelOrderButton
                          orderId={order.orderNumber}
                          onCancelled={() => {
                            setOrders((current) =>
                              current.map((item) =>
                                item.id === order.id ? { ...item, status: 'cancelled' } : item
                              )
                            );
                            setOrderNotice(`Order #${order.orderNumber} was cancelled.`);
                            void refreshSummary().catch(() => undefined);
                          }}
                        />
                      )}
                      <Button variant="ghost" size="icon" asChild>
                        <Link href={`/orders/${order.orderNumber}`} aria-label={`View order ${order.orderNumber}`}>
                          <ChevronRight className="h-5 w-5" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6 animate-rise">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Bell className="h-5 w-5 text-neutral-400" />
                Notifications
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {([
                { key: 'orderUpdates', label: 'Order Updates', description: 'Get notified about order status changes' },
                { key: 'deliveryUpdates', label: 'Delivery Updates', description: 'Real-time delivery tracking notifications' },
                { key: 'promotionalOffers', label: 'Promotional Offers', description: 'Special deals and new product launches' },
                { key: 'newsletter', label: 'Newsletter', description: 'Weekly wellness tips and recipes' },
              ] as const).map((notification) => (
                <div key={notification.key} className="flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{notification.label}</p>
                    <p className="text-sm text-neutral-400">{notification.description}</p>
                  </div>
                  <label className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center">
                    <input
                      type="checkbox"
                      checked={notifPrefs[notification.key]}
                      onChange={(e) => updateNotificationPreference(notification.key, e.target.checked)}
                      aria-label={notification.label}
                      className="h-5 w-5 rounded border-white/15 text-white focus:ring-neutral-400"
                    />
                  </label>
                </div>
              ))}
              <p className="text-xs text-neutral-500">
                {notifSavedNotice
                  ? 'Notification preferences saved on this device.'
                  : 'Preferences are stored locally on this device; email/SMS dispatch requires notification gateway integration.'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Shield className="h-5 w-5 text-neutral-400" />
                Security
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {isConfigured && <ConnectedAccountsCard />}
              <Button variant="outline" className="w-full justify-start gap-3" onClick={() => setPasswordDialogOpen(true)}>
                <Lock className="h-4 w-4" />
                Change Password
              </Button>
              <Button variant="outline" className="w-full justify-start gap-3" onClick={() => void openSecurityModal('mfa')}>
                <Shield className="h-4 w-4" />
                Two-Factor Authentication
              </Button>
              <Button variant="outline" className="w-full justify-start gap-3" onClick={() => void openSecurityModal('sessions')}>
                <User className="h-4 w-4" />
                Manage Sessions
              </Button>
            </CardContent>
          </Card>

          <Card className="border-white/8">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2 text-white">
                <LogOut className="h-5 w-5" />
                Danger Zone
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Button variant="destructive" className="w-full justify-start gap-3" onClick={() => void signOut()}>
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
              <p className="text-sm text-neutral-400 mt-2">You will be signed out of all devices.</p>
              {isConfigured && (
                <Button variant="destructive" className="w-full justify-start gap-3 mt-3" onClick={() => setDeleteDialogOpen(true)}>
                  <Trash2 className="h-4 w-4" />
                  Delete Account
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </Reveal>

      <Dialog open={addressDialogOpen} onOpenChange={setAddressDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingAddressId ? 'Edit Address' : 'Add Address'}</DialogTitle>
            <DialogDescription>Saved addresses are private to your account.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="addressLabel">Label</Label>
              <Input id="addressLabel" value={addressForm.label} onChange={(event) => setAddressForm({ ...addressForm, label: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="addressRecipient">Recipient</Label>
              <Input id="addressRecipient" value={addressForm.recipientName} onChange={(event) => setAddressForm({ ...addressForm, recipientName: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="addressPhone">Phone</Label>
              <Input id="addressPhone" value={addressForm.phone} onChange={(event) => setAddressForm({ ...addressForm, phone: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="addressCity">City</Label>
              <Input id="addressCity" value={addressForm.city} onChange={(event) => setAddressForm({ ...addressForm, city: event.target.value })} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="addressLine1">Address Line 1</Label>
              <Input id="addressLine1" value={addressForm.line1} onChange={(event) => setAddressForm({ ...addressForm, line1: event.target.value })} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="addressLine2">Address Line 2</Label>
              <Input id="addressLine2" value={addressForm.line2} onChange={(event) => setAddressForm({ ...addressForm, line2: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="addressArea">Area</Label>
              <Input id="addressArea" value={addressForm.area} onChange={(event) => setAddressForm({ ...addressForm, area: event.target.value })} />
            </div>
            <label className="flex min-h-[44px] items-center gap-3 text-sm text-neutral-300 sm:self-end sm:pb-1">
              <input type="checkbox" checked={addressForm.isDefault} onChange={(event) => setAddressForm({ ...addressForm, isDefault: event.target.checked })} className="h-5 w-5" />
              Set as default
            </label>
          </div>
          {addressError && <p className="text-sm text-neutral-300">{addressError}</p>}
          <DialogFooter>
            <Button variant="outline" disabled={actionBusy} onClick={() => setAddressDialogOpen(false)}>Cancel</Button>
            <Button
              variant="lime"
              state={actionBusy ? 'loading' : addressError ? 'error' : 'idle'}
              loadingLabel="Saving Address..."
              disabled={actionBusy}
              onClick={() => void saveAddress()}
            >
              Save Address
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Account</DialogTitle>
            <DialogDescription>
              Your order and payment records are retained for legal and accounting purposes with your identity detached.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <PasswordField
              id="deletePassword"
              label="Confirm with your password"
              value={deletePassword}
              onChange={setDeletePassword}
              autoComplete="current-password"
              disabled={actionBusy}
            />
            {deleteError && <p className="text-sm text-red-300">{deleteError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={actionBusy} onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              state={actionBusy ? 'loading' : deleteError ? 'error' : 'idle'}
              loadingLabel="Deleting Account..."
              disabled={actionBusy}
              onClick={() => void deleteAccount()}
            >
              Delete Account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={passwordDialogOpen} onOpenChange={(open) => { setPasswordDialogOpen(open); if (!open) { setPasswordError(null); setCurrentPassword(''); setNewPassword(''); setConfirmNewPassword(''); } }}>
        <DialogContent className="border-white/10 bg-[#0b0b0b] text-white">
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>
              Confirm your current password and choose a strong new password. Other active sessions will be signed out.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <PasswordField
              id="currentPassword"
              label="Current Password"
              value={currentPassword}
              onChange={setCurrentPassword}
              autoComplete="current-password"
              disabled={passwordBusy}
            />
            <PasswordField
              id="newPassword"
              label="New Password"
              value={newPassword}
              onChange={setNewPassword}
              autoComplete="new-password"
              disabled={passwordBusy}
              allowGenerate
              onGenerate={(generated) => setConfirmNewPassword(generated)}
              showStrength
              showRequirements
              strengthContext={{ email: user?.email, fullName: user?.name }}
            />
            <PasswordField
              id="confirmNewPassword"
              label="Confirm New Password"
              value={confirmNewPassword}
              onChange={setConfirmNewPassword}
              autoComplete="new-password"
              disabled={passwordBusy}
            />
            {confirmNewPassword.length > 0 && newPassword !== confirmNewPassword && (
              <p className="text-xs text-red-300">Passwords do not match.</p>
            )}
            {passwordError && <p className="text-xs text-red-300">{passwordError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={passwordBusy} onClick={() => setPasswordDialogOpen(false)}>Cancel</Button>
            <Button
              variant="lime"
              state={passwordBusy ? 'loading' : passwordError ? 'error' : 'idle'}
              loadingLabel="Saving..."
              disabled={passwordBusy}
              onClick={() => void handlePasswordChange()}
            >
              Save Password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={securityModal !== null} onOpenChange={(open) => !open && setSecurityModal(null)}>
        <DialogContent className="border-white/10 bg-[#0b0b0b] text-white">
          <DialogHeader>
            <DialogTitle>
              {securityModal === 'mfa' ? 'Two-Factor Authentication' : 'Manage Sessions'}
            </DialogTitle>
            {securityModal === 'sessions' && (
              <DialogDescription>
                {securityLoading ? 'Checking security status...' : securityDetail}
              </DialogDescription>
            )}
            {securityModal === 'mfa' && (
              <DialogDescription>
                Protect your account with a 6-digit authenticator app code on sign-in.
              </DialogDescription>
            )}
          </DialogHeader>
          {securityModal === 'mfa' && <MfaEnrollmentCard />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSecurityModal(null)}>Close</Button>
            {securityModal === 'sessions' && (
              <Button variant="destructive" onClick={() => { setSecurityModal(null); void signOut(); }}>
                Sign Out Current Session
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </main>
    </div>
  );
}

const Lock = ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
  <svg className={className} {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);
