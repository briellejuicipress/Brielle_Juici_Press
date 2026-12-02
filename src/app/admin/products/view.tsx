'use client';

import * as React from 'react';
import Image from 'next/image';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import type { CatalogProduct, ProductInput } from '@/lib/commerce/types';
import {
  Plus, Download, Grid, List, Check, Minus, MoreVertical, ArrowLeft, Save } from 'lucide-react';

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
    category: product.category,
    description: product.description,
    price: product.price,
    stock: product.stock,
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
  const [isActiveToggle, setIsActiveToggle] = React.useState(true);

  // Editable Form State
  const [formData, setFormData] = React.useState(() => toFormData(EMPTY_PRODUCT));

  const [quantities, setQuantities] = React.useState<Record<string, number>>({
    '1': 1,
    '2': 1,
    '3': 1,
    '4': 1,
    '5': 1,
    '6': 1,
    '7': 1,
    '8': 1,
  });

  const [savedSuccess, setSavedSuccess] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [notification, setNotification] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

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

  const updateQty = (id: string, delta: number) => {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(1, (prev[id] || 1) + delta),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const isNew = selectedProduct.id === '';
    const slug = isNew ? slugify(formData.name) : selectedProduct.slug;
    if (!slug) {
      showNotification('Please enter a product name.');
      return;
    }

    const payload: ProductInput = {
      name: formData.name,
      slug,
      subtitle: isNew ? formData.description.slice(0, 300) : selectedProduct.subtitle,
      description: formData.description,
      category: formData.category,
      price: Number(formData.price),
      stock: Number(formData.stock),
      image: selectedProduct.image,
      ingredients: formData.ingredients,
      nutrition: formData.nutrition,
      isBestSeller: selectedProduct.isBestSeller,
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
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Unable to save product');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (product: CatalogProduct) => {
    if (!product.id || !window.confirm(`Remove ${product.name}?`)) return;
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(product.id)}`, {
        method: 'DELETE',
      });
      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        archived?: boolean;
        error?: string;
      };
      if (!response.ok || !data.success) throw new Error(data.error ?? 'Unable to remove product');
      setProducts((current) => current.filter((item) => item.id !== product.id));
      if (selectedProduct.id === product.id) setSelectedProduct(EMPTY_PRODUCT);
      showNotification(data.archived ? 'Product archived' : 'Product deleted');
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Unable to remove product');
    }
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

  const filteredProducts = React.useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.subtitle.toLowerCase().includes(searchQuery.toLowerCase());

      if (activeCategory === 'All Products') return matchesSearch;
      return matchesSearch && product.category.toLowerCase() === activeCategory.split(' ')[0].toLowerCase();
    });
  }, [products, activeCategory, searchQuery]);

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
                  onClick={() => setSelectedProduct(EMPTY_PRODUCT)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-white text-black text-xs font-bold transition-all shadow-[0_0_15px_rgba(255, 255, 255,0.3)]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Product</span>
                </button>
                <button className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-neutral-300 hover:text-white transition-colors">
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
                <button className="p-1.5 rounded bg-white/20 text-white">
                  <Grid className="w-3.5 h-3.5" />
                </button>
                <button className="p-1.5 rounded text-neutral-500 hover:text-neutral-300">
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

            {/* Product Cards Grid (Exact 2x4 Layout from Image 3) */}
            {!isLoading && !loadError && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredProducts.map((product) => {
                const qty = quantities[product.id] || 1;
                const isSelected = selectedProduct.id === product.id;

                return (
                  <div
                    key={product.id}
                    onClick={() => setSelectedProduct(product)}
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
                        <span>In Stock ({product.stock})</span>
                      </p>
                    </div>

                    {/* Quantity Selector + Edit Button */}
                    <div className="flex items-center gap-2 pt-2 border-t border-white/5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center bg-white/5 border border-white/10 rounded-lg px-1.5 py-1">
                        <button
                          onClick={() => updateQty(product.id, -1)}
                          className="text-neutral-400 hover:text-white p-0.5"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center text-xs font-semibold text-white">
                          {qty}
                        </span>
                        <button
                          onClick={() => updateQty(product.id, 1)}
                          className="text-neutral-400 hover:text-white p-0.5"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        onClick={() => setSelectedProduct(product)}
                        className="flex-1 py-1.5 px-3 rounded-lg bg-neutral-700/80 hover:bg-neutral-700 text-white text-xs font-bold transition-all text-center"
                      >
                        Edit
                      </button>

                      <button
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
                    src={selectedProduct.image}
                    alt={selectedProduct.name}
                    fill
                    sizes="(max-width: 640px) 100vw, 400px"
                    className="object-cover"
                />
                {selectedProduct.isBestSeller && (
                  <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-white text-black">
                    Best Seller
                  </span>
                )}
              </div>

              {/* Product Header Information */}
              <div>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white/5 text-neutral-300">
                  {selectedProduct.category}
                </span>
                <h2 className="text-xl font-bold text-white mt-1">{selectedProduct.name}</h2>
                <p className="text-xs text-neutral-400">{selectedProduct.subtitle}</p>

                <div className="flex items-center justify-between mt-3">
                  <p className="text-xl font-black text-white">
                    GH₵ {selectedProduct.price.toFixed(2)}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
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
                  <span>In Stock ({selectedProduct.stock})</span>
                </p>
              </div>

              {/* Tabs: Details | Inventory | Pricing | Media | Variants */}
              <div className="flex items-center gap-3 border-b border-white/8 pb-2 text-xs">
                {['Details', 'Inventory', 'Pricing', 'Media', 'Variants'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`font-semibold transition-colors pb-1 relative ${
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
                {/* Product Name */}
                <div className="space-y-1">
                  <label className="text-neutral-400 text-[11px] font-medium">Product Name</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20 text-xs"
                  />
                </div>

                {/* Category Dropdown */}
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

                {/* Description */}
                <div className="space-y-1">
                  <label className="text-neutral-400 text-[11px] font-medium">Description</label>
                  <textarea
                    rows={2}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full p-2.5 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/20 text-xs"
                  />
                </div>

                {/* Ingredients Tags */}
                <div className="space-y-1.5">
                  <label className="text-neutral-400 text-[11px] font-medium">Ingredients</label>
                  <div className="flex flex-wrap gap-1.5">
                    {formData.ingredients.map((ing, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-md bg-white/15 border border-white/20 text-white text-[11px] font-medium"
                      >
                        {ing}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Nutrition Facts Table (per 250ml) */}
                <div className="space-y-1.5">
                  <label className="text-neutral-400 text-[11px] font-medium">
                    Nutrition Facts <span className="text-neutral-500">(per 250ml)</span>
                  </label>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="p-2 rounded-lg bg-white/5 border border-white/5">
                      <p className="text-[10px] text-neutral-400">Calories</p>
                      <p className="font-bold text-white text-xs">{formData.nutrition.calories}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-white/5 border border-white/5">
                      <p className="text-[10px] text-neutral-400">Carbs</p>
                      <p className="font-bold text-white text-xs">{formData.nutrition.carbs}g</p>
                    </div>
                    <div className="p-2 rounded-lg bg-white/5 border border-white/5">
                      <p className="text-[10px] text-neutral-400">Protein</p>
                      <p className="font-bold text-white text-xs">{formData.nutrition.protein}g</p>
                    </div>
                    <div className="p-2 rounded-lg bg-white/5 border border-white/5">
                      <p className="text-[10px] text-neutral-400">Fat</p>
                      <p className="font-bold text-white text-xs">{formData.nutrition.fat}g</p>
                    </div>
                  </div>
                </div>

                {/* Save and Cancel Buttons */}
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-neutral-700 hover:bg-neutral-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-[0_0_15px_rgba(255, 255, 255,0.3)] active:scale-95"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Saving...' : savedSuccess ? 'Saved!' : 'Save Changes'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFormData(toFormData(selectedProduct));
                      setIsActiveToggle(selectedProduct.isActive);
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
      {notification && (
        <div
          role="status"
          className="animate-toast-in fixed bottom-6 right-6 z-[80] rounded-xl border border-white/40 bg-[#121212] px-5 py-3 text-xs font-semibold text-white shadow-2xl"
        >
          {notification}
        </div>
      )}
    </AdminPageShell>
  );
}
