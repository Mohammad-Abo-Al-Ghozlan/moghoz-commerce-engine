'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { CheckCircle, Package, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

function SuccessContent() {
  const searchParams = useSearchParams()
  const orderNumber = searchParams.get('order')

  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center sm:px-6 lg:px-8">
      <Card>
        <CardContent className="pt-12 pb-8">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
            <CheckCircle className="h-10 w-10 text-success" />
          </div>

          <h1 className="text-2xl font-bold">Order Confirmed!</h1>
          <p className="mt-2 text-muted-foreground">
            Thank you for your purchase
          </p>

          {orderNumber && (
            <div className="mt-6 rounded-lg bg-secondary/50 p-4">
              <p className="text-sm text-muted-foreground">Order Number</p>
              <p className="text-lg font-mono font-semibold">{orderNumber}</p>
            </div>
          )}

          <div className="mt-8 space-y-3 text-sm text-muted-foreground">
            <div className="flex items-center justify-center gap-2">
              <Package className="h-4 w-4" />
              <span>You will receive a confirmation email shortly</span>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3">
            {orderNumber && (
              <Button asChild>
                <Link href={`/account/orders/${orderNumber}`}>
                  View Order Details
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            )}
            <Button variant="outline" asChild>
              <Link href="/products">Continue Shopping</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-lg px-4 py-16 text-center sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="mx-auto h-16 w-16 rounded-full bg-muted" />
            <div className="mt-6 h-8 w-48 mx-auto bg-muted rounded" />
          </div>
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  )
}
