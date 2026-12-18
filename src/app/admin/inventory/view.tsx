'use client';

import * as React from 'react';
import Image from 'next/image';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import type { CatalogProduct } from '@/lib/commerce/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  AdminErrorBanner,
  AdminTableSkeletonRows,
} from '@/components/analytics/AdminChartPrimitives';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Warehouse, Plus, RefreshCw, Filter, MoreVertical } from 'lucide-react';
import { useAnalyticsData } from '@/hooks/use-analytics-data';
import { formatDate, formatNumber } from '@/lib/utils';

type InventoryItem = {
  id?: string;
  name?: string;
  category?: string;
  stock?: number;
  reorderLevel?: number;
  status?: string;
  value?: number;
  lastMovementAt?: string;
};

type InventoryMovement = {
  id?: string;
  productId?: string;
  productName?: string;
  type?: string;
  quantity?: number;
  reason?: string;
  createdAt?: string;
  actorName?: string;
};

type InventoryResponse = {
  kpis?: {
    totalProducts?: number;
    inStock?: number;
    lowStock?: number;
    outOfStock?: number;
    stockValue?: number;
  };
  items?: InventoryItem[];
  movements?: InventoryMovement[];
};

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function AdminInventoryPage() {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [products, setProducts] = React.useState<CatalogProduct[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [lowStockOnly, setLowStockOnly] = React.useState(false);
  const [batchModalOpen, setBatchModalOpen] = React.useState(false);
  const [restockModalOpen, setRestockModalOpen] = React.useState(false);
  const [selectedProductId, setSelectedProductId] = React.useState('');
  const [movementType, setMovementType] = React.useState<'restock' | 'adjustment' | 'damage' | 'return' | 'transfer'>('restock');
  const [batchQty, setBatchQty] = React.useState('20');
  const [batchReason, setBatchReason] = React.useState('Cold-press batch logged');
  const [restockQty, setRestockQty] = React.useState('25');
  const [submitting, setSubmitting] = React.useState(false);

  const {
    data: analytics,
    error: analyticsError,
    loading: analyticsLoading,
    refresh,
  } = useAnalyticsData<InventoryResponse>('/api/admin/analytics/inventory');

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/products?operational=true', { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Unable to load inventory');
        return response.json() as Promise<{ products?: CatalogProduct[] }>;
      })
      .then((data) => {
        if (cancelled) return;
        setProducts(Array.isArray(data.products) ? data.products : []);
        setLoadError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError('We could not load inventory right now. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const items = analytics?.items ?? [];
  const kpis: NonNullable<InventoryResponse['kpis']> = analytics?.kpis ?? {};

  const productById = new Map(products.map((product) => [String(product.id), product]));
  const enriched = items.map((item) => {
    const catalog = productById.get(String(item.id));
    const stock = toNumber(item.stock);
    const reorderLevel = toNumber(item.reorderLevel);
    const lowStock = String(item.status ?? '').toLowerCase().includes('low') || (reorderLevel > 0 && stock <= reorderLevel);
    return {
      id: String(item.id ?? catalog?.id ?? ''),
      name: item.name ?? catalog?.name ?? '—',
      subtitle: catalog?.subtitle ?? '',
      category: item.category ?? catalog?.category ?? '—',
      price: toNumber(catalog?.price),
      image: catalog?.image ?? '',
      stock,
      status: item.status ?? (stock === 0 ? 'Out of Stock' : 'In Stock'),
      lowStock,
    };
  });

  const filtered = enriched.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch && (!lowStockOnly || item.lowStock);
  });

  const totalStock = enriched.reduce((sum, item) => sum + item.stock, 0);
  const lowStockItems = enriched.filter((item) => item.lowStock);
  const latestMovement = (analytics?.movements ?? [])[0];

  const openBatchModal = (target?: typeof enriched[number], type: 'restock' | 'adjustment' = 'restock') => {
    setLoadError(null);
    setStatusMessage(null);
    setSelectedProductId(target?.id ?? enriched[0]?.id ?? '');
    setMovementType(type);
    setBatchQty('20');
    setBatchReason(type === 'restock' ? 'Cold-press batch logged' : 'Stock count adjustment');
    setBatchModalOpen(true);
  };

  const submitBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const quantity = Number(batchQty);
    if (!selectedProductId || !Number.isInteger(quantity) || quantity <= 0 || !batchReason.trim()) {
      setLoadError('Select a product, enter a whole quantity greater than 0, and provide a reason.');
      return;
    }
    setSubmitting(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/admin/inventory/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: selectedProductId,
          movementType,
          quantity,
          reason: batchReason.trim(),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error || 'Unable to log batch');
      setBatchModalOpen(false);
      setStatusMessage('Inventory movement recorded.');
      refresh();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'We could not log this batch. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitRestockAll = async (e: React.FormEvent) => {
    e.preventDefault();
    const quantity = Number(restockQty);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      setLoadError('Enter a whole number of bottles greater than 0.');
      return;
    }
    if (lowStockItems.length === 0) {
      setRestockModalOpen(false);
      setStatusMessage('All juice blends are adequately stocked.');
      return;
    }
    setSubmitting(true);
    setLoadError(null);
    try {
      for (const item of lowStockItems) {
        const response = await fetch('/api/admin/inventory/adjust', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: item.id,
            movementType: 'restock',
            quantity,
            reason: 'Bulk low-stock replenishment',
          }),
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload.error || `Unable to restock ${item.name}`);
        }
      }
      setRestockModalOpen(false);
      setStatusMessage(`Restocked ${lowStockItems.length} low-stock blend(s).`);
      refresh();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to complete bulk restock.');
    } finally {
      setSubmitting(false);
    }
  };

  const loading = isLoading || analyticsLoading;
  const error = loadError ?? analyticsError;
  const errorLine = error ? <AdminErrorBanner message={error} onRetry={refresh} /> : null;

  return (
    <AdminPageShell placeholder="Search inventory by product name, category, batch..." onSearch={setSearchQuery}>
        <main data-lenis-prevent="true" className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 sm:space-y-6 scrollbar-hide">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 shrink-0 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                <Warehouse className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Cold-Press Inventory</h1>
                <p className="text-xs text-neutral-400">
                  Daily batch production levels, bottle counts, and low-stock replenishment alerts.
                </p>
              </div>
            </div>

            <div data-tour="admin-inventory-actions" className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setLoadError(null);
                  setStatusMessage(null);
                  if (lowStockItems.length === 0) {
                    setStatusMessage('All blends are adequately stocked.');
                    return;
                  }
                  setRestockModalOpen(true);
                }}
                className="cta-base cta-touch flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-neutral-300 hover:text-white"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Restock All</span>
              </button>
              <button
                type="button"
                onClick={() => openBatchModal()}
                className="cta-base cta-touch flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black text-xs font-bold hover:bg-neutral-200 transition-colors shadow-[0_0_15px_rgba(255,255,255,0.3)]"
              >
                <Plus className="w-4 h-4" />
                <span>New Batch Log</span>
              </button>
            </div>
          </div>

          {/* KPI Cards */}
          <div data-tour="admin-inventory-kpis" className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Total Bottles In Stock</span>
              <p className="text-2xl font-black text-white">{loading ? '—' : formatNumber(totalStock)}</p>
              <p className="text-[10px] text-white">Across {loading ? '—' : formatNumber(toNumber(kpis.totalProducts))} juice blends</p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Low Stock Blends</span>
              <p className="text-2xl font-black text-white">{loading ? '—' : formatNumber(toNumber(kpis.lowStock))}</p>
              <p className="text-[10px] text-neutral-400">
                {loading
                  ? '—'
                  : lowStockItems.map((item) => `${item.name} (${item.stock})`).join(', ') || 'No low-stock blends'}
              </p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Daily Cold-Press Capacity</span>
              <p className="text-2xl font-black text-white">800 / day</p>
              <p className="text-[10px] text-neutral-400">Accra central kitchen</p>
            </div>
            <div className="lift-sm animate-rise rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-2">
              <span className="text-xs text-neutral-400">Cold Chain Shelf Life</span>
              <p className="text-2xl font-black text-white">5 Days</p>
              <p className="text-[10px] text-neutral-400">Chilled at 2-4°C</p>
            </div>
          </div>
          {errorLine}
          {statusMessage && <p className="text-[10px] text-white">{statusMessage}</p>}

          {/* Table */}
          <div data-tour="admin-inventory-table" className="rounded-2xl bg-[#0b0b0b] border border-white/8 overflow-hidden">
            <div className="p-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Active Stock Table</h3>
              <button
                type="button"
                onClick={() => setLowStockOnly((current) => !current)}
                aria-pressed={lowStockOnly}
                className={`cta-base cta-touch flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                  lowStockOnly ? 'bg-white text-black font-semibold' : 'bg-white/5 text-neutral-300 hover:text-white'
                }`}
              >
                <Filter className="w-3 h-3" />
                <span>{lowStockOnly ? 'Low Stock Only' : 'Filter'}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.02] border-b border-white/8 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  <tr>
                    <th className="py-3 px-4">Juice Product</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Bottle Price</th>
                    <th className="py-3 px-4">Stock on Hand</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Shelf Expiry</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {loading && <AdminTableSkeletonRows rows={6} cols={7} />}
                  {!loading && filtered.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-neutral-400">
                        No inventory found
                      </td>
                    </tr>
                  )}
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg overflow-hidden bg-black/40 relative flex-shrink-0">
                            {item.image ? (
                              <Image src={item.image} alt={item.name} fill sizes="36px" className="object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] text-neutral-400">•</div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-white whitespace-nowrap">{item.name}</p>
                            <p className="text-[10px] text-neutral-400 truncate max-w-[180px] sm:max-w-none">{item.subtitle}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-300 whitespace-nowrap">{item.category}</td>
                      <td className="py-3.5 px-4 font-bold text-white whitespace-nowrap">{item.price > 0 ? `GH₵ ${item.price.toFixed(2)}` : '—'}</td>
                      <td className="py-3.5 px-4 font-bold text-white whitespace-nowrap">{formatNumber(item.stock)} bottles</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.stock === 0
                              ? 'bg-white/5 text-neutral-400 border border-white/10'
                              : item.lowStock
                              ? 'bg-white/10 text-white border border-white/25'
                              : 'bg-white/20 text-white border border-white/30'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-400 whitespace-nowrap">—</td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openBatchModal(item, 'restock')}
                            className="cta-base cta-touch px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-300 text-xs font-semibold"
                          >
                            Log Batch
                          </button>
                          <button
                            type="button"
                            onClick={() => openBatchModal(item, 'adjustment')}
                            aria-label={`Adjust stock for ${item.name}`}
                            className="cta-base cta-touch-square inline-flex items-center justify-center rounded-lg p-1.5 text-neutral-400 hover:text-white hover:bg-white/5"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {latestMovement && (
              <p className="px-4 py-2 text-[10px] text-neutral-400">
                Latest: {latestMovement.productName ?? '—'} · {latestMovement.type ?? '—'} {latestMovement.quantity ?? '—'} · {latestMovement.createdAt ? formatDate(latestMovement.createdAt) : '—'}
              </p>
            )}
          </div>
        </main>

        <Dialog open={batchModalOpen} onOpenChange={setBatchModalOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Log Inventory Movement</DialogTitle>
              <DialogDescription>Record cold-press production batches or stock adjustments.</DialogDescription>
            </DialogHeader>
            <form onSubmit={submitBatch} className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="invProduct">Product</Label>
                <select
                  id="invProduct"
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full h-11 sm:h-10 rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-base sm:text-xs text-white"
                >
                  {enriched.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} ({entry.stock} in stock)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="invType">Movement Type</Label>
                  <select
                    id="invType"
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value as typeof movementType)}
                    className="w-full h-11 sm:h-10 rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-base sm:text-xs text-white"
                  >
                    <option value="restock">Restock (Add Batch)</option>
                    <option value="adjustment">Adjustment</option>
                    <option value="return">Return</option>
                    <option value="damage">Damage</option>
                    <option value="transfer">Transfer</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="invQty">Quantity</Label>
                  <Input
                    id="invQty"
                    type="number"
                    min={1}
                    max={10000}
                    value={batchQty}
                    onChange={(e) => setBatchQty(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="invReason">Reason</Label>
                <Input
                  id="invReason"
                  value={batchReason}
                  onChange={(e) => setBatchReason(e.target.value)}
                  placeholder="Morning cold-press production batch"
                  required
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setBatchModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="lime" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Movement'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog open={restockModalOpen} onOpenChange={setRestockModalOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Restock Low-Stock Blends</DialogTitle>
              <DialogDescription>
                Add chilled bottles to {lowStockItems.length} low-stock blend(s).
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submitRestockAll} className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="restockAllQty">Bottles per Blend</Label>
                <Input
                  id="restockAllQty"
                  type="number"
                  min={1}
                  max={10000}
                  value={restockQty}
                  onChange={(e) => setRestockQty(e.target.value)}
                  required
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setRestockModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="lime" disabled={submitting}>
                  {submitting ? 'Restocking...' : 'Restock Blends'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
    </AdminPageShell>
  );
}
