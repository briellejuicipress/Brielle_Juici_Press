'use client';

import * as React from 'react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { formatDateTime } from '@/lib/utils';
import { useAnalyticsData } from '@/hooks/use-analytics-data';
import { Search, Filter, ChevronDown, MoreHorizontal, Truck, MapPin, User, Clock, CheckCircle, Package, Download, Plus } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminErrorBanner, AdminTableSkeletonRows } from '@/components/analytics/AdminChartPrimitives';

type DeliveryItem = {
  id?: string;
  orderNumber?: string;
  customer?: string;
  phone?: string;
  address?: string;
  status?: string;
  driver?: string | null;
  eta?: string | null;
  placedAt?: string | null;
  deliveredAt?: string | null;
};

type DriverItem = {
  id?: string;
  name?: string;
  phone?: string;
  vehicle?: string;
  total?: number;
  delivered?: number;
  successRate?: number;
  rating?: number;
};

type TimelineEntry = {
  id?: string;
  status?: string;
  title?: string;
  label?: string;
  at?: string;
  timestamp?: string;
  occurredAt?: string;
  time?: string;
  completed?: boolean;
  current?: boolean;
};

type DeliveryResponse = {
  kpis?: {
    total?: number;
    delivered?: number;
    inTransit?: number;
    pending?: number;
    failed?: number;
    successRate?: number;
    averageDeliveryHours?: number;
  };
  items?: DeliveryItem[];
  drivers?: DriverItem[];
  timeline?: TimelineEntry[];
};

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

const statusColors: Record<string, string> = {
  pending: 'bg-white/5 text-neutral-400 border border-white/10',
  assigned: 'bg-white/10 text-neutral-200 border border-white/15',
  picked_up: 'bg-white/10 text-white border border-white/15',
  in_transit: 'bg-white/15 text-white border border-white/20',
  delivered: 'bg-white text-black border border-white',
  failed: 'bg-transparent text-neutral-500 border border-white/15',
};

const statusLabels: Record<string, string> = {
  pending: 'Pending Assignment',
  assigned: 'Driver Assigned',
  picked_up: 'Picked Up',
  in_transit: 'In Transit',
  delivered: 'Delivered',
  failed: 'Failed',
};

export default function AdminDeliveryPage() {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [activeTab, setActiveTab] = React.useState('deliveries');
  const [selectedDelivery, setSelectedDelivery] = React.useState<DeliveryItem | null>(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editStatus, setEditStatus] = React.useState<string>('pending');
  const [editDriverId, setEditDriverId] = React.useState<string>('');
  const [editNote, setEditNote] = React.useState('');
  const [savingDelivery, setSavingDelivery] = React.useState(false);
  const [deliveryFeedback, setDeliveryFeedback] = React.useState<string | null>(null);

  const { data, error, loading, refresh } = useAnalyticsData<DeliveryResponse>(
    '/api/admin/analytics/delivery?preset=7d'
  );

  const deliveries = data?.items ?? [];
  const drivers = React.useMemo(() => data?.drivers ?? [], [data?.drivers]);
  const kpis: NonNullable<DeliveryResponse['kpis']> = data?.kpis ?? {};

  const filteredDeliveries = deliveries.filter((d) => {
    const matchesSearch =
      String(d.orderNumber ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(d.customer ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(d.driver ?? '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || String(d.status ?? '') === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activeDeliveries = toNumber(kpis.inTransit);
  const pendingDeliveries = toNumber(kpis.pending);
  const completedToday = toNumber(kpis.delivered);
  const avgDeliveryTime = kpis.averageDeliveryHours == null ? null : Math.round(toNumber(kpis.averageDeliveryHours) * 60);

  const timelineSteps = React.useMemo(() => {
    if (!selectedDelivery) return [];
    const status = String(selectedDelivery.status ?? 'pending');
    const orderIdx = ['pending', 'assigned', 'picked_up', 'in_transit', 'delivered'].indexOf(status);
    return [
      { status: 'Order Placed', time: selectedDelivery.placedAt ?? '', completed: true, current: status === 'pending' },
      { status: 'Driver Assigned', time: '', completed: orderIdx >= 2, current: status === 'assigned' },
      { status: 'Picked Up & In Transit', time: '', completed: orderIdx >= 4, current: status === 'picked_up' || status === 'in_transit' },
      {
        status: status === 'failed' ? 'Delivery Attempt Failed' : 'Delivered',
        time: selectedDelivery.deliveredAt ?? '',
        completed: status === 'delivered',
        current: status === 'failed',
      },
    ];
  }, [selectedDelivery]);

  const assignedDriver = React.useMemo(
    () => (selectedDelivery?.driver ? drivers.find((d) => d.name === selectedDelivery.driver) ?? null : null),
    [selectedDelivery, drivers]
  );

  const openDetail = (delivery: DeliveryItem) => {
    if (!delivery.id) return;
    setSelectedDelivery(delivery);
    setEditStatus(delivery.status || 'pending');
    const matchedDriver = delivery.driver ? drivers.find((d) => d.name === delivery.driver) : undefined;
    setEditDriverId(matchedDriver?.id ?? '');
    setEditNote('');
    setDeliveryFeedback(null);
    setSheetOpen(true);
  };

  const saveDeliveryUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDelivery?.id) return;
    setSavingDelivery(true);
    setDeliveryFeedback(null);
    try {
      const payload: { status: string; driverId?: string; note?: string } = {
        status: editStatus,
      };
      if (editDriverId) payload.driverId = editDriverId;
      if (editNote.trim()) payload.note = editNote.trim();
      const response = await fetch(`/api/admin/delivery/${encodeURIComponent(selectedDelivery.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? 'Unable to update delivery');
      setDeliveryFeedback('Delivery updated.');
      refresh();
      setSheetOpen(false);
    } catch (err) {
      setDeliveryFeedback(err instanceof Error ? err.message : 'Unable to update delivery');
    } finally {
      setSavingDelivery(false);
    }
  };

  const exportCsv = () => {
    const header = ['Order', 'Customer', 'Phone', 'Address', 'Driver', 'Status', 'ETA'];
    const rows = filteredDeliveries.map((delivery) => [
      delivery.orderNumber ?? '',
      delivery.customer ?? '',
      delivery.phone ?? '',
      delivery.address ?? '',
      delivery.driver ?? '',
      delivery.status ?? '',
      delivery.eta ?? '',
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'deliveries.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const assignDriver = () => {
    const target = deliveries.find((delivery) => delivery.status === 'pending') ?? deliveries[0];
    if (target) openDetail(target);
    else setDeliveryFeedback('No deliveries awaiting assignment.');
  };

  const errorLine = error ? <AdminErrorBanner message={error} onRetry={refresh} /> : null;

  return (
    <AdminPageShell placeholder="Search orders, customers, drivers..." onSearch={setSearchQuery}>
      <main data-lenis-prevent="true" className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 sm:space-y-6 scrollbar-hide bg-[#050508] text-white">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white">Delivery Operations</h1>
          <p className="text-neutral-400 mt-1">Manage and track deliveries in real-time</p>
        </div>
        <div data-tour="admin-delivery-actions" className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button variant="lime" size="sm" onClick={assignDriver}>
            <Plus className="h-4 w-4 mr-2" />
            Assign Driver
          </Button>
        </div>
      </div>
      {errorLine}
      {deliveryFeedback && !sheetOpen && <p className="text-xs text-white break-words">{deliveryFeedback}</p>}

      <div data-tour="admin-delivery-kpis" className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-neutral-400">Active Deliveries</p>
                <p className="text-2xl sm:text-3xl font-bold text-white">{loading ? '—' : activeDeliveries}</p>
              </div>
              <div className="p-2.5 sm:p-3 bg-white/10 rounded-lg shrink-0">
                <Truck className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-neutral-400">Pending Assignment</p>
                <p className="text-2xl sm:text-3xl font-bold text-white">{loading ? '—' : pendingDeliveries}</p>
              </div>
              <div className="p-2.5 sm:p-3 bg-white/10 rounded-lg shrink-0">
                <Clock className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-neutral-400">Completed Today</p>
                <p className="text-2xl sm:text-3xl font-bold text-white">{loading ? '—' : completedToday}</p>
              </div>
              <div className="p-2.5 sm:p-3 bg-white/10 rounded-lg shrink-0">
                <CheckCircle className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-neutral-400">Avg Delivery Time</p>
                <p className="text-2xl sm:text-3xl font-bold text-white">{loading ? '—' : avgDeliveryTime ?? '—'} {avgDeliveryTime == null ? '' : 'min'}</p>
              </div>
              <div className="p-2.5 sm:p-3 bg-white/10 rounded-lg shrink-0">
                <Clock className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList data-tour="admin-delivery-tabs" className="grid w-full grid-cols-2">
          <TabsTrigger value="deliveries">Deliveries</TabsTrigger>
          <TabsTrigger value="drivers">Drivers</TabsTrigger>
        </TabsList>

        <TabsContent value="deliveries" className="space-y-6 animate-rise">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="relative w-full sm:w-80">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                  <Input
                    placeholder="Search orders, customers, drivers..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Filter className="h-4 w-4 text-neutral-400 shrink-0" />
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full sm:w-[180px]">
                      <SelectValue placeholder="Status" />
                      <ChevronDown className="h-4 w-4 opacity-50" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="assigned">Assigned</SelectItem>
                      <SelectItem value="picked_up">Picked Up</SelectItem>
                      <SelectItem value="in_transit">In Transit</SelectItem>
                      <SelectItem value="delivered">Delivered</SelectItem>
                      <SelectItem value="failed">Failed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Order</TableHead>
                    <TableHead className="whitespace-nowrap">Customer</TableHead>
                    <TableHead className="whitespace-nowrap">Driver</TableHead>
                    <TableHead className="whitespace-nowrap">Location</TableHead>
                    <TableHead className="whitespace-nowrap">Status</TableHead>
                    <TableHead className="whitespace-nowrap">ETA</TableHead>
                    <TableHead className="text-right whitespace-nowrap">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading && <AdminTableSkeletonRows rows={5} cols={7} />}
                  {!loading && filteredDeliveries.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-sm text-neutral-400 py-8">No deliveries found</TableCell>
                    </TableRow>
                  )}
                  {filteredDeliveries.map((delivery) => (
                    <TableRow key={delivery.id} onClick={() => openDetail(delivery)} className="cursor-pointer transition-colors hover:bg-white/[0.03]">
                      <TableCell className="font-mono font-medium whitespace-nowrap">{delivery.orderNumber ?? '—'}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div>
                          <p className="font-medium">{delivery.customer ?? '—'}</p>
                          <p className="text-sm text-neutral-400">{delivery.phone ?? '—'}</p>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {delivery.driver ? (
                          <div className="flex items-center gap-2">
                            <div className={`h-2 w-2 rounded-full shrink-0 ${delivery.driver ? 'bg-white' : 'bg-neutral-600'}`} />
                            <span>{delivery.driver}</span>
                          </div>
                        ) : (
                          <Badge variant="secondary">Unassigned</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-neutral-400 max-w-[200px] truncate">{delivery.address ?? '—'}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="outline" className={statusColors[String(delivery.status ?? '')] ?? ''}>
                          {statusLabels[String(delivery.status ?? '')] ?? delivery.status ?? '—'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-neutral-400 whitespace-nowrap">{delivery.eta ? new Date(delivery.eta).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—'}</TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Button variant="ghost" size="icon-sm" aria-label={`Inspect delivery ${delivery.orderNumber ?? ''}`} onClick={(e) => { e.stopPropagation(); openDetail(delivery); }}>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="drivers" className="space-y-6 animate-rise">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-5 w-5 text-neutral-400" />
                Driver Fleet
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <Skeleton key={`driver-skel-${idx}`} className="h-28 w-full rounded-xl" />
                  ))}
                </div>
              )}
              {!loading && drivers.length === 0 && <p className="text-sm text-neutral-400">No drivers found</p>}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {drivers.map((driver) => {
                  const isOnline = toNumber(driver.total) > toNumber(driver.delivered);
                  return (
                    <Card key={driver.id} className="p-4">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                          <div className="h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-full bg-white/10 flex items-center justify-center text-white font-bold text-lg sm:text-xl">
                            {String(driver.name ?? '—').charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-white truncate">{driver.name ?? '—'}</p>
                              <span className={`h-2 w-2 shrink-0 rounded-full ${isOnline ? 'bg-white' : 'bg-neutral-600'}`} />
                            </div>
                            <p className="text-sm text-neutral-400 truncate">{driver.vehicle ?? '—'}</p>
                            <p className="text-sm text-neutral-400 truncate">{driver.phone ?? '—'}</p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <Badge variant="outline" className={isOnline ? 'bg-white/15 text-white border-white/25' : 'bg-white/5 text-neutral-400 border-white/10'}>
                            {isOnline ? 'Online' : 'Offline'}
                          </Badge>
                        </div>
                      </div>
                      <div className="mt-4 grid grid-cols-1 min-[360px]:grid-cols-3 gap-2.5 sm:gap-4 text-center">
                        <div className="p-2.5 sm:p-3 bg-white/5 rounded-lg">
                          <p className="text-xl sm:text-2xl font-bold text-white">{toNumber(driver.total) - toNumber(driver.delivered)}</p>
                          <p className="text-xs text-neutral-400">Active Orders</p>
                        </div>
                        <div className="p-2.5 sm:p-3 bg-white/5 rounded-lg">
                          <p className="text-xl sm:text-2xl font-bold text-white">{toNumber(driver.delivered)}</p>
                          <p className="text-xs text-neutral-400">Completed Today</p>
                        </div>
                        <div className="p-2.5 sm:p-3 bg-white/5 rounded-lg">
                          <p className="text-xl sm:text-2xl font-bold text-white">{driver.rating ?? '—'}</p>
                          <p className="text-xs text-neutral-400">Rating</p>
                        </div>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 min-w-[120px]"
                          onClick={() => {
                            const match = deliveries.find((delivery) => delivery.driver === driver.name);
                            if (match) openDetail(match);
                            else {
                              setSearchQuery(driver.name ?? '');
                              setActiveTab('deliveries');
                              setDeliveryFeedback(`No assigned deliveries found for ${driver.name ?? 'this driver'}.`);
                            }
                          }}
                        >
                          View Details
                        </Button>
                        <Button
                          variant={isOnline ? 'outline' : 'lime'}
                          size="sm"
                          className="flex-1 min-w-[120px]"
                          onClick={() => {
                            setSearchQuery(driver.name ?? '');
                            setActiveTab('deliveries');
                            setDeliveryFeedback(
                              'Online status reflects active assigned deliveries. Showing driver deliveries.'
                            );
                          }}
                        >
                          {isOnline ? 'Active Runs' : 'Assign Run'}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right" data-lenis-prevent className="w-[min(92vw,30rem)] max-w-lg sm:max-w-lg p-0">
          {selectedDelivery && (
            <div className="h-full flex flex-col">
              <SheetHeader className="px-4 sm:px-6 py-4 pr-12 border-b border-white/8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <SheetTitle className="text-lg font-mono break-all">{selectedDelivery.orderNumber ?? '—'}</SheetTitle>
                    <SheetDescription>Delivery tracking</SheetDescription>
                  </div>
                  <Badge variant="outline" className={statusColors[String(selectedDelivery.status ?? '')] ?? ''}>
                    {statusLabels[String(selectedDelivery.status ?? '')] ?? selectedDelivery.status ?? '—'}
                  </Badge>
                </div>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
                <div className="space-y-4">
                  <h4 className="font-semibold text-white">Customer Details</h4>
                  <div className="space-y-3 p-4 bg-white/5 rounded-lg">
                    <div className="flex items-center gap-3 min-w-0">
                      <User className="h-5 w-5 text-neutral-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium break-words">{selectedDelivery.customer ?? '—'}</p>
                        <p className="text-sm text-neutral-400 break-all">{selectedDelivery.phone ?? '—'}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 min-w-0">
                      <MapPin className="h-5 w-5 text-neutral-400 mt-0.5 shrink-0" />
                      <p className="text-sm break-words">{selectedDelivery.address ?? '—'}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 border-t border-white/8 pt-4">
                  <h4 className="font-semibold text-white">Dispatch & Status Update</h4>
                  <form onSubmit={saveDeliveryUpdate} className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-neutral-400">Delivery Status</label>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                          className="w-full h-11 sm:h-9 rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-base sm:text-xs text-white"
                        >
                          <option value="pending">Pending Assignment</option>
                          <option value="assigned">Driver Assigned</option>
                          <option value="picked_up">Picked Up</option>
                          <option value="in_transit">In Transit</option>
                          <option value="delivered">Delivered</option>
                          <option value="failed">Failed</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-neutral-400">Assign Driver</label>
                        <select
                          value={editDriverId}
                          onChange={(e) => setEditDriverId(e.target.value)}
                          className="w-full h-11 sm:h-9 rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-base sm:text-xs text-white"
                        >
                          <option value="">Unchanged / Unassigned</option>
                          {drivers
                            .filter((driver) => Boolean(driver.id))
                            .map((driver) => (
                              <option key={driver.id} value={driver.id}>
                                {driver.name ?? driver.id}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-neutral-400">Dispatch Note</label>
                      <Input
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="Optional driver or cold-chain note..."
                      />
                    </div>
                    {deliveryFeedback && <p className="text-white text-xs">{deliveryFeedback}</p>}
                    <Button type="submit" variant="lime" size="sm" disabled={savingDelivery}>
                      {savingDelivery ? 'Saving...' : 'Save Delivery Update'}
                    </Button>
                  </form>
                </div>

                {selectedDelivery.driver && (
                  <div className="space-y-4 border-t border-white/8 pt-4">
                    <h4 className="font-semibold text-white">Driver Details</h4>
                    <div className="space-y-3 p-4 bg-white/5 rounded-lg">
                      <div className="flex flex-wrap items-center gap-3 min-w-0">
                        <div className="h-10 w-10 shrink-0 rounded-full bg-white/10 flex items-center justify-center text-white font-medium">
                          {String(selectedDelivery.driver).charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium break-words">{selectedDelivery.driver}</p>
                          <p className="text-sm text-neutral-400 break-all">{assignedDriver?.phone ?? '—'}</p>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="ml-auto shrink-0"
                          disabled={!assignedDriver?.phone}
                          onClick={() => {
                            if (assignedDriver?.phone) window.location.href = `tel:${assignedDriver.phone}`;
                          }}
                        >
                          Call
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="border-t border-white/8 pt-4">
                  <h4 className="font-semibold text-white mb-3">Delivery Timeline</h4>
                  <div className="space-y-4">
                    {timelineSteps.map((step, i, steps) => (
                      <div key={i} className="flex items-start gap-4">
                        <div className="flex flex-col items-center shrink-0">
                          <div className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center border-2 ${step.completed ? 'bg-white border-white text-black' : step.current ? 'bg-white/10 border-white text-white' : 'bg-[#0b0b0b] border-white/15 text-neutral-500'}`}>
                            {step.completed ? <CheckCircle className="h-5 w-5" /> : step.current ? <Truck className="h-5 w-5" /> : <Package className="h-5 w-5" />}
                          </div>
                          {!step.completed && i < steps.length - 1 && <div className="w-0.5 h-16 bg-white/15 mt-1" />}
                        </div>
                        <div className="flex-1 pt-1">
                          <p className={`font-medium ${step.completed ? 'text-white' : step.current ? 'text-white' : 'text-neutral-400'}`}>{step.status}</p>
                          <p className="text-sm text-neutral-400">{step.time ? formatDateTime(step.time) : '—'}</p>
                        </div>
                      </div>
                    ))}
                    {timelineSteps.length === 0 && <p className="text-sm text-neutral-400">No timeline data</p>}
                  </div>
                </div>

                <div className="border-t border-white/8 pt-4">
                  <h4 className="font-semibold text-white mb-3">Route Info</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 bg-white/5 rounded-lg">
                      <p className="text-sm text-neutral-400">Distance</p>
                      <p className="font-semibold">—</p>
                    </div>
                    <div className="p-3 bg-white/5 rounded-lg">
                      <p className="text-sm text-neutral-400">Estimated Time</p>
                      <p className="font-semibold">{avgDeliveryTime == null ? '—' : `${avgDeliveryTime} min`}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
      </main>
    </AdminPageShell>
  );
}
