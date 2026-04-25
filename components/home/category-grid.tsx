'use client'

import Link from 'next/link'
import Image from 'next/image'
import useSWR from 'swr'
import { ArrowRight, Folder } from 'lucide-react'
import { api } from '@/lib/api'
import { Skeleton } from '@/components/ui/skeleton'

interface CategoryGridProps {
  limit?: number | null
}

export function CategoryGrid({ limit = 8 }: CategoryGridProps) {
  const { data: categories, isLoading } = useSWR(
    'categories',
    () => api.getCategories()
  )

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[4/3] rounded-lg" />
        ))}
      </div>
    )
  }

  if (!categories || categories.length === 0) {
    return (
      <p className="text-center text-muted-foreground py-8">
        No categories available at the moment.
      </p>
    )
  }

  const visibleCategories =
    typeof limit === 'number' ? categories.slice(0, limit) : categories

  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
      {visibleCategories.map((category) => (
        <Link
          key={category.id}
          href={`/products?category=${category.slug}`}
          className="group relative aspect-[4/3] overflow-hidden rounded-lg bg-card"
        >
          {category.image ? (
            <Image
              src={category.image}
              alt={category.name}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              sizes="(max-width: 640px) 50vw, 25vw"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-secondary">
              <Folder className="h-12 w-12 text-muted-foreground/30" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-foreground/80 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <h3 className="font-medium text-primary-foreground">
              {category.name}
            </h3>
            <p className="mt-1 flex items-center text-sm text-primary-foreground/80">
              {category.product_count} products
              <ArrowRight className="ml-1 h-3 w-3 transition-transform group-hover:translate-x-1" />
            </p>
          </div>
        </Link>
      ))}
    </div>
  )
}
