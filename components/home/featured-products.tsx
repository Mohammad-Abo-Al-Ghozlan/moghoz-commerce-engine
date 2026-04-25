'use client'

import useSWR from 'swr'
import { api } from '@/lib/api'
import { ProductGrid } from '@/components/product/product-grid'
import { Skeleton } from '@/components/ui/skeleton'

export function FeaturedProducts() {
  const { data: products, isLoading } = useSWR(
    'featured-products',
    () => api.getFeaturedProducts()
  )

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="aspect-square rounded-lg" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </div>
    )
  }

  if (!products || products.length === 0) {
    return (
      <p className="text-center text-muted-foreground py-8">
        No featured products available at the moment.
      </p>
    )
  }

  return <ProductGrid products={products} />
}
