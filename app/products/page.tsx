'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import useSWR from 'swr'
import { api } from '@/lib/api'
import { ProductGrid } from '@/components/product/product-grid'
import { ProductFilters } from '@/components/product/product-filters'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'

function ProductsContent() {
  const searchParams = useSearchParams()
  
  const params = {
    category: searchParams.get('category') || undefined,
    min_price: searchParams.get('min_price') ? Number(searchParams.get('min_price')) : undefined,
    max_price: searchParams.get('max_price') ? Number(searchParams.get('max_price')) : undefined,
    is_featured: searchParams.get('is_featured') === 'true' || undefined,
    in_stock: searchParams.get('in_stock') === 'true' || undefined,
    on_sale: searchParams.get('on_sale') === 'true' || undefined,
    search: searchParams.get('search') || undefined,
    ordering: searchParams.get('ordering') || '-created_at',
    page: searchParams.get('page') ? Number(searchParams.get('page')) : 1,
  }

  const { data: productsData, isLoading: productsLoading } = useSWR(
    ['products', params],
    () => api.getProducts(params)
  )

  const { data: categories } = useSWR('categories', () => api.getCategories())

  const products = productsData?.results || []
  const totalCount = productsData?.count || 0
  const hasNext = !!productsData?.next
  const hasPrevious = !!productsData?.previous
  const currentPage = params.page || 1
  const totalPages = Math.ceil(totalCount / 12)

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Products</h1>
        {params.search && (
          <p className="mt-2 text-muted-foreground">
            Search results for &quot;{params.search}&quot;
          </p>
        )}
        {params.category && (
          <p className="mt-2 text-muted-foreground">
            Showing products in {params.category}
          </p>
        )}
      </div>

      <div className="lg:grid lg:grid-cols-4 lg:gap-8">
        {/* Filters - Desktop */}
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <h2 className="text-lg font-semibold mb-4">Filters</h2>
            <ProductFilters categories={categories} />
          </div>
        </aside>

        {/* Products */}
        <div className="lg:col-span-3">
          {/* Mobile filters & Sort */}
          <div className="mb-6 lg:hidden">
            <ProductFilters categories={categories} totalCount={totalCount} />
          </div>

          {/* Desktop sort & count */}
          <div className="hidden lg:flex items-center justify-between mb-6">
            <p className="text-sm text-muted-foreground">
              {totalCount} {totalCount === 1 ? 'product' : 'products'}
            </p>
            <ProductFilters totalCount={totalCount} />
          </div>

          {productsLoading ? (
            <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-3">
                  <Skeleton className="aspect-square rounded-lg" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ))}
            </div>
          ) : (
            <>
              <ProductGrid products={products} />

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-8">
                  <Pagination>
                    <PaginationContent>
                      {hasPrevious && (
                        <PaginationItem>
                          <PaginationPrevious
                            href={`/products?${new URLSearchParams({
                              ...Object.fromEntries(
                                Object.entries(params).filter(
                                  ([_, v]) => v !== undefined
                                ).map(([k, v]) => [k, String(v)])
                              ),
                              page: String(currentPage - 1),
                            }).toString()}`}
                          />
                        </PaginationItem>
                      )}
                      {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
                        const pageNum = i + 1
                        return (
                          <PaginationItem key={pageNum}>
                            <PaginationLink
                              href={`/products?${new URLSearchParams({
                                ...Object.fromEntries(
                                  Object.entries(params).filter(
                                    ([_, v]) => v !== undefined
                                  ).map(([k, v]) => [k, String(v)])
                                ),
                                page: String(pageNum),
                              }).toString()}`}
                              isActive={currentPage === pageNum}
                            >
                              {pageNum}
                            </PaginationLink>
                          </PaginationItem>
                        )
                      })}
                      {hasNext && (
                        <PaginationItem>
                          <PaginationNext
                            href={`/products?${new URLSearchParams({
                              ...Object.fromEntries(
                                Object.entries(params).filter(
                                  ([_, v]) => v !== undefined
                                ).map(([k, v]) => [k, String(v)])
                              ),
                              page: String(currentPage + 1),
                            }).toString()}`}
                          />
                        </PaginationItem>
                      )}
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Skeleton className="h-10 w-48 mb-8" />
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <Skeleton className="aspect-square rounded-lg" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        </div>
      }
    >
      <ProductsContent />
    </Suspense>
  )
}
