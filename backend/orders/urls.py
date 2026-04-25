from django.urls import path
from .views import (
    OrderListView,
    OrderDetailView,
    CheckoutView,
    OrderCancelView,
    OrderTrackingView,
)

urlpatterns = [
    path('', OrderListView.as_view(), name='order-list'),
    path('checkout/', CheckoutView.as_view(), name='checkout'),
    path('track/<str:order_number>/', OrderTrackingView.as_view(), name='order-track'),
    path('<str:order_number>/', OrderDetailView.as_view(), name='order-detail'),
    path('<str:order_number>/cancel/', OrderCancelView.as_view(), name='order-cancel'),
]
