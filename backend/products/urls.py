from django.urls import path
from .views import (
    CategoryListView,
    CategoryTreeView,
    CategoryDetailView,
    ProductListView,
    FeaturedProductsView,
    ProductDetailView,
    ProductReviewListView,
    ProductReviewCreateView,
    ProductSearchView,
)

urlpatterns = [
    # Categories
    path('categories/', CategoryListView.as_view(), name='category-list'),
    path('categories/tree/', CategoryTreeView.as_view(), name='category-tree'),
    path('categories/<slug:slug>/', CategoryDetailView.as_view(), name='category-detail'),
    
    # Products
    path('', ProductListView.as_view(), name='product-list'),
    path('featured/', FeaturedProductsView.as_view(), name='product-featured'),
    path('search/', ProductSearchView.as_view(), name='product-search'),
    path('<slug:slug>/', ProductDetailView.as_view(), name='product-detail'),
    path('<slug:slug>/reviews/', ProductReviewListView.as_view(), name='product-reviews'),
    path('<slug:slug>/reviews/create/', ProductReviewCreateView.as_view(), name='product-review-create'),
]
