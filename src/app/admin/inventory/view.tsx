'use client';

import * as React from 'react';
import Image from 'next/image';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import type { CatalogProduct } from '@/lib/commerce/types';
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
  const [lowStockOnly, setLowStockOnly] = React.useState(false);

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

  const logBatch = async (target?: typeof enriched[number], quantityOverride?: number) => {
    const picked = target ?? (() => {
      const name = window.prompt('Product name?');
      return enriched.find((item) => item.name.toLowerCase() === String(name ?? '').toLowerCase());
    })();
    if (!picked) return;
    const quantity = quantityOverride ?? Number(window.prompt('Bottles to add?'));
    if (!Number.isFinite(quantity) || quantity <= 0) return;
    const reason = window.prompt('Reason?') ?? 'Batch logged';
    try {
      const response = await fetch('/api/admin/inventory/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: picked.id,
          movementType: 'stock_in',
          quantity,
          reason,
        }),
      });
      if (!response.ok) throw new Error('Unable to log batch');
      refresh();
    } catch {
      setLoadError('We could not log this batch. Please try again.');
    }
  };

  const restockAll = async () => {
    const quantityRaw = window.prompt('Bottles to add to each low-stock blend?');
    const quantity = Number(quantityRaw);
    if (!Number.isFinite(quantity) || quantity <= 0) return;
    for (const item of lowStockItems) {
      await logBatch(item, quantity);
    }
  };

  const loading = isLoading || analyticsLoading;
  const error = loadError ?? analyticsError;
  const errorLine = error ? <p className="text-[10px] text-neutral-400">{error}</p> : null;

  return (
    <AdminPageShell placeholder="Search inventory by product name, category, batch..." onSearch={setSearchQuery}>
        <main className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                <Warehouse className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Cold-Press Inventory</h1>
                <p className="text-xs text-neutral-400">
                  Daily batch production levels, bottle counts, and low-stock replenishment alerts.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button onClick={restockAll} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-neutral-300 hover:text-white">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Restock All</span>
              </button>
              <button onClick={() => logBatch()} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black text-xs font-bold hover:bg-white shadow-[0_0_15px_rgba(255, 255, 255,0.3)]">
                <Plus className="w-4 h-4" />
                <span>New Batch Log</span>
              </button>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

          {/* Table */}
          <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 overflow-hidden">
            <div className="p-4 border-b border-white/8 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Active Stock Table</h3>
              <button
                onClick={() => setLowStockOnly((current) => !current)}
                aria-pressed={lowStockOnly}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 text-xs text-neutral-300"
              >
                <Filter className="w-3 h-3" />
                <span>Filter</span>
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
                  {loading && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-neutral-400">
                        Loading inventory...
                      </td>
                    </tr>
                  )}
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
                          <div>
                            <p className="font-bold text-white">{item.name}</p>
                            <p className="text-[10px] text-neutral-400">{item.subtitle}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-300">{item.category}</td>
                      <td className="py-3.5 px-4 font-bold text-white">{item.price > 0 ? `GH₵ ${item.price.toFixed(2)}` : '—'}</td>
                      <td className="py-3.5 px-4 font-bold text-white">{formatNumber(item.stock)} bottles</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.status === 'In Stock'
                              ? 'bg-white/15 text-white border border-white/30'
                              : 'bg-white/15 text-white border border-white/30'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-400">—</td>
                      <td className="py-3.5 px-4 text-right">
                        <button onClick={() => logBatch(item)} className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-300 text-xs font-semibold mr-1">
                          Log Batch
                        </button>
                        <button className="p-1 text-neutral-500 hover:text-white">
                          <MoreVertical className="w-4 h-4 inline" />
                        </button>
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
    </AdminPageShell>
  );
}
