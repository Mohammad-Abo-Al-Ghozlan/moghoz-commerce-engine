import type {
  User,
  AuthResponse,
  AuthTokens,
  Category,
  CategoryTree,
  Product,
  ProductListItem,
  Cart,
  Address,
  Order,
  PaginatedResponse,
  ContactMessage,
} from './types'
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'

class ApiClient {
  private accessToken: string | null = null
  private refreshToken: string | null = null

  constructor() {
    if (typeof window !== 'undefined') {
      this.accessToken = localStorage.getItem('access_token')
      this.refreshToken = localStorage.getItem('refresh_token')
    }
  }

  setTokens(tokens: AuthTokens) {
    this.accessToken = tokens.access
    this.refreshToken = tokens.refresh
    if (typeof window !== 'undefined') {
      localStorage.setItem('access_token', tokens.access)
      localStorage.setItem('refresh_token', tokens.refresh)
    }
  }

  clearTokens() {
    this.accessToken = null
    this.refreshToken = null
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    requireAuth = false
  ): Promise<T> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    }

    if (requireAuth && this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    })

    if (response.status === 401 && this.refreshToken) {
      // Try to refresh token
      const refreshed = await this.refreshAccessToken()
      if (refreshed) {
        headers['Authorization'] = `Bearer ${this.accessToken}`
        const retryResponse = await fetch(`${API_BASE_URL}${endpoint}`, {
          ...options,
          headers,
        })
        if (!retryResponse.ok) {
          throw new Error(`API Error: ${retryResponse.status}`)
        }
        return retryResponse.json()
      }
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      throw new Error(error.detail || error.error || `API Error: ${response.status}`)
    }

    if (response.status === 204) {
      return {} as T
    }

    return response.json()
  }

  private normalizeListResponse<T>(payload: unknown): T[] {
    if (Array.isArray(payload)) return payload as T[]
    if (payload && typeof payload === 'object') {
      const record = payload as Record<string, unknown>
      const maybeResults = record.results
      if (Array.isArray(maybeResults)) return maybeResults as T[]
      const maybeData = record.data
      if (Array.isArray(maybeData)) return maybeData as T[]
    }
    return []
  }

  private async refreshAccessToken(): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE_URL}/users/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: this.refreshToken }),
      })
      if (response.ok) {
        const data = await response.json()
        this.accessToken = data.access
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', data.access)
        }
        return true
      }
    } catch {
      // Refresh failed
    }
    this.clearTokens()
    return false
  }

  // Auth endpoints
  async register(data: {
    email: string
    username: string
    password: string
    password_confirm: string
    first_name?: string
    last_name?: string
  }): Promise<AuthResponse> {
    const response = await this.request<AuthResponse>('/users/register/', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    this.setTokens(response.tokens)
    return response
  }

  async login(email: string, password: string): Promise<AuthTokens> {
    const response = await this.request<AuthTokens>('/users/login/', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    this.setTokens(response)
    return response
  }

  async logout(): Promise<void> {
    if (this.refreshToken) {
      try {
        await this.request('/users/logout/', {
          method: 'POST',
          body: JSON.stringify({ refresh: this.refreshToken }),
        }, true)
      } catch {
        // Ignore logout errors
      }
    }
    this.clearTokens()
  }

  async getProfile(): Promise<User> {
    return this.request<User>('/users/profile/', {}, true)
  }

  async updateProfile(data: Partial<User>): Promise<User> {
    return this.request<User>('/users/profile/', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }, true)
  }

  async changePassword(_oldPassword: string, _newPassword: string, _newPasswordConfirm: string): Promise<void> {
    await this.request('/users/password/change/', {
      method: 'POST',
      body: JSON.stringify({
        old_password: _oldPassword,
        new_password: _newPassword,
        new_password_confirm: _newPasswordConfirm,
      }),
    }, true)
  }

  // Category endpoints
  async getCategories(): Promise<Category[]> {
    const data = await this.request<unknown>('/products/categories/')
    return this.normalizeListResponse<Category>(data)
  }

  async getCategoryTree(): Promise<CategoryTree[]> {
    return this.request<CategoryTree[]>('/products/categories/tree/')
  }

  async getCategory(slug: string): Promise<Category> {
    return this.request<Category>(`/products/categories/${slug}/`)
  }

  // Product endpoints
  async getProducts(params?: {
    category?: string
    min_price?: number
    max_price?: number
    is_featured?: boolean
    in_stock?: boolean
    on_sale?: boolean
    search?: string
    ordering?: string
    page?: number
  }): Promise<PaginatedResponse<ProductListItem>> {
    const searchParams = new URLSearchParams()
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          searchParams.append(key, String(value))
        }
      })
    }
    const query = searchParams.toString()
    return this.request<PaginatedResponse<ProductListItem>>(`/products/${query ? `?${query}` : ''}`)
  }

  async getFeaturedProducts(): Promise<ProductListItem[]> {
    return this.request<ProductListItem[]>('/products/featured/')
  }

  async searchProducts(query: string): Promise<ProductListItem[]> {
    const data = await this.request<unknown>(
      `/products/search/?q=${encodeURIComponent(query)}`
    )
    return this.normalizeListResponse<ProductListItem>(data)
  }

  async getProduct(slug: string): Promise<Product> {
    return this.request<Product>(`/products/${slug}/`)
  }

  async getProductReviews(slug: string): Promise<PaginatedResponse<Product['reviews'][0]>> {
    return this.request(`/products/${slug}/reviews/`)
  }

  async createProductReview(slug: string, data: { rating: number; title: string; comment: string }): Promise<void> {
    await this.request(`/products/${slug}/reviews/create/`, {
      method: 'POST',
      body: JSON.stringify(data),
    }, true)
  }

  // Cart endpoints
  async getCart(): Promise<Cart> {
    return this.request<Cart>('/cart/', {}, true)
  }

  async addToCart(productId: number, quantity: number = 1, variantId?: number): Promise<Cart> {
    return this.request<Cart>('/cart/add/', {
      method: 'POST',
      body: JSON.stringify({
        product_id: productId,
        quantity,
        variant_id: variantId,
      }),
    }, true)
  }

  async updateCartItem(itemId: number, quantity: number): Promise<Cart> {
    return this.request<Cart>(`/cart/item/${itemId}/`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    }, true)
  }

  async removeFromCart(itemId: number): Promise<Cart> {
    return this.request<Cart>(`/cart/item/${itemId}/remove/`, {
      method: 'DELETE',
    }, true)
  }

  async clearCart(): Promise<Cart> {
    return this.request<Cart>('/cart/clear/', {
      method: 'DELETE',
    }, true)
  }

  // Address endpoints
  async getAddresses(): Promise<Address[]> {
    return this.request<Address[]>('/addresses/', {}, true)
  }

  async createAddress(data: Omit<Address, 'id' | 'address_type_display' | 'full_address' | 'created_at'>): Promise<Address> {
    return this.request<Address>('/addresses/', {
      method: 'POST',
      body: JSON.stringify(data),
    }, true)
  }

  async updateAddress(id: number, data: Partial<Address>): Promise<Address> {
    return this.request<Address>(`/addresses/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }, true)
  }

  async deleteAddress(id: number): Promise<void> {
    await this.request(`/addresses/${id}/`, {
      method: 'DELETE',
    }, true)
  }

  async setDefaultAddress(id: number): Promise<Address> {
    return this.request<Address>(`/addresses/${id}/set-default/`, {
      method: 'POST',
    }, true)
  }

  // Order endpoints
  async getOrders(): Promise<Order[]> {
    return this.request<Order[]>('/orders/', {}, true)
  }

  async getOrder(orderNumber: string): Promise<Order> {
    return this.request<Order>(`/orders/${orderNumber}/`, {}, true)
  }

  async checkout(data: {
    shipping_address: {
      first_name: string
      last_name: string
      email: string
      phone: string
      address_line1: string
      address_line2?: string
      city: string
      state: string
      postal_code: string
      country: string
    }
    billing_address?: {
      first_name: string
      last_name: string
      address_line1: string
      address_line2?: string
      city: string
      state: string
      postal_code: string
      country: string
    }
    notes?: string
  }): Promise<Order> {
    return this.request<Order>('/orders/checkout/', {
      method: 'POST',
      body: JSON.stringify(data),
    }, true)
  }

  async cancelOrder(orderNumber: string, reason?: string): Promise<Order> {
    return this.request<Order>(`/orders/${orderNumber}/cancel/`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }, true)
  }

  async trackOrder(orderNumber: string, email: string): Promise<{
    order_number: string
    status: string
    status_display: string
    tracking_number: string
    carrier: string
    created_at: string
    updated_at: string
  }> {
    return this.request(`/orders/track/${orderNumber}/?email=${encodeURIComponent(email)}`)
  }

  // Contact endpoints
  async submitContact(data: ContactMessage): Promise<{ message: string }> {
    return this.request('/contact/', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  // Check if user is authenticated
  isAuthenticated(): boolean {
    return !!this.accessToken
  }
}

export const api = new ApiClient()
