'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ShoppingBag, Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { ProductListItem } from '@/lib/types'
import { formatPrice } from '@/lib/format'
import { useCartStore } from '@/lib/stores/cart-store'
import { useAuthStore } from '@/lib/stores/auth-store'
import { useRouter } from 'next/navigation'

interface ProductCardProps {
  product: ProductListItem
}

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart, isLoading } = useCartStore()
  const { isAuthenticated } = useAuthStore()
  const router = useRouter()

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    if (!isAuthenticated) {
      router.push('/login')
      return
    }

    try {
      await addToCart(product.id)
    } catch {
      // Error handled by store
    }
  }

  return (
    <Card className="group overflow-hidden border-0 shadow-none bg-transparent">
      <Link href={`/products/${product.slug}`}>
        <div className="relative aspect-square overflow-hidden rounded-lg bg-secondary">
          {product.primary_image ? (
            <Image
              src={product.primary_image.image}
              alt={product.primary_image.alt_text || product.name}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <ShoppingBag className="h-12 w-12 text-muted-foreground/30" />
            </div>
          )}
          
          {/* Badges */}
          <div className="absolute left-2 top-2 flex flex-col gap-1">
            {product.is_on_sale && (
              <Badge variant="destructive" className="bg-sale text-sale-foreground">
                -{product.discount_percentage}%
              </Badge>
            )}
            {!product.is_in_stock && (
              <Badge variant="secondary">Out of Stock</Badge>
            )}
          </div>

          {/* Quick add button */}
          {product.is_in_stock && (
            <div className="absolute bottom-2 right-2 opacity-0 transition-opacity group-hover:opacity-100">
              <Button
                size="icon"
                className="h-9 w-9 rounded-full shadow-lg"
                onClick={handleAddToCart}
                disabled={isLoading}
              >
                <ShoppingBag className="h-4 w-4" />
                <span className="sr-only">Add to cart</span>
              </Button>
            </div>
          )}
        </div>

        <CardContent className="px-0 pt-3">
          {/* Category */}
          {product.category && (
            <p className="text-xs text-muted-foreground uppercase tracking-wide">
              {product.category.name}
            </p>
          )}

          {/* Name */}
          <h3 className="mt-1 font-medium text-foreground line-clamp-1 group-hover:text-accent transition-colors">
            {product.name}
          </h3>

          {/* Rating */}
          {product.average_rating && (
            <div className="mt-1 flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-accent text-accent" />
              <span className="text-xs text-muted-foreground">
                {product.average_rating} ({product.review_count})
              </span>
            </div>
          )}

          {/* Price */}
          <div className="mt-2 flex items-center gap-2">
            <span className="font-semibold">
              {formatPrice(product.price)}
            </span>
            {product.is_on_sale && product.compare_at_price && (
              <span className="text-sm text-muted-foreground line-through">
                {formatPrice(product.compare_at_price)}
              </span>
            )}
          </div>
        </CardContent>
      </Link>
    </Card>
  )
}
