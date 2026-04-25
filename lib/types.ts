// User types
export interface User {
  id: number
  email: string
  username: string
  first_name: string
  last_name: string
  full_name: string
  phone: string | null
  date_of_birth: string | null
  profile_image: string | null
  email_verified: boolean
  created_at: string
}

export interface AuthTokens {
  access: string
  refresh: string
}

export interface AuthResponse {
  user: User
  tokens: AuthTokens
}

// Category types
export interface Category {
  id: number
  name: string
  slug: string
  description: string
  image: string | null
  parent: number | null
  full_path: string
  product_count: number
  is_active: boolean
}

export interface CategoryTree extends Category {
  children: CategoryTree[]
}

// Product types
export interface ProductImage {
  id: number
  image: string
  alt_text: string
  is_primary: boolean
  sort_order: number
}

export interface ProductVariant {
  id: number
  name: string
  sku: string
  price: string
  stock_quantity: number
  attributes: Record<string, string>
  is_active: boolean
}

export interface ProductReview {
  id: number
  user: User
  rating: number
  title: string
  comment: string
  is_verified_purchase: boolean
  created_at: string
}

export interface Product {
  id: number
  name: string
  slug: string
  description: string
  short_description: string
  sku: string
  price: string
  compare_at_price: string | null
  category: Category | null
  primary_image: ProductImage | null
  images: ProductImage[]
  variants: ProductVariant[]
  reviews: ProductReview[]
  stock_quantity: number
  is_on_sale: boolean
  discount_percentage: number
  is_in_stock: boolean
  is_low_stock: boolean
  is_featured: boolean
  average_rating: number | null
  review_count: number
  related_products: Product[]
  meta_title: string
  meta_description: string
  created_at: string
}

export interface ProductListItem {
  id: number
  name: string
  slug: string
  short_description: string
  sku: string
  price: string
  compare_at_price: string | null
  category: Category | null
  primary_image: ProductImage | null
  is_on_sale: boolean
  discount_percentage: number
  is_in_stock: boolean
  is_featured: boolean
  average_rating: number | null
  review_count: number
}

// Cart types
export interface CartItem {
  id: number
  product: ProductListItem
  variant: ProductVariant | null
  quantity: number
  unit_price: string
  total_price: string
  created_at: string
}

export interface Cart {
  id: number
  items: CartItem[]
  total_items: number
  subtotal: string
  total: string
  updated_at: string
}

// Address types
export interface Address {
  id: number
  address_type: 'shipping' | 'billing' | 'both'
  address_type_display: string
  is_default: boolean
  first_name: string
  last_name: string
  company: string
  phone: string
  address_line1: string
  address_line2: string
  city: string
  state: string
  postal_code: string
  country: string
  full_address: string
  created_at: string
}

// Order types
export interface OrderItem {
  id: number
  product_name: string
  product_sku: string
  variant_name: string
  quantity: number
  unit_price: string
  total_price: string
}

export interface OrderStatusHistory {
  id: number
  status: string
  note: string
  created_at: string
}

export interface Order {
  id: number
  order_number: string
  status: string
  status_display: string
  payment_status: string
  payment_status_display: string
  shipping_first_name: string
  shipping_last_name: string
  shipping_email: string
  shipping_phone: string
  shipping_address_line1: string
  shipping_address_line2: string
  shipping_city: string
  shipping_state: string
  shipping_postal_code: string
  shipping_country: string
  billing_same_as_shipping: boolean
  subtotal: string
  shipping_cost: string
  tax_amount: string
  discount_amount: string
  total: string
  tracking_number: string
  carrier: string
  notes: string
  items: OrderItem[]
  status_history: OrderStatusHistory[]
  created_at: string
  updated_at: string
  item_count?: number
}

// API response types
export interface PaginatedResponse<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

// Contact types
export interface ContactMessage {
  name: string
  email: string
  phone?: string
  subject: string
  order_number?: string
  message: string
}
