'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Filter, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import type { Category } from '@/lib/types'
import { useState, useCallback } from 'react'

interface ProductFiltersProps {
  categories?: Category[]
  totalCount?: number
}

const ALL_CATEGORIES_VALUE = '__all__'

const sortOptions = [
  { value: '-created_at', label: 'Newest' },
  { value: 'price', label: 'Price: Low to High' },
  { value: '-price', label: 'Price: High to Low' },
  { value: 'name', label: 'Name: A to Z' },
  { value: '-name', label: 'Name: Z to A' },
]

export function ProductFilters({ categories = [], totalCount }: ProductFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isOpen, setIsOpen] = useState(false)

  const currentCategory = searchParams.get('category') || ALL_CATEGORIES_VALUE
  const currentSort = searchParams.get('ordering') || '-created_at'
  const currentMinPrice = searchParams.get('min_price') || ''
  const currentMaxPrice = searchParams.get('max_price') || ''
  const currentInStock = searchParams.get('in_stock') === 'true'
  const currentOnSale = searchParams.get('on_sale') === 'true'

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString())
      
      Object.entries(updates).forEach(([key, value]) => {
        if (value === null || value === '') {
          params.delete(key)
        } else {
          params.set(key, value)
        }
      })
      
      // Reset to page 1 when filters change
      params.delete('page')
      
      router.push(`/products?${params.toString()}`)
    },
    [router, searchParams]
  )

  const clearFilters = () => {
    router.push('/products')
    setIsOpen(false)
  }

  const hasCategoryFilter = currentCategory !== ALL_CATEGORIES_VALUE
  const hasActiveFilters =
    hasCategoryFilter ||
    currentMinPrice ||
    currentMaxPrice ||
    currentInStock ||
    currentOnSale

  const FiltersContent = () => (
    <div className="space-y-6">
      {/* Category */}
      {categories.length > 0 && (
        <div>
          <Label className="text-sm font-medium">Category</Label>
          <Select
            value={currentCategory}
            onValueChange={(value) =>
              updateParams({
                category: value === ALL_CATEGORIES_VALUE ? null : value,
              })
            }
          >
            <SelectTrigger className="mt-2">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATEGORIES_VALUE}>All Categories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.slug}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Price Range */}
      <div>
        <Label className="text-sm font-medium">Price Range</Label>
        <div className="mt-2 flex items-center gap-2">
          <Input
            type="number"
            placeholder="Min"
            value={currentMinPrice}
            onChange={(e) => updateParams({ min_price: e.target.value || null })}
            className="w-24"
          />
          <span className="text-muted-foreground">to</span>
          <Input
            type="number"
            placeholder="Max"
            value={currentMaxPrice}
            onChange={(e) => updateParams({ max_price: e.target.value || null })}
            className="w-24"
          />
        </div>
      </div>

      {/* Checkboxes */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Checkbox
            id="in_stock"
            checked={currentInStock}
            onCheckedChange={(checked) =>
              updateParams({ in_stock: checked ? 'true' : null })
            }
          />
          <Label htmlFor="in_stock" className="text-sm cursor-pointer">
            In Stock Only
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id="on_sale"
            checked={currentOnSale}
            onCheckedChange={(checked) =>
              updateParams({ on_sale: checked ? 'true' : null })
            }
          />
          <Label htmlFor="on_sale" className="text-sm cursor-pointer">
            On Sale
          </Label>
        </div>
      </div>

      {hasActiveFilters && (
        <>
          <Separator />
          <Button variant="outline" className="w-full" onClick={clearFilters}>
            <X className="mr-2 h-4 w-4" />
            Clear Filters
          </Button>
        </>
      )}
    </div>
  )

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        {/* Mobile filter button */}
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm" className="lg:hidden">
              <SlidersHorizontal className="mr-2 h-4 w-4" />
              Filters
              {hasActiveFilters && (
                <span className="ml-2 h-5 w-5 rounded-full bg-accent text-accent-foreground text-xs flex items-center justify-center">
                  !
                </span>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-80">
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
            </SheetHeader>
            <div className="mt-6">
              <FiltersContent />
            </div>
          </SheetContent>
        </Sheet>

        {/* Desktop filters */}
        <div className="hidden lg:block">
          <FiltersContent />
        </div>

        {/* Results count */}
        {totalCount !== undefined && (
          <p className="text-sm text-muted-foreground">
            {totalCount} {totalCount === 1 ? 'product' : 'products'}
          </p>
        )}
      </div>

      {/* Sort */}
      <Select
        value={currentSort}
        onValueChange={(value) => updateParams({ ordering: value })}
      >
        <SelectTrigger className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {sortOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
