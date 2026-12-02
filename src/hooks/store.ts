'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Product, CartItem, User } from '@/types';
import { DELIVERY_FEE, FREE_DELIVERY_THRESHOLD } from '@/lib/data';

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

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (product, quantity = 1) => {
        const items = get().items;
        const existing = items.find(item => item.productId === product.id);
        if (existing) {
          set({ items: items.map(item => item.id === existing.id ? { ...item, quantity: item.quantity + quantity } : item) });
        } else {
          const newItem: CartItem = {
            id: `cart-${Date.now()}`,
            productId: product.id,
            product,
            quantity,
            addedAt: new Date().toISOString(),
          };
          set({ items: [...items, newItem] });
        }
      },
      removeItem: (id) => set({ items: get().items.filter(item => item.id !== id) }),
      updateQuantity: (id, quantity) => {
        if (quantity <= 0) {
          set({ items: get().items.filter(item => item.id !== id) });
        } else {
          set({ items: get().items.map(item => item.id === id ? { ...item, quantity } : item) });
        }
      },
      clearCart: () => set({ items: [] }),
      get subtotal() {
        return get().items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
      },
      get deliveryFee() {
        const subtotal = get().subtotal;
        return subtotal > FREE_DELIVERY_THRESHOLD || subtotal === 0 ? 0 : DELIVERY_FEE;
      },
      get total() {
        return get().subtotal + get().deliveryFee;
      },
    }),
    {
      name: 'brielle-cart',
      partialize: (state) => ({ items: state.items }),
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
