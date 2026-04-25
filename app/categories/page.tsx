import Link from 'next/link'
import { CategoryGrid } from '@/components/home/category-grid'
import { Button } from '@/components/ui/button'

export default function CategoriesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Categories</h1>
          <p className="mt-2 text-muted-foreground">
            Browse products by category.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/products">All Products</Link>
        </Button>
      </div>

      <div className="mt-8">
        <CategoryGrid limit={null} />
      </div>
    </div>
  )
}
