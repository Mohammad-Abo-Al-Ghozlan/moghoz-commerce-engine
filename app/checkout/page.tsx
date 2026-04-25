'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Loader2, ShoppingBag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCartStore } from '@/lib/stores/cart-store'
import { useAuthStore } from '@/lib/stores/auth-store'
import { api } from '@/lib/api'
import { formatPrice } from '@/lib/format'

const countries = [
  { code: 'US', name: 'United States' },
  { code: 'CA', name: 'Canada' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'AU', name: 'Australia' },
]

export default function CheckoutPage() {
  const router = useRouter()
  const { cart, fetchCart } = useCartStore()
  const { user, isAuthenticated } = useAuthStore()

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [billingDifferent, setBillingDifferent] = useState(false)

  const [shippingData, setShippingData] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'US',
  })

  const [billingData, setBillingData] = useState({
    first_name: '',
    last_name: '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'US',
  })

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login?redirect=/checkout')
    }
  }, [isAuthenticated, router])

  if (!isAuthenticated) {
    return null
  }

  const items = cart?.items || []

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <ShoppingBag className="mx-auto h-16 w-16 text-muted-foreground/50" />
        <h1 className="mt-4 text-2xl font-bold">Your Cart is Empty</h1>
        <p className="mt-2 text-muted-foreground">
          Add some items to your cart before checkout
        </p>
        <Button asChild className="mt-4">
          <Link href="/products">Continue Shopping</Link>
        </Button>
      </div>
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      const order = await api.checkout({
        shipping_address: shippingData,
        billing_address: billingDifferent ? billingData : undefined,
      })

      // Refresh cart
      await fetchCart()

      // Redirect to order confirmation
      router.push(`/checkout/success?order=${order.order_number}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Back link */}
      <Button variant="ghost" size="sm" asChild className="mb-6">
        <Link href="/cart">
          <ChevronLeft className="mr-1 h-4 w-4" />
          Back to Cart
        </Link>
      </Button>

      <h1 className="text-3xl font-bold tracking-tight mb-8">Checkout</h1>

      <form onSubmit={handleSubmit}>
        <div className="lg:grid lg:grid-cols-3 lg:gap-8">
          {/* Checkout form */}
          <div className="lg:col-span-2 space-y-8">
            {/* Shipping Address */}
            <Card>
              <CardHeader>
                <CardTitle>Shipping Address</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="shipping_first_name">First Name</Label>
                    <Input
                      id="shipping_first_name"
                      value={shippingData.first_name}
                      onChange={(e) =>
                        setShippingData({ ...shippingData, first_name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="shipping_last_name">Last Name</Label>
                    <Input
                      id="shipping_last_name"
                      value={shippingData.last_name}
                      onChange={(e) =>
                        setShippingData({ ...shippingData, last_name: e.target.value })
                      }
                      required
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="shipping_email">Email</Label>
                  <Input
                    id="shipping_email"
                    type="email"
                    value={shippingData.email}
                    onChange={(e) =>
                      setShippingData({ ...shippingData, email: e.target.value })
                    }
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="shipping_phone">Phone</Label>
                  <Input
                    id="shipping_phone"
                    type="tel"
                    value={shippingData.phone}
                    onChange={(e) =>
                      setShippingData({ ...shippingData, phone: e.target.value })
                    }
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="shipping_address_line1">Address</Label>
                  <Input
                    id="shipping_address_line1"
                    value={shippingData.address_line1}
                    onChange={(e) =>
                      setShippingData({ ...shippingData, address_line1: e.target.value })
                    }
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="shipping_address_line2">
                    Apartment, suite, etc. (optional)
                  </Label>
                  <Input
                    id="shipping_address_line2"
                    value={shippingData.address_line2}
                    onChange={(e) =>
                      setShippingData({ ...shippingData, address_line2: e.target.value })
                    }
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="shipping_city">City</Label>
                    <Input
                      id="shipping_city"
                      value={shippingData.city}
                      onChange={(e) =>
                        setShippingData({ ...shippingData, city: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="shipping_state">State / Province</Label>
                    <Input
                      id="shipping_state"
                      value={shippingData.state}
                      onChange={(e) =>
                        setShippingData({ ...shippingData, state: e.target.value })
                      }
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="shipping_postal_code">Postal Code</Label>
                    <Input
                      id="shipping_postal_code"
                      value={shippingData.postal_code}
                      onChange={(e) =>
                        setShippingData({ ...shippingData, postal_code: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="shipping_country">Country</Label>
                    <Select
                      value={shippingData.country}
                      onValueChange={(value) =>
                        setShippingData({ ...shippingData, country: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {countries.map((country) => (
                          <SelectItem key={country.code} value={country.code}>
                            {country.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Billing Address */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="billing_different"
                    checked={billingDifferent}
                    onCheckedChange={(checked) => setBillingDifferent(!!checked)}
                  />
                  <Label htmlFor="billing_different" className="cursor-pointer">
                    Use a different billing address
                  </Label>
                </div>
              </CardHeader>
              {billingDifferent && (
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="billing_first_name">First Name</Label>
                      <Input
                        id="billing_first_name"
                        value={billingData.first_name}
                        onChange={(e) =>
                          setBillingData({ ...billingData, first_name: e.target.value })
                        }
                        required={billingDifferent}
                      />
                    </div>
                    <div>
                      <Label htmlFor="billing_last_name">Last Name</Label>
                      <Input
                        id="billing_last_name"
                        value={billingData.last_name}
                        onChange={(e) =>
                          setBillingData({ ...billingData, last_name: e.target.value })
                        }
                        required={billingDifferent}
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="billing_address_line1">Address</Label>
                    <Input
                      id="billing_address_line1"
                      value={billingData.address_line1}
                      onChange={(e) =>
                        setBillingData({ ...billingData, address_line1: e.target.value })
                      }
                      required={billingDifferent}
                    />
                  </div>

                  <div>
                    <Label htmlFor="billing_address_line2">
                      Apartment, suite, etc. (optional)
                    </Label>
                    <Input
                      id="billing_address_line2"
                      value={billingData.address_line2}
                      onChange={(e) =>
                        setBillingData({ ...billingData, address_line2: e.target.value })
                      }
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="billing_city">City</Label>
                      <Input
                        id="billing_city"
                        value={billingData.city}
                        onChange={(e) =>
                          setBillingData({ ...billingData, city: e.target.value })
                        }
                        required={billingDifferent}
                      />
                    </div>
                    <div>
                      <Label htmlFor="billing_state">State / Province</Label>
                      <Input
                        id="billing_state"
                        value={billingData.state}
                        onChange={(e) =>
                          setBillingData({ ...billingData, state: e.target.value })
                        }
                        required={billingDifferent}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="billing_postal_code">Postal Code</Label>
                      <Input
                        id="billing_postal_code"
                        value={billingData.postal_code}
                        onChange={(e) =>
                          setBillingData({ ...billingData, postal_code: e.target.value })
                        }
                        required={billingDifferent}
                      />
                    </div>
                    <div>
                      <Label htmlFor="billing_country">Country</Label>
                      <Select
                        value={billingData.country}
                        onValueChange={(value) =>
                          setBillingData({ ...billingData, country: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {countries.map((country) => (
                            <SelectItem key={country.code} value={country.code}>
                              {country.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>
          </div>

          {/* Order summary */}
          <div className="mt-8 lg:mt-0">
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Items */}
                <div className="space-y-3">
                  {items.map((item) => (
                    <div key={item.id} className="flex gap-3">
                      <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg bg-secondary">
                        {item.product.primary_image ? (
                          <Image
                            src={item.product.primary_image.image}
                            alt={item.product.name}
                            width={64}
                            height={64}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <ShoppingBag className="h-6 w-6 text-muted-foreground/50" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {item.product.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Qty: {item.quantity}
                        </p>
                        <p className="text-sm font-medium">
                          {formatPrice(item.total_price)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{formatPrice(cart?.subtotal || '0')}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Shipping</span>
                    <span>Free</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax</span>
                    <span>$0.00</span>
                  </div>
                </div>

                <Separator />

                <div className="flex justify-between font-medium text-lg">
                  <span>Total</span>
                  <span>{formatPrice(cart?.total || '0')}</span>
                </div>

                {error && (
                  <p className="text-sm text-destructive">{error}</p>
                )}

                <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    'Place Order'
                  )}
                </Button>

                <p className="text-xs text-center text-muted-foreground">
                  By placing this order, you agree to our Terms of Service and Privacy Policy
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  )
}
