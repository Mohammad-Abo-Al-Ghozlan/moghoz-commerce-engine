from rest_framework import generics, permissions, status, filters
from rest_framework.response import Response
from rest_framework.views import APIView
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Avg

from .models import Category, Product, ProductReview
from .serializers import (
    CategorySerializer,
    CategoryTreeSerializer,
    ProductListSerializer,
    ProductDetailSerializer,
    ProductReviewSerializer,
    ProductReviewCreateSerializer,
)
from .filters import ProductFilter


class CategoryListView(generics.ListAPIView):
    """List all active categories."""
    serializer_class = CategorySerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

    def get_queryset(self):
        return Category.objects.filter(is_active=True)


class CategoryTreeView(APIView):
    """Get category tree structure."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        root_categories = Category.objects.filter(
            parent__isnull=True,
            is_active=True
        )
        serializer = CategoryTreeSerializer(root_categories, many=True)
        return Response(serializer.data)


class CategoryDetailView(generics.RetrieveAPIView):
    """Get category details by slug."""
    serializer_class = CategorySerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = 'slug'

    def get_queryset(self):
        return Category.objects.filter(is_active=True)


class ProductListView(generics.ListAPIView):
    """List products with filtering, search, and pagination."""
    serializer_class = ProductListSerializer
    permission_classes = [permissions.AllowAny]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class = ProductFilter
    search_fields = ['name', 'description', 'sku']
    ordering_fields = ['price', 'created_at', 'name']
    ordering = ['-created_at']

    def get_queryset(self):
        return Product.objects.filter(is_active=True).select_related('category').prefetch_related('images')


class FeaturedProductsView(generics.ListAPIView):
    """List featured products."""
    serializer_class = ProductListSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

    def get_queryset(self):
        return Product.objects.filter(
            is_active=True,
            is_featured=True
        ).select_related('category').prefetch_related('images')[:8]


class ProductDetailView(generics.RetrieveAPIView):
    """Get product details by slug."""
    serializer_class = ProductDetailSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = 'slug'

    def get_queryset(self):
        return Product.objects.filter(is_active=True).select_related('category').prefetch_related('images', 'variants', 'reviews')


class ProductReviewListView(generics.ListAPIView):
    """List all reviews for a product."""
    serializer_class = ProductReviewSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        product_slug = self.kwargs.get('slug')
        return ProductReview.objects.filter(
            product__slug=product_slug,
            is_approved=True
        ).select_related('user')


class ProductReviewCreateView(generics.CreateAPIView):
    """Create a review for a product."""
    serializer_class = ProductReviewCreateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        product_slug = self.kwargs.get('slug')
        product = Product.objects.get(slug=product_slug)
        
        # Check if user has already reviewed this product
        existing_review = ProductReview.objects.filter(
            product=product,
            user=self.request.user
        ).exists()
        
        if existing_review:
            raise serializers.ValidationError({
                "detail": "You have already reviewed this product."
            })
        
        serializer.save(product=product, user=self.request.user)


class ProductSearchView(generics.ListAPIView):
    """Search products by name, description, or SKU."""
    serializer_class = ProductListSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

    def get_queryset(self):
        query = self.request.query_params.get('q', '')
        if len(query) < 2:
            return Product.objects.none()
        
        return Product.objects.filter(
            is_active=True
        ).filter(
            models.Q(name__icontains=query) |
            models.Q(description__icontains=query) |
            models.Q(sku__icontains=query)
        ).select_related('category').prefetch_related('images')[:20]
