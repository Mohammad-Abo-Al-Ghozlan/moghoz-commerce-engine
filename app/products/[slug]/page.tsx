'use client'

import { use, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { ChevronLeft, Minus, Plus, ShoppingBag, Star, Truck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { ProductGrid } from '@/components/product/product-grid'
import { api } from '@/lib/api'
import { formatPrice, formatDate } from '@/lib/format'
import { useCartStore } from '@/lib/stores/cart-store'
import { useAuthStore } from '@/lib/stores/auth-store'

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = use(params)
  const router = useRouter()
  const [quantity, setQuantity] = useState(1)
  const [selectedVariant, setSelectedVariant] = useState<number | null>(null)
  const [selectedImage, setSelectedImage] = useState(0)

  const { data: product, isLoading, error } = useSWR(
    ['product', slug],
    () => api.getProduct(slug)
  )

  const { addToCart, isLoading: cartLoading } = useCartStore()
  const { isAuthenticated } = useAuthStore()

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      router.push('/login')
      return
    }

    if (!product) return

    try {
      await addToCart(product.id, quantity, selectedVariant || undefined)
    } catch {
      // Error handled by store
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold">Product Not Found</h1>
        <p className="mt-2 text-muted-foreground">
          The product you&apos;re looking for doesn&apos;t exist.
        </p>
        <Button asChild className="mt-4">
          <Link href="/products">Back to Products</Link>
        </Button>
      </div>
    )
  }

  if (isLoading || !product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="lg:grid lg:grid-cols-2 lg:gap-12">
          <Skeleton className="aspect-square rounded-lg" />
          <div className="mt-8 lg:mt-0 space-y-4">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-6 w-1/4" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    )
  }

  const images = product.images.length > 0 ? product.images : [product.primary_image].filter(Boolean)
  const currentImage = images[selectedImage]

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav className="mb-8">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/products">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Products
          </Link>
        </Button>
      </nav>

      <div className="lg:grid lg:grid-cols-2 lg:gap-12">
        {/* Images */}
        <div className="space-y-4">
          {/* Main image */}
          <div className="relative aspect-square overflow-hidden rounded-lg bg-secondary">
            {currentImage ? (
              <Image
                src={currentImage.image}
                alt={currentImage.alt_text || product.name}
                fill
                className="object-cover"
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <ShoppingBag className="h-24 w-24 text-muted-foreground/30" />
              </div>
            )}
            {/* Badges */}
            <div className="absolute left-4 top-4 flex flex-col gap-2">
              {product.is_on_sale && (
                <Badge variant="destructive" className="bg-sale">
                  -{product.discount_percentage}% OFF
                </Badge>
              )}
              {!product.is_in_stock && (
                <Badge variant="secondary">Out of Stock</Badge>
              )}
              {product.is_low_stock && product.is_in_stock && (
                <Badge variant="outline">Low Stock</Badge>
              )}
            </div>
          </div>

          {/* Thumbnails */}
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {images.map((img, index) => (
                <button
                  key={img?.id || index}
                  onClick={() => setSelectedImage(index)}
                  className={`relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg border-2 transition-colors ${
                    selectedImage === index
                      ? 'border-accent'
                      : 'border-transparent'
                  }`}
                >
                  {img && (
                    <Image
                      src={img.image}
                      alt={img.alt_text || `${product.name} - Image ${index + 1}`}
                      fill
                      className="object-cover"
                      sizes="80px"
                    />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product info */}
        <div className="mt-8 lg:mt-0">
          {/* Category */}
          {product.category && (
            <Link
              href={`/products?category=${product.category.slug}`}
              className="text-sm text-muted-foreground hover:text-accent transition-colors"
            >
              {product.category.name}
            </Link>
          )}

          {/* Name */}
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{product.name}</h1>

          {/* Rating */}
          {product.average_rating && (
            <div className="mt-3 flex items-center gap-2">
              <div className="flex">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-5 w-5 ${
                      i < Math.floor(product.average_rating!)
                        ? 'fill-accent text-accent'
                        : 'fill-muted text-muted'
                    }`}
                  />
                ))}
              </div>
              <span className="text-sm text-muted-foreground">
                {product.average_rating} ({product.review_count} reviews)
              </span>
            </div>
          )}

          {/* Price */}
          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-bold">{formatPrice(product.price)}</span>
            {product.is_on_sale && product.compare_at_price && (
              <span className="text-lg text-muted-foreground line-through">
                {formatPrice(product.compare_at_price)}
              </span>
            )}
          </div>

          {/* Short description */}
          {product.short_description && (
            <p className="mt-4 text-muted-foreground">{product.short_description}</p>
          )}

          <Separator className="my-6" />

          {/* Variants */}
          {product.variants.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-medium mb-3">Options</h3>
              <div className="flex flex-wrap gap-2">
                {product.variants
                  .filter((v) => v.is_active)
                  .map((variant) => (
                    <Button
                      key={variant.id}
                      variant={selectedVariant === variant.id ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setSelectedVariant(variant.id)}
                      disabled={variant.stock_quantity === 0}
                    >
                      {variant.name}
                      {variant.stock_quantity === 0 && ' (Out of stock)'}
                    </Button>
                  ))}
              </div>
            </div>
          )}

          {/* Quantity & Add to cart */}
          <div className="flex items-center gap-4">
            <div className="flex items-center border rounded-lg">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-12 text-center">{quantity}</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setQuantity(quantity + 1)}
                disabled={quantity >= product.stock_quantity}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <Button
              size="lg"
              className="flex-1"
              onClick={handleAddToCart}
              disabled={!product.is_in_stock || cartLoading}
            >
              <ShoppingBag className="mr-2 h-5 w-5" />
              {product.is_in_stock ? 'Add to Cart' : 'Out of Stock'}
            </Button>
          </div>

          {/* Shipping info */}
          <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Truck className="h-4 w-4" />
            <span>Free shipping on orders over $50</span>
          </div>

          {/* SKU */}
          <p className="mt-4 text-xs text-muted-foreground">SKU: {product.sku}</p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="description" className="mt-12">
        <TabsList>
          <TabsTrigger value="description">Description</TabsTrigger>
          <TabsTrigger value="reviews">
            Reviews ({product.review_count})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="description" className="mt-6">
          <div className="prose prose-neutral max-w-none dark:prose-invert">
            <p>{product.description}</p>
          </div>
        </TabsContent>
        <TabsContent value="reviews" className="mt-6">
          {product.reviews.length > 0 ? (
            <div className="space-y-6">
              {product.reviews.map((review) => (
                <div key={review.id} className="border-b pb-6 last:border-0">
                  <div className="flex items-center gap-2">
                    <div className="flex">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-4 w-4 ${
                            i < review.rating
                              ? 'fill-accent text-accent'
                              : 'fill-muted text-muted'
                          }`}
                        />
                      ))}
                    </div>
                    {review.is_verified_purchase && (
                      <Badge variant="secondary" className="text-xs">
                        Verified Purchase
                      </Badge>
                    )}
                  </div>
                  <h4 className="mt-2 font-medium">{review.title}</h4>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {review.comment}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    By {review.user.full_name || review.user.username} on{' '}
                    {formatDate(review.created_at)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">No reviews yet.</p>
          )}
        </TabsContent>
      </Tabs>

      {/* Related products */}
      {product.related_products && product.related_products.length > 0 && (
        <section className="mt-16">
          <h2 className="text-2xl font-bold tracking-tight mb-6">
            Related Products
          </h2>
          <ProductGrid products={product.related_products} />
        </section>
      )}
    </div>
  )
}
