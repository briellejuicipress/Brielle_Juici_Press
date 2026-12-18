'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Product, CartItem, User } from '@/types';
import {
  DEFAULT_DELIVERY_FEE,
  DEFAULT_FREE_DELIVERY_THRESHOLD,
} from '@/lib/commerce/catalog-constants';

interface CartState {
  items: CartItem[];
  addItem: (product: Product, quantity?: number) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  subtotal: number;
  deliveryFee: number;
  total: number;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  login: (user: User) => void;
  logout: () => void;
  updateUser: (user: Partial<User>) => void;
}

interface UIState {
  viewMode: 'customer' | 'admin';
  sidebarCollapsed: boolean;
  sidebarOpen: boolean;
  setViewMode: (mode: 'customer' | 'admin') => void;
  toggleSidebarCollapse: () => void;
  setSidebarOpen: (open: boolean) => void;
}

interface CheckoutState {
  step: 1 | 2 | 3;
  deliveryInfo: {
    name: string;
    phone: string;
    address: string;
    area: string;
    instructions: string;
  };
  paymentMethod: 'mobile_money' | 'card' | 'bank_transfer' | 'cash_on_delivery';
  setStep: (step: 1 | 2 | 3) => void;
  setDeliveryInfo: (info: Partial<CheckoutState['deliveryInfo']>) => void;
  setPaymentMethod: (method: CheckoutState['paymentMethod']) => void;
  reset: () => void;
}

function computeTotals(items: CartItem[]) {
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const deliveryFee =
    subtotal > DEFAULT_FREE_DELIVERY_THRESHOLD || subtotal === 0 ? 0 : DEFAULT_DELIVERY_FEE;
  return {
    items,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
  };
}

function clampQty(product: Product, requestedQty: number): number {
  if (product.trackInventory && product.stockQuantity > 0) {
    return Math.min(requestedQty, product.stockQuantity);
  }
  return requestedQty;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      subtotal: 0,
      deliveryFee: 0,
      total: 0,
      addItem: (product, quantity = 1) => {
        if (product.trackInventory && product.stockQuantity <= 0) return;
        const items = get().items;
        const existing = items.find(item => item.productId === product.id);
        if (existing) {
          const nextItems = items.map(item =>
            item.id === existing.id
              ? { ...item, product, quantity: clampQty(product, item.quantity + quantity) }
              : item
          );
          set(computeTotals(nextItems));
        } else {
          const newItem: CartItem = {
            id: `cart-${Date.now()}`,
            productId: product.id,
            product,
            quantity: clampQty(product, Math.max(1, quantity)),
            addedAt: new Date().toISOString(),
          };
          set(computeTotals([...items, newItem]));
        }
      },
      removeItem: (id) => set(computeTotals(get().items.filter(item => item.id !== id))),
      updateQuantity: (id, quantity) => {
        if (quantity <= 0) {
          set(computeTotals(get().items.filter(item => item.id !== id)));
        } else {
          const nextItems = get().items.map(item =>
            item.id === id ? { ...item, quantity: clampQty(item.product, quantity) } : item
          );
          set(computeTotals(nextItems));
        }
      },
      clearCart: () => set({ items: [], subtotal: 0, deliveryFee: 0, total: 0 }),
    }),
    {
      name: 'brielle-cart',
      partialize: (state) => ({ items: state.items }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const totals = computeTotals(state.items ?? []);
          state.subtotal = totals.subtotal;
          state.deliveryFee = totals.deliveryFee;
          state.total = totals.total;
        }
      },
    }
  )
);

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      login: (user) => set({ user, isAuthenticated: true }),
      logout: () => set({ user: null, isAuthenticated: false }),
      updateUser: (userData) => set((state) => ({ user: state.user ? { ...state.user, ...userData } : null })),
    }),
    {
      name: 'brielle-auth',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      viewMode: 'customer',
      sidebarCollapsed: false,
      sidebarOpen: false,
      setViewMode: (mode) => set({ viewMode: mode }),
      toggleSidebarCollapse: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
    }),
    {
      name: 'brielle-ui',
      partialize: (state) => ({ viewMode: state.viewMode, sidebarCollapsed: state.sidebarCollapsed }),
    }
  )
);

export const useCheckoutStore = create<CheckoutState>()(
  persist(
    (set) => ({
      step: 1,
      deliveryInfo: {
        name: '',
        phone: '',
        address: '',
        area: '',
        instructions: '',
      },
      paymentMethod: 'mobile_money',
      setStep: (step) => set({ step }),
      setDeliveryInfo: (info) => set((state) => ({ deliveryInfo: { ...state.deliveryInfo, ...info } })),
      setPaymentMethod: (method) => set({ paymentMethod: method }),
      reset: () => set({
        step: 1,
        deliveryInfo: { name: '', phone: '', address: '', area: '', instructions: '' },
        paymentMethod: 'mobile_money',
      }),
    }),
    {
      name: 'brielle-checkout',
      partialize: (state) => ({
        step: state.step,
        deliveryInfo: state.deliveryInfo,
        paymentMethod: state.paymentMethod,
      }),
    }
  )
);
