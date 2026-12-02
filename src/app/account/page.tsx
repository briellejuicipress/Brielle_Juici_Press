'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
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
import { useAuth } from '@/lib/auth/auth-context';
import { useCustomerOrderSummary } from '@/hooks/use-customer-order-summary';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { safeRedirectPath } from '@/lib/auth/safe-redirect';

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

const demoUser = {
  name: 'Kwame Asante',
  email: 'kwame@email.com',
  phone: '+233 24 123 4567',
  avatar: null as string | null,
  joinDate: '2023-06-15',
};

const demoAddresses: AccountAddress[] = [
  { id: '1', label: 'Home', name: 'Kwame Asante', phone: '+233 24 123 4567', line1: '123 Oxford Street', line2: '', area: 'Osu', city: 'Accra', isDefault: true, createdAt: '2023-06-15T00:00:00' },
  { id: '2', label: 'Work', name: 'Kwame Asante', phone: '+233 24 123 4567', line1: '456 Independence Avenue', line2: 'Floor 3', area: 'Ridge', city: 'Accra', isDefault: false, createdAt: '2023-08-20T00:00:00' },
];

const demoOrders: AccountOrder[] = [
  { id: '1', orderNumber: 'BRL-001234', status: 'preparing', total: 80, createdAt: '2024-01-15T10:30:00' },
  { id: '2', orderNumber: 'BRL-001233', status: 'confirmed', total: 148, createdAt: '2024-01-14T15:20:00' },
  { id: '3', orderNumber: 'BRL-001232', status: 'delivered', total: 40, createdAt: '2024-01-13T10:00:00' },
];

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

type AuthMode = 'signin' | 'register' | 'reset';

export default function AccountPage() {
  const router = useRouter();
  const { user, isAuthenticated, isConfigured, isLoading, signIn, signUp, signOut, resetPassword, updatePassword, updateProfile } = useAuth();
  const { summary, revision } = useCustomerOrderSummary();
  const [activeTab, setActiveTab] = React.useState('profile');
  const [authMode, setAuthMode] = React.useState<AuthMode>('signin');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [fullName, setFullName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [authNotice, setAuthNotice] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [editingProfile, setEditingProfile] = React.useState(false);
  const [profileName, setProfileName] = React.useState('');
  const [profilePhone, setProfilePhone] = React.useState('');
  const [passwordDialogOpen, setPasswordDialogOpen] = React.useState(false);
  const [newPassword, setNewPassword] = React.useState('');
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  const [addresses, setAddresses] = React.useState<AccountAddress[]>(isConfigured ? [] : demoAddresses);
  const [orders, setOrders] = React.useState<AccountOrder[]>(isConfigured ? [] : demoOrders);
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

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const message =
      params.get('error') === 'forbidden'
        ? 'Your account does not have permission to access the admin area.'
        : params.get('error') === 'auth_callback'
          ? 'We could not complete that authentication link. Please try again.'
          : null;
    if (!message) return;
    const timer = window.setTimeout(() => setAuthError(message), 0);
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

  const displayUser = isConfigured && user
    ? {
        name: user.name,
        email: user.email,
        phone: user.phone ?? '',
        avatar: user.avatar ?? null,
        joinDate: user.createdAt,
      }
    : demoUser;

  const totalSpent = orders.reduce((sum, order) => sum + order.total, 0);
  const averageOrder = orders.length > 0 ? totalSpent / orders.length : 0;

  const handleAuthSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setSubmitting(true);

    try {
      if (authMode === 'signin') {
        const result = await signIn(email.trim(), password);
        if (!result.success) {
          setAuthError(result.error ?? 'Unable to sign in.');
          return;
        }
        const params = new URLSearchParams(window.location.search);
        const next = safeRedirectPath(params.get('next'));
        if (next !== '/account' || params.has('next')) router.push(next);
        return;
      }

      if (authMode === 'register') {
        const result = await signUp({ email: email.trim(), password, fullName: fullName.trim(), phone: phone.trim() || undefined });
        if (!result.success) {
          setAuthError(result.error ?? 'Unable to create account.');
          return;
        }
        if (result.requiresVerification) {
          setAuthNotice('Account created. Check your email to confirm your address before signing in.');
          setAuthMode('signin');
        }
        return;
      }

      const result = await resetPassword(email.trim());
      if (!result.success) {
        setAuthError(result.error ?? 'Unable to send reset email.');
        return;
      }
      setAuthNotice('Password reset link sent. Check your inbox.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEditingProfile = () => {
    setProfileName(displayUser.name);
    setProfilePhone(displayUser.phone);
    setAuthError(null);
    setEditingProfile(true);
  };

  const handleProfileSave = async () => {
    const result = await updateProfile({ fullName: profileName.trim(), phone: profilePhone.trim() });
    if (result.success) {
      setEditingProfile(false);
      setAuthNotice(null);
    } else {
      setAuthError(result.error ?? 'Unable to update profile.');
    }
  };

  const handlePasswordChange = async () => {
    setPasswordError(null);
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      return;
    }
    const result = await updatePassword(newPassword);
    if (!result.success) {
      setPasswordError(result.error ?? 'Unable to update password.');
      return;
    }
    setPasswordDialogOpen(false);
    setNewPassword('');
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
        setAddressError('Unable to save address. Check the details and try again.');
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
    setActionBusy(true);
    try {
      const response = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deletePassword, confirmation: 'DELETE' }),
      });
      if (!response.ok) {
        setDeleteError('Unable to delete account. Check your password and try again.');
        return;
      }
      await signOut();
      router.push('/');
    } finally {
      setActionBusy(false);
    }
  };

  if (isConfigured && isLoading) {
    return (
      <div className="h-full overflow-y-auto space-y-6 pb-8 max-w-4xl mx-auto bg-[#050508] text-white">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white">My Account</h1>
          <p className="text-neutral-400 mt-1">Checking your session...</p>
        </div>
      </div>
    );
  }

  if (isConfigured && !isLoading && !isAuthenticated) {
    return (
      <div className="h-full overflow-y-auto space-y-6 pb-8 max-w-4xl mx-auto bg-[#050508] text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white">My Account</h1>
            <p className="text-neutral-400 mt-1">Manage your profile and preferences</p>
          </div>
        </div>

        <Reveal variant="up">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">
                {authMode === 'signin' ? 'Sign In' : authMode === 'register' ? 'Create Account' : 'Reset Password'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authMode === 'register' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="fullName">Full Name</Label>
                      <Input id="fullName" value={fullName} onChange={(event) => setFullName(event.target.value)} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input id="phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
                    </div>
                  </>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
                </div>

                {authMode !== 'reset' && (
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} />
                  </div>
                )}

                {authError && <p className="text-sm text-neutral-300">{authError}</p>}
                {authNotice && <p className="text-sm text-neutral-300">{authNotice}</p>}

                <Button type="submit" variant="lime" className="w-full" disabled={submitting}>
                  {submitting
                    ? 'Please wait...'
                    : authMode === 'signin'
                      ? 'Sign In'
                      : authMode === 'register'
                        ? 'Create Account'
                        : 'Send Reset Link'}
                </Button>

                <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-400">
                  {authMode !== 'signin' && (
                    <button type="button" className="underline-offset-4 hover:text-white hover:underline" onClick={() => { setAuthMode('signin'); setAuthError(null); setAuthNotice(null); }}>
                      Sign in instead
                    </button>
                  )}
                  {authMode !== 'register' && (
                    <button type="button" className="underline-offset-4 hover:text-white hover:underline" onClick={() => { setAuthMode('register'); setAuthError(null); setAuthNotice(null); }}>
                      Create an account
                    </button>
                  )}
                  {authMode !== 'reset' && (
                    <button type="button" className="underline-offset-4 hover:text-white hover:underline" onClick={() => { setAuthMode('reset'); setAuthError(null); setAuthNotice(null); }}>
                      Forgot password?
                    </button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        </Reveal>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto space-y-6 pb-8 max-w-4xl mx-auto bg-[#050508] text-white">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white">My Account</h1>
          <p className="text-neutral-400 mt-1">Manage your profile and preferences</p>
        </div>
      </div>

      <Reveal variant="up">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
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
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-4">
                <Avatar className="h-24 w-24">
                  {displayUser.avatar && <AvatarImage src={displayUser.avatar} alt={displayUser.name} />}
                  <AvatarFallback className="text-2xl font-bold">{displayUser.name.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h2 className="text-2xl font-bold text-white">{displayUser.name}</h2>
                  <p className="text-neutral-400">{displayUser.email}</p>
                  <p className="text-sm text-neutral-400 mt-1">Member since {formatDate(displayUser.joinDate)}</p>
                </div>
                {isConfigured && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={editingProfile ? handleProfileSave : startEditingProfile}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    {editingProfile ? 'Save Profile' : 'Edit Profile'}
                  </Button>
                )}
                {!isConfigured && (
                  <Button variant="outline" size="sm">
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
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-lg">
                        <MapPin className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-white">{address.name}</p>
                          {address.isDefault && <Badge variant="success" className="text-xs">Default</Badge>}
                          <Badge variant="outline" className="text-xs capitalize">{address.label}</Badge>
                        </div>
                        <p className="text-sm text-neutral-400 mt-1">{address.line1}{address.line2 ? `, ${address.line2}` : ''}</p>
                        <p className="text-sm text-neutral-400">{address.area}, {address.city}</p>
                        <p className="text-sm text-neutral-400">{address.phone}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" onClick={() => openAddressDialog(address)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      {!address.isDefault && (
                        <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={() => void setDefaultAddress(address.id)}>
                          <Star className="h-4 w-4" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="text-neutral-400 hover:bg-white/10" onClick={() => void deleteAddress(address.id)}>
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
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Order History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="space-y-4 p-4">
                {orders.length === 0 && <p className="text-sm text-neutral-400">No orders yet.</p>}
                {orders.map((order) => (
                  <div key={order.id} className="flex items-center justify-between p-4 border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="p-2 bg-white/10 rounded-lg">
                        <Package className="h-5 w-5 text-neutral-400" />
                      </div>
                      <div>
                        <p className="font-mono font-medium text-white">{order.orderNumber}</p>
                        <p className="text-sm text-neutral-400">{formatDateTime(order.createdAt)}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-3">
                      <Badge variant="outline" className={statusColors[order.status as keyof typeof statusColors]}>
                        {order.status.replace('_', ' ')}
                      </Badge>
                      <p className="font-semibold text-lg">{formatCurrency(order.total)}</p>
                      {['pending', 'confirmed', 'processing', 'preparing'].includes(order.status) && (
                        <CancelOrderButton
                          orderId={order.orderNumber}
                          onCancelled={() =>
                            setOrders((current) =>
                              current.map((item) =>
                                item.id === order.id ? { ...item, status: 'cancelled' } : item
                              )
                            )
                          }
                        />
                      )}
                      <Button variant="ghost" size="icon" asChild>
                        <a href={`/orders/${order.orderNumber}`}>
                          <ChevronRight className="h-5 w-5" />
                        </a>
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
              {[
                { label: 'Order Updates', description: 'Get notified about order status changes', enabled: true },
                { label: 'Delivery Updates', description: 'Real-time delivery tracking notifications', enabled: true },
                { label: 'Promotional Offers', description: 'Special deals and new product launches', enabled: false },
                { label: 'Newsletter', description: 'Weekly wellness tips and recipes', enabled: true },
              ].map((notification, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{notification.label}</p>
                    <p className="text-sm text-neutral-400">{notification.description}</p>
                  </div>
                  <input
                    type="checkbox"
                    defaultChecked={notification.enabled}
                    className="h-5 w-5 rounded border-white/15 text-white focus:ring-neutral-400"
                  />
                </div>
              ))}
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
              <Button variant="outline" className="w-full justify-start gap-3" onClick={() => setPasswordDialogOpen(true)}>
                <Lock className="h-4 w-4" />
                Change Password
              </Button>
              <Button variant="outline" className="w-full justify-start gap-3">
                <Shield className="h-4 w-4" />
                Two-Factor Authentication
              </Button>
              <Button variant="outline" className="w-full justify-start gap-3">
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
            <label className="flex items-center gap-3 text-sm text-neutral-300 self-end pb-2">
              <input type="checkbox" checked={addressForm.isDefault} onChange={(event) => setAddressForm({ ...addressForm, isDefault: event.target.checked })} className="h-4 w-4" />
              Set as default
            </label>
          </div>
          {addressError && <p className="text-sm text-neutral-300">{addressError}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddressDialogOpen(false)}>Cancel</Button>
            <Button variant="lime" disabled={actionBusy} onClick={() => void saveAddress()}>Save Address</Button>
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
            <Label htmlFor="deletePassword">Confirm with your password</Label>
            <Input id="deletePassword" type="password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} />
            {deleteError && <p className="text-sm text-neutral-300">{deleteError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
            <Button variant="destructive" disabled={actionBusy} onClick={() => void deleteAccount()}>Delete Account</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>Enter a new password for your account.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="newPassword">New Password</Label>
            <Input id="newPassword" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} />
            {passwordError && <p className="text-sm text-neutral-300">{passwordError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPasswordDialogOpen(false)}>Cancel</Button>
            <Button variant="lime" onClick={() => void handlePasswordChange()}>Save Password</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const Lock = ({ className, ...props }: React.SVGProps<SVGSVGElement>) => (
  <svg className={className} {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);
