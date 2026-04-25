import { create } from 'zustand'
import type { Cart, CartItem } from '@/lib/types'
import { api } from '@/lib/api'

interface CartState {
  cart: Cart | null
  isLoading: boolean
  error: string | null
  isOpen: boolean
  
  // Actions
  fetchCart: () => Promise<void>
  addToCart: (productId: number, quantity?: number, variantId?: number) => Promise<void>
  updateQuantity: (itemId: number, quantity: number) => Promise<void>
  removeItem: (itemId: number) => Promise<void>
  clearCart: () => Promise<void>
  openCart: () => void
  closeCart: () => void
  toggleCart: () => void
  clearError: () => void
}

export const useCartStore = create<CartState>((set, get) => ({
  cart: null,
  isLoading: false,
  error: null,
  isOpen: false,

  fetchCart: async () => {
    if (!api.isAuthenticated()) {
      set({ cart: null })
      return
    }
    set({ isLoading: true, error: null })
    try {
      const cart = await api.getCart()
      set({ cart, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch cart',
        isLoading: false,
      })
    }
  },

  addToCart: async (productId, quantity = 1, variantId) => {
    set({ isLoading: true, error: null })
    try {
      const cart = await api.addToCart(productId, quantity, variantId)
      set({ cart, isLoading: false, isOpen: true })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to add to cart',
        isLoading: false,
      })
      throw error
    }
  },

  updateQuantity: async (itemId, quantity) => {
    const currentCart = get().cart
    if (!currentCart) return
    
    // Optimistic update
    const optimisticCart = {
      ...currentCart,
      items: currentCart.items.map((item) =>
        item.id === itemId ? { ...item, quantity } : item
      ),
    }
    set({ cart: optimisticCart })

    try {
      const cart = await api.updateCartItem(itemId, quantity)
      set({ cart })
    } catch (error) {
      // Revert on error
      set({
        cart: currentCart,
        error: error instanceof Error ? error.message : 'Failed to update quantity',
      })
    }
  },

  removeItem: async (itemId) => {
    const currentCart = get().cart
    if (!currentCart) return

    // Optimistic update
    const optimisticCart = {
      ...currentCart,
      items: currentCart.items.filter((item) => item.id !== itemId),
    }
    set({ cart: optimisticCart })

    try {
      const cart = await api.removeFromCart(itemId)
      set({ cart })
    } catch (error) {
      // Revert on error
      set({
        cart: currentCart,
        error: error instanceof Error ? error.message : 'Failed to remove item',
      })
    }
  },

  clearCart: async () => {
    set({ isLoading: true, error: null })
    try {
      const cart = await api.clearCart()
      set({ cart, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to clear cart',
        isLoading: false,
      })
    }
  },

  openCart: () => set({ isOpen: true }),
  closeCart: () => set({ isOpen: false }),
  toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),
  clearError: () => set({ error: null }),
}))
