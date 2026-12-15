'use client';

import * as React from 'react';
import Image from 'next/image';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { isReauthRequiredResponse, useAdminReauth } from '@/hooks/use-admin-reauth';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import type { CatalogProduct, ProductInput } from '@/lib/commerce/types';
import {
  Plus, Download, Grid, List, Check, Minus, MoreVertical, ArrowLeft, Save, Upload, X } from 'lucide-react';

const EMPTY_PRODUCT: CatalogProduct = {
  id: '',
  name: '',
  slug: '',
  subtitle: '',
  description: '',
  category: 'Classic',
  price: 0,
  stock: 0,
  status: 'Out of Stock',
  isBestSeller: false,
  isActive: true,
  ingredients: [],
  nutrition: { calories: 0, carbs: 0, protein: 0, fat: 0 },
  image: '/products/watermelon-bliss.png',
  rating: 0,
  reviews: 0,
};

function toFormData(product: CatalogProduct) {
  return {
    name: product.name,
    subtitle: product.subtitle,
    category: product.category,
    description: product.description,
    price: product.price,
    stock: product.stock,
    image: product.image,
    isBestSeller: product.isBestSeller,
    ingredients: [...product.ingredients],
    nutrition: { ...product.nutrition },
  };
}

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export default function ProductsManagementPage() {
  const [products, setProducts] = React.useState<CatalogProduct[]>([]);
  const [selectedProduct, setSelectedProduct] = React.useState<CatalogProduct>(EMPTY_PRODUCT);
  const [activeCategory, setActiveCategory] = React.useState('All Products');
  const [activeTab, setActiveTab] = React.useState('Details');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid');
  const [isActiveToggle, setIsActiveToggle] = React.useState(true);
  const [mobileEditorOpen, setMobileEditorOpen] = React.useState(false);
  const [ingredientDraft, setIngredientDraft] = React.useState('');
  const [isUploadingImage, setIsUploadingImage] = React.useState(false);

  // Editable Form State
  const [formData, setFormData] = React.useState(() => toFormData(EMPTY_PRODUCT));
  const [updatingStockId, setUpdatingStockId] = React.useState<string | null>(null);

  const [savedSuccess, setSavedSuccess] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [notification, setNotification] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const { promptReauth, dialogProps: reauthDialogProps } = useAdminReauth();

  const showNotification = React.useCallback((message: string) => {
    setNotification(message);
    window.setTimeout(() => setNotification(null), 3000);
  }, []);

  const requestProducts = React.useCallback(async () => {
    const response = await fetch('/api/products?operational=true', { cache: 'no-store' });
    if (!response.ok) throw new Error('Unable to load products');
    const data = (await response.json()) as { products?: CatalogProduct[] };
    return Array.isArray(data.products) ? data.products : [];
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    requestProducts()
      .then((nextProducts) => {
        if (cancelled) return;
        setProducts(nextProducts);
        setSelectedProduct((current) => (current.id ? current : nextProducts[0] ?? EMPTY_PRODUCT));
        setLoadError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError('We could not load products right now. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [requestProducts, reloadKey]);

  const handleRetry = () => {
    setIsLoading(true);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  };

  // When selectedProduct changes, update formData
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setFormData(toFormData(selectedProduct));
      setIsActiveToggle(selectedProduct.isActive);
    }, 0);
    return () => clearTimeout(timer);
  }, [selectedProduct]);

  const selectProduct = (product: CatalogProduct) => {
    setSelectedProduct(product);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileEditorOpen(true);
    }
  };

  const adjustCardStock = async (product: CatalogProduct, delta: number) => {
    if (!product.id || updatingStockId) return;
    const nextStock = Math.max(0, product.stock + delta);
    if (nextStock === product.stock) return;
    const previousProducts = products;
    setUpdatingStockId(product.id);
    setProducts((current) =>
      current.map((item) =>
        item.id === product.id
          ? {
              ...item,
              stock: nextStock,
              status: nextStock === 0 ? 'Out of Stock' : nextStock <= 10 ? 'Low Stock' : 'In Stock',
            }
          : item
      )
    );
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: product.name,
          slug: product.slug,
          subtitle: product.subtitle,
          description: product.description,
          category: product.category,
          price: product.price,
          stock: nextStock,
          image: product.image,
          ingredients: product.ingredients,
          nutrition: product.nutrition,
          isBestSeller: product.isBestSeller,
          isActive: product.isActive,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { product?: CatalogProduct; error?: string };
      if (!response.ok || !data.product) throw new Error(data.error ?? 'Unable to update stock');
      const saved = data.product;
      setProducts((current) => current.map((item) => (item.id === saved.id ? saved : item)));
      if (selectedProduct.id === saved.id) setSelectedProduct(saved);
      showNotification(`Stock updated: ${saved.name} (${saved.stock})`);
    } catch (error) {
      setProducts(previousProducts);
      showNotification(error instanceof Error ? error.message : 'Unable to update stock');
    } finally {
      setUpdatingStockId(null);
    }
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    const targetSlug = selectedProduct.slug || slugify(formData.name) || 'product';
    setIsUploadingImage(true);
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('slug', targetSlug);
      const response = await fetch('/api/products/images', {
        method: 'POST',
        body,
      });
      const data = (await response.json().catch(() => ({}))) as {
        image?: { url: string; path: string };
        error?: string;
      };
      if (!response.ok || !data.image?.url) {
        throw new Error(data.error ?? 'Unable to upload product image');
      }
      setFormData((prev) => ({ ...prev, image: data.image!.url }));
      showNotification('Image uploaded — save changes to publish');
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Unable to upload product image');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const addIngredient = () => {
    const clean = ingredientDraft.trim();
    if (!clean) return;
    if (!formData.ingredients.includes(clean)) {
      setFormData((prev) => ({ ...prev, ingredients: [...prev.ingredients, clean] }));
    }
    setIngredientDraft('');
  };

  const removeIngredient = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== index),
    }));
  };

  const exportProductsCsv = () => {
    const header = ['Name', 'Slug', 'Category', 'Price (GHS)', 'Stock', 'Status', 'Active'];
    const rows = filteredProducts.map((p) => [
      p.name,
      p.slug,
      p.category,
      p.price.toFixed(2),
      String(p.stock),
      p.status,
      p.isActive ? 'Yes' : 'No',
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'products.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const isNew = selectedProduct.id === '';
    const cleanName = formData.name.trim();
    const slug = isNew ? slugify(cleanName) : selectedProduct.slug;
    if (!cleanName || !slug) {
      showNotification('Please enter a product name.');
      return;
    }

    const priceNum = Number(formData.price);
    const stockNum = Math.max(0, Math.floor(Number(formData.stock)));
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      showNotification('Enter a valid price greater than 0.');
      return;
    }

    const payload: ProductInput = {
      name: cleanName,
      slug,
      subtitle: formData.subtitle.trim() || formData.description.trim().slice(0, 300),
      description: formData.description.trim(),
      category: formData.category,
      price: priceNum,
      stock: stockNum,
      image: formData.image.trim() || EMPTY_PRODUCT.image,
      ingredients: formData.ingredients,
      nutrition: formData.nutrition,
      isBestSeller: formData.isBestSeller,
      isActive: isActiveToggle,
    };

    setIsSaving(true);
    try {
      const response = await fetch(
        isNew ? '/api/products' : `/api/products/${encodeURIComponent(selectedProduct.id)}`,
        {
          method: isNew ? 'POST' : 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = (await response.json().catch(() => ({}))) as {
        product?: CatalogProduct;
        error?: string;
      };
      if (!response.ok || !data.product) throw new Error(data.error ?? 'Unable to save product');
      const savedProduct = data.product;

      setProducts((current) =>
        isNew
          ? [...current, savedProduct]
          : current.map((product) => (product.id === savedProduct.id ? savedProduct : product))
      );
      setSelectedProduct(savedProduct);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2000);
      showNotification(isNew ? 'Product created' : 'Product updated');
      setMobileEditorOpen(false);
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Unable to save product');
    } finally {
      setIsSaving(false);
    }
  };

  const executeDeleteProduct = async (product: CatalogProduct) => {
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(product.id)}`, {
        method: 'DELETE',
      });
      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        archived?: boolean;
        error?: string;
        code?: string;
      };
      if (isReauthRequiredResponse(response.status, data)) {
        promptReauth(`remove product ${product.name}`, () => executeDeleteProduct(product));
        return;
      }
      if (!response.ok || !data.success) throw new Error(data.error ?? 'Unable to remove product');
      setProducts((current) => current.filter((item) => item.id !== product.id));
      if (selectedProduct.id === product.id) setSelectedProduct(EMPTY_PRODUCT);
      showNotification(data.archived ? 'Product archived' : 'Product deleted');
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Unable to remove product');
    }
  };

  const handleDelete = async (product: CatalogProduct) => {
    if (!product.id || !window.confirm(`Remove ${product.name}?`)) return;
    await executeDeleteProduct(product);
  };

  const categories = React.useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((product) => {
      counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
    });
    return [
      { name: 'All Products', count: products.length },
      ...['Classic', 'Tropical', 'Wellness', 'Detox'].map((name) => ({
        name,
        count: counts.get(name) ?? 0,
      })),
    ];
  }, [products]);

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.subtitle.toLowerCase().includes(searchQuery.toLowerCase());

    if (activeCategory === 'All Products') return matchesSearch;
    return matchesSearch && product.category.toLowerCase() === activeCategory.split(' ')[0].toLowerCase();
  });

  return (
    <AdminPageShell placeholder="Search products, categories, or SKU..." onSearch={setSearchQuery}>
        {/* Content Area: Left Grid + Right Editor Panel */}
        <div className="flex-1 flex overflow-hidden">
          {/* Main Products Grid */}
          <main className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Products</h1>
                <p className="text-xs text-neutral-400">
                  Manage your juice products, stock and categories.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => selectProduct(EMPTY_PRODUCT)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-white text-black text-xs font-bold transition-all shadow-[0_0_15px_rgba(255, 255, 255,0.3)]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Product</span>
                </button>
                <button
                  type="button"
                  onClick={exportProductsCsv}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-neutral-300 hover:text-white transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
              </div>
            </div>

            {/* Category Filter Pills & View Toggle */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide py-1">
                {categories.map((cat) => (
                  <button
                    key={cat.name}
                    onClick={() => setActiveCategory(cat.name)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      activeCategory === cat.name
                        ? 'bg-white text-black font-bold'
                        : 'bg-white/5 text-neutral-300 hover:bg-white/10'
                    }`}
                  >
                    {cat.name} ({cat.count})
                  </button>
                ))}
              </div>

              {/* View Toggle */}
              <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg self-start sm:self-auto">
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={viewMode === 'grid'}
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-white/20 text-white' : 'text-neutral-500 hover:text-neutral-300'}`}
                >
                  <Grid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-white/20 text-white' : 'text-neutral-500 hover:text-neutral-300'}`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {isLoading && (
              <div className="animate-pulse rounded-2xl bg-[#0b0b0b] border border-white/8 p-6 text-center text-xs text-neutral-400">
                Loading products...
              </div>
            )}

            {loadError && (
              <div
                role="alert"
                className="animate-scale-in rounded-2xl bg-[#0b0b0b] border border-white/8 p-6 text-center"
              >
                <p className="text-sm font-semibold text-white">Unable to load products</p>
                <p className="mt-1 text-xs text-neutral-400">{loadError}</p>
                <button
                  onClick={handleRetry}
                  className="mt-3 px-4 py-2 rounded-xl bg-white text-black text-xs font-bold"
                >
                  Try again
                </button>
              </div>
            )}

            {!isLoading && !loadError && filteredProducts.length === 0 && (
              <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 p-6 text-center text-xs text-neutral-400">
                No products found
              </div>
            )}

            {/* Product Cards Grid / List */}
            {!isLoading && !loadError && viewMode === 'list' && (
              <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.02] border-b border-white/8 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    <tr>
                      <th className="py-3 px-4">Product</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Price</th>
                      <th className="py-3 px-4">Stock</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredProducts.map((product) => (
                      <tr
                        key={product.id}
                        onClick={() => selectProduct(product)}
                        className={`cursor-pointer ${selectedProduct.id === product.id ? 'bg-white/10' : 'hover:bg-white/[0.02]'}`}
                      >
                        <td className="py-3 px-4 font-bold text-white">{product.name}</td>
                        <td className="py-3 px-4 text-neutral-400">{product.category}</td>
                        <td className="py-3 px-4 font-bold text-white">GH₵ {product.price.toFixed(2)}</td>
                        <td className="py-3 px-4 text-neutral-300">{product.stock}</td>
                        <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => selectProduct(product)}
                            className="px-3 py-1 rounded-lg bg-neutral-700/80 hover:bg-neutral-700 text-white font-bold text-xs mr-2"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => void handleDelete(product)}
                            aria-label="Delete product"
                            className="text-neutral-500 hover:text-white p-1"
                          >
                            <MoreVertical className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!isLoading && !loadError && viewMode === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredProducts.map((product) => {
                const isSelected = selectedProduct.id === product.id;

                return (
                  <div
                    key={product.id}
                    onClick={() => selectProduct(product)}
                    className={`relative rounded-2xl bg-[#0b0b0b] border p-3.5 flex flex-col justify-between transition-all duration-200 cursor-pointer group ${
                      isSelected
                        ? 'border-white/20 shadow-[0_0_20px_rgba(255, 255, 255,0.2)]'
                        : 'border-white/8 hover:border-white/40'
                    }`}
                  >
                    {/* Top Badges */}
                    <div className="flex items-center justify-between mb-2">
                      {product.isBestSeller ? (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-white text-black">
                          Best Seller
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider">
                          {product.category}
                        </span>
                      )}

                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-white flex items-center justify-center text-black">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>

                    {/* Bottle Image */}
                    <div className="relative w-full h-36 rounded-xl overflow-hidden bg-black/40 mb-3 flex items-center justify-center">
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px"
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>

                    {/* Name & Subtitle */}
                    <div className="space-y-0.5 mb-2">
                      <span className="text-[10px] text-neutral-400 uppercase font-semibold">
                        {product.category}
                      </span>
                      <h3 className="font-bold text-sm text-white group-hover:text-white transition-colors truncate">
                        {product.name}
                      </h3>
                      <p className="text-[11px] text-neutral-400 truncate">{product.subtitle}</p>
                    </div>

                    {/* Price & Stock */}
                    <div className="space-y-1 mb-3">
                      <p className="text-base font-extrabold text-white">
                        GH₵ {product.price.toFixed(2)}
                      </p>
                      <p className="text-[11px] text-neutral-400 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        <span>
                          {product.stock <= 0
                            ? 'Out of Stock (0)'
                            : product.stock <= 10
                            ? `Low Stock (${product.stock})`
                            : `In Stock (${product.stock})`}
                        </span>
                      </p>
                    </div>

                    {/* Stock +/- & Edit Button */}
                    <div className="flex items-center gap-2 pt-2 border-t border-white/5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center bg-white/5 border border-white/10 rounded-lg px-1.5 py-1">
                        <button
                          type="button"
                          aria-label={`Decrease stock for ${product.name}`}
                          disabled={product.stock <= 0 || updatingStockId === product.id}
                          onClick={() => void adjustCardStock(product, -1)}
                          className="text-neutral-400 hover:text-white p-0.5 disabled:opacity-40"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="min-w-6 px-1 text-center text-xs font-semibold text-white">
                          {product.stock}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase stock for ${product.name}`}
                          disabled={updatingStockId === product.id}
                          onClick={() => void adjustCardStock(product, 1)}
                          className="text-neutral-400 hover:text-white p-0.5 disabled:opacity-40"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => selectProduct(product)}
                        className="flex-1 py-1.5 px-3 rounded-lg bg-neutral-700/80 hover:bg-neutral-700 text-white text-xs font-bold transition-all text-center"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDelete(product)}
                        aria-label="Delete product"
                        className="text-neutral-500 hover:text-white p-1"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </main>

          {/* Right Product Editor Panel (Exact replica of Image 3) */}
          <aside className="hidden lg:flex w-80 xl:w-96 bg-[#0c0c0c] border-l border-white/8 p-6 flex-col justify-between overflow-y-auto">
            <div className="space-y-5">
              {/* Top Bar */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setSelectedProduct(products[0] ?? EMPTY_PRODUCT)}
                  className="flex items-center gap-1 text-xs text-neutral-400 hover:text-white"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Products</span>
                </button>
                <button
                  onClick={() => void handleDelete(selectedProduct)}
                  aria-label="Delete product"
                  className="text-neutral-500 hover:text-white"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </div>

              {/* Product Preview Card */}
              <div className="relative rounded-xl overflow-hidden bg-black/40 h-44 border border-white/10 flex items-center justify-center">
                <Image
                  src={formData.image || selectedProduct.image}
                  alt={formData.name || selectedProduct.name || 'Product preview'}
                  fill
                  sizes="(max-width: 640px) 100vw, 400px"
                  className="object-cover"
                />
                {formData.isBestSeller && (
                  <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-white text-black">
                    Best Seller
                  </span>
                )}
              </div>

              {/* Product Header Information */}
              <div>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white/5 text-neutral-300">
                  {formData.category}
                </span>
                <h2 className="text-xl font-bold text-white mt-1">{formData.name || 'New Product'}</h2>
                <p className="text-xs text-neutral-400">{formData.subtitle || selectedProduct.subtitle}</p>

                <div className="flex items-center justify-between mt-3">
                  <p className="text-xl font-black text-white">
                    GH₵ {Number(formData.price || 0).toFixed(2)}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Toggle product active"
                      onClick={() => setIsActiveToggle(!isActiveToggle)}
                      className={`w-9 h-5 rounded-full transition-colors relative ${
                        isActiveToggle ? 'bg-white' : 'bg-white/15'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 w-4 h-4 rounded-full transition-transform ${isActiveToggle ? 'bg-black' : 'bg-white'} ${
                          isActiveToggle ? 'left-4' : 'left-0.5'
                        }`}
                      />
                    </button>
                    <span className="text-xs text-neutral-300">Active</span>
                  </div>
                </div>

                <p className="text-[11px] text-white flex items-center gap-1 mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  <span>
                    {Number(formData.stock) <= 0
                      ? 'Out of Stock (0)'
                      : Number(formData.stock) <= 10
                      ? `Low Stock (${formData.stock})`
                      : `In Stock (${formData.stock})`}
                  </span>
                </p>
              </div>

              {/* Tabs: Details | Inventory | Pricing | Media | Variants */}
              <div className="flex items-center gap-3 border-b border-white/8 pb-2 text-xs overflow-x-auto scrollbar-hide">
                {['Details', 'Inventory', 'Pricing', 'Media', 'Variants'].map((tab) => (
                  <button
                    type="button"
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`font-semibold transition-colors pb-1 relative whitespace-nowrap ${
                      activeTab === tab ? 'text-white' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {tab}
                    {activeTab === tab && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-white rounded-full" />
                    )}
                  </button>
                ))}
              </div>

              {/* Edit Form */}
              <form onSubmit={handleSave} className="space-y-4 text-xs">
                {activeTab === 'Details' && (
                  <>
                    <div className="space-y-1">
                      <label className="text-neutral-400 text-[11px] font-medium">Product Name</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20 text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-neutral-400 text-[11px] font-medium">Subtitle</label>
                      <input
                        type="text"
                        value={formData.subtitle}
                        onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                        placeholder="Short bottle highlight..."
                        className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20 text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-neutral-400 text-[11px] font-medium">Category</label>
                      <select
                        value={formData.category}
                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg bg-[#0b0b0b] border border-white/10 text-white focus:outline-none text-xs"
                      >
                        <option value="Classic">Classic</option>
                        <option value="Tropical">Tropical</option>
                        <option value="Wellness">Wellness</option>
                        <option value="Detox">Detox</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-neutral-400 text-[11px] font-medium">Description</label>
                      <textarea
                        rows={2}
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        className="w-full p-2.5 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20 text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-neutral-400 text-[11px] font-medium">Ingredients</label>
                      <div className="flex flex-wrap gap-1.5">
                        {formData.ingredients.map((ing, i) => (
                          <span
                            key={`${ing}-${i}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/15 border border-white/20 text-white text-[11px] font-medium"
                          >
                            <span>{ing}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${ing}`}
                              onClick={() => removeIngredient(i)}
                              className="text-neutral-300 hover:text-white"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-1.5 pt-1">
                        <input
                          type="text"
                          value={ingredientDraft}
                          onChange={(e) => setIngredientDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addIngredient();
                            }
                          }}
                          placeholder="Add ingredient..."
                          className="flex-1 h-8 px-2.5 rounded-lg bg-white/5 border border-white/10 text-white text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={addIngredient}
                          className="px-2.5 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
                        >
                          Add
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-neutral-400 text-[11px] font-medium">
                        Nutrition Facts <span className="text-neutral-500">(per 250ml)</span>
                      </label>
                      <div className="grid grid-cols-4 gap-2 text-center">
                        <label className="p-2 rounded-lg bg-white/5 border border-white/5 block">
                          <span className="text-[10px] text-neutral-400 block">Calories</span>
                          <input
                            type="number"
                            min={0}
                            value={formData.nutrition.calories}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                nutrition: { ...formData.nutrition, calories: Number(e.target.value) || 0 },
                              })
                            }
                            className="w-full bg-transparent text-center font-bold text-white text-xs focus:outline-none"
                          />
                        </label>
                        <label className="p-2 rounded-lg bg-white/5 border border-white/5 block">
                          <span className="text-[10px] text-neutral-400 block">Carbs (g)</span>
                          <input
                            type="number"
                            min={0}
                            value={formData.nutrition.carbs}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                nutrition: { ...formData.nutrition, carbs: Number(e.target.value) || 0 },
                              })
                            }
                            className="w-full bg-transparent text-center font-bold text-white text-xs focus:outline-none"
                          />
                        </label>
                        <label className="p-2 rounded-lg bg-white/5 border border-white/5 block">
                          <span className="text-[10px] text-neutral-400 block">Protein (g)</span>
                          <input
                            type="number"
                            min={0}
                            value={formData.nutrition.protein}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                nutrition: { ...formData.nutrition, protein: Number(e.target.value) || 0 },
                              })
                            }
                            className="w-full bg-transparent text-center font-bold text-white text-xs focus:outline-none"
                          />
                        </label>
                        <label className="p-2 rounded-lg bg-white/5 border border-white/5 block">
                          <span className="text-[10px] text-neutral-400 block">Fat (g)</span>
                          <input
                            type="number"
                            min={0}
                            value={formData.nutrition.fat}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                nutrition: { ...formData.nutrition, fat: Number(e.target.value) || 0 },
                              })
                            }
                            className="w-full bg-transparent text-center font-bold text-white text-xs focus:outline-none"
                          />
                        </label>
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'Inventory' && (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-neutral-400 text-[11px] font-medium">Stock Quantity (Bottles)</label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={formData.stock}
                        onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) || 0 })}
                        className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20 text-xs"
                      />
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10">
                      <span className="text-neutral-300">Visible in Catalog</span>
                      <button
                        type="button"
                        onClick={() => setIsActiveToggle(!isActiveToggle)}
                        className="px-2.5 py-1 rounded bg-white/10 text-white font-semibold"
                      >
                        {isActiveToggle ? 'Active' : 'Archived'}
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'Pricing' && (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-neutral-400 text-[11px] font-medium">Retail Price (GH₵)</label>
                      <input
                        type="number"
                        min={1}
                        step="0.50"
                        value={formData.price}
                        onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) || 0 })}
                        className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20 text-xs"
                      />
                    </div>
                    <label className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10 cursor-pointer">
                      <span className="text-neutral-300">Highlight as Best Seller</span>
                      <input
                        type="checkbox"
                        checked={formData.isBestSeller}
                        onChange={(e) => setFormData({ ...formData, isBestSeller: e.target.checked })}
                        className="h-4 w-4"
                      />
                    </label>
                  </div>
                )}

                {activeTab === 'Media' && (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-neutral-400 text-[11px] font-medium">Product Image URL</label>
                      <input
                        type="text"
                        value={formData.image}
                        onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                        placeholder="/products/..."
                        className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none text-xs"
                      />
                    </div>
                    <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-white/5 p-3 cursor-pointer hover:bg-white/10 text-neutral-300">
                      <Upload className="w-4 h-4" />
                      <span>{isUploadingImage ? 'Uploading image...' : 'Upload PNG, JPG, or WEBP (max 5 MB)'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={isUploadingImage}
                        onChange={(e) => void handleImageUpload(e.target.files?.[0])}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                {activeTab === 'Variants' && (
                  <div className="p-3 rounded-lg bg-white/5 border border-white/10 space-y-1.5 text-neutral-300">
                    <p className="font-semibold text-white">Standard Bottle Size (250ml)</p>
                    <p className="text-[11px] text-neutral-400">
                      Online catalog sells 250ml bottles. Wholesale multi-size tiers (250ml, 350ml, 500ml) are configured under Settings / Order Form pricing.
                    </p>
                  </div>
                )}

                {/* Save and Cancel Buttons */}
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-neutral-700 hover:bg-neutral-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-[0_0_15px_rgba(255, 255, 255,0.3)] active:scale-95 disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Saving...' : savedSuccess ? 'Saved!' : 'Save Changes'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFormData(toFormData(selectedProduct));
                      setIsActiveToggle(selectedProduct.isActive);
                      setMobileEditorOpen(false);
                    }}
                    className="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </aside>
        </div>

        <Sheet open={mobileEditorOpen} onOpenChange={setMobileEditorOpen}>
          <SheetContent side="right" className="w-full max-w-md overflow-y-auto bg-[#0c0c0c] border-l border-white/10 p-6 lg:hidden">
            <SheetHeader className="text-left pb-3">
              <SheetTitle>{selectedProduct.id ? `Edit ${selectedProduct.name}` : 'New Product'}</SheetTitle>
              <SheetDescription>Update product details, pricing, stock, or media.</SheetDescription>
            </SheetHeader>
            <form onSubmit={handleSave} className="space-y-3 text-xs pt-2">
              <div className="space-y-1">
                <label className="text-neutral-400 text-[11px] font-medium">Product Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-neutral-400 text-[11px] font-medium">Price (GH₵)</label>
                  <input
                    type="number"
                    min={1}
                    step="0.50"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) || 0 })}
                    className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-neutral-400 text-[11px] font-medium">Stock</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) || 0 })}
                    className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-xs"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-neutral-400 text-[11px] font-medium">Category</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#0b0b0b] border border-white/10 text-white text-xs"
                >
                  <option value="Classic">Classic</option>
                  <option value="Tropical">Tropical</option>
                  <option value="Wellness">Wellness</option>
                  <option value="Detox">Detox</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-neutral-400 text-[11px] font-medium">Description</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full p-2.5 rounded-lg bg-white/5 border border-white/10 text-white text-xs"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-neutral-700 text-white font-bold text-xs"
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileEditorOpen(false)}
                  className="py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-neutral-300 text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          </SheetContent>
        </Sheet>
      {notification && (
        <div
          role="status"
          className="animate-toast-in fixed bottom-6 right-6 z-[80] rounded-xl border border-white/40 bg-[#121212] px-5 py-3 text-xs font-semibold text-white shadow-2xl"
        >
          {notification}
        </div>
      )}
      <AdminReauthDialog {...reauthDialogProps} />
    </AdminPageShell>
  );
}
