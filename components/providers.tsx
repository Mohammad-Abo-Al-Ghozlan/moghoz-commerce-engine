'use client'

import { useEffect } from 'react'
import { useAuthStore } from '@/lib/stores/auth-store'
import { useCartStore } from '@/lib/stores/cart-store'
import { CartDrawer } from '@/components/layout/cart-drawer'

export function Providers({ children }: { children: React.ReactNode }) {
  const { fetchProfile, isAuthenticated } = useAuthStore()
  const { fetchCart } = useCartStore()

  useEffect(() => {
    // Fetch user profile if token exists
    fetchProfile()
  }, [fetchProfile])

  useEffect(() => {
    // Fetch cart when authenticated
    if (isAuthenticated) {
      fetchCart()
    }
  }, [isAuthenticated, fetchCart])

  return (
    <>
      {children}
      <CartDrawer />
    </>
  )
}
