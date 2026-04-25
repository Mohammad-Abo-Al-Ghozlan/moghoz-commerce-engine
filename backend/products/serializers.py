from django.db import models
from rest_framework import serializers
from .models import Category, Product, ProductImage, ProductVariant, ProductReview
from users.serializers import UserSerializer


class CategorySerializer(serializers.ModelSerializer):
    """Serializer for categories."""
    full_path = serializers.ReadOnlyField()
    product_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = [
            'id', 'name', 'slug', 'description', 'image',
            'parent', 'full_path', 'product_count', 'is_active'
        ]

    def get_product_count(self, obj):
        return obj.products.filter(is_active=True).count()


class CategoryTreeSerializer(serializers.ModelSerializer):
    """Serializer for category tree with children."""
    children = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'image', 'children']

    def get_children(self, obj):
        children = obj.children.filter(is_active=True)
        return CategoryTreeSerializer(children, many=True).data


class ProductImageSerializer(serializers.ModelSerializer):
    """Serializer for product images."""
    class Meta:
        model = ProductImage
        fields = ['id', 'image', 'alt_text', 'is_primary', 'sort_order']


class ProductVariantSerializer(serializers.ModelSerializer):
    """Serializer for product variants."""
    class Meta:
        model = ProductVariant
        fields = ['id', 'name', 'sku', 'price', 'stock_quantity', 'attributes', 'is_active']


class ProductReviewSerializer(serializers.ModelSerializer):
    """Serializer for product reviews."""
    user = UserSerializer(read_only=True)
    
    class Meta:
        model = ProductReview
        fields = [
            'id', 'user', 'rating', 'title', 'comment',
            'is_verified_purchase', 'created_at'
        ]
        read_only_fields = ['user', 'is_verified_purchase']


class ProductReviewCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating product reviews."""
    class Meta:
        model = ProductReview
        fields = ['rating', 'title', 'comment']

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value


class ProductListSerializer(serializers.ModelSerializer):
    """Serializer for product list view."""
    category = CategorySerializer(read_only=True)
    primary_image = serializers.SerializerMethodField()
    is_on_sale = serializers.ReadOnlyField()
    discount_percentage = serializers.ReadOnlyField()
    is_in_stock = serializers.ReadOnlyField()
    average_rating = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'slug', 'short_description', 'sku',
            'price', 'compare_at_price', 'category', 'primary_image',
            'is_on_sale', 'discount_percentage', 'is_in_stock',
            'is_featured', 'average_rating', 'review_count'
        ]

    def get_primary_image(self, obj):
        primary = obj.images.filter(is_primary=True).first()
        if not primary:
            primary = obj.images.first()
        if primary:
            return ProductImageSerializer(primary).data
        return None

    def get_average_rating(self, obj):
        reviews = obj.reviews.filter(is_approved=True)
        if reviews.exists():
            avg = reviews.aggregate(models.Avg('rating'))['rating__avg']
            return round(avg, 1)
        return None

    def get_review_count(self, obj):
        return obj.reviews.filter(is_approved=True).count()


class ProductDetailSerializer(serializers.ModelSerializer):
    """Serializer for product detail view."""
    category = CategorySerializer(read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)
    reviews = serializers.SerializerMethodField()
    is_on_sale = serializers.ReadOnlyField()
    discount_percentage = serializers.ReadOnlyField()
    is_in_stock = serializers.ReadOnlyField()
    is_low_stock = serializers.ReadOnlyField()
    average_rating = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()
    related_products = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'slug', 'description', 'short_description',
            'sku', 'price', 'compare_at_price', 'category',
            'stock_quantity', 'images', 'variants', 'reviews',
            'is_on_sale', 'discount_percentage', 'is_in_stock',
            'is_low_stock', 'is_featured', 'average_rating',
            'review_count', 'related_products', 'meta_title',
            'meta_description', 'created_at'
        ]

    def get_reviews(self, obj):
        reviews = obj.reviews.filter(is_approved=True)[:5]
        return ProductReviewSerializer(reviews, many=True).data

    def get_average_rating(self, obj):
        reviews = obj.reviews.filter(is_approved=True)
        if reviews.exists():
            from django.db.models import Avg
            avg = reviews.aggregate(Avg('rating'))['rating__avg']
            return round(avg, 1)
        return None

    def get_review_count(self, obj):
        return obj.reviews.filter(is_approved=True).count()

    def get_related_products(self, obj):
        if obj.category:
            related = Product.objects.filter(
                category=obj.category,
                is_active=True
            ).exclude(id=obj.id)[:4]
            return ProductListSerializer(related, many=True).data
        return []
