from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from django.core.exceptions import ValidationError

from .models import Order
from .serializers import (
    OrderListSerializer,
    OrderDetailSerializer,
    CheckoutSerializer,
)
from .services import OrderService


class OrderListView(generics.ListAPIView):
    """List user's orders."""
    serializer_class = OrderListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related('items')


class OrderDetailView(generics.RetrieveAPIView):
    """Get order details."""
    serializer_class = OrderDetailSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = 'order_number'

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related(
            'items', 'status_history'
        )


class CheckoutView(APIView):
    """Create order from cart (checkout)."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            order = OrderService.create_order_from_cart(
                user=request.user,
                shipping_data=serializer.validated_data['shipping_address'],
                billing_data=serializer.validated_data.get('billing_address'),
                notes=serializer.validated_data.get('notes', ''),
            )
            return Response(
                OrderDetailSerializer(order).data,
                status=status.HTTP_201_CREATED
            )
        except ValidationError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class OrderCancelView(APIView):
    """Cancel an order."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, order_number):
        order = get_object_or_404(
            Order,
            order_number=order_number,
            user=request.user
        )

        reason = request.data.get('reason', '')

        try:
            order = OrderService.cancel_order(
                order=order,
                user=request.user,
                reason=reason,
            )
            return Response(OrderDetailSerializer(order).data)
        except ValidationError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class OrderTrackingView(APIView):
    """Get order tracking info (public, no auth required)."""
    permission_classes = [permissions.AllowAny]

    def get(self, request, order_number):
        # Allow tracking with order number and email
        email = request.query_params.get('email')
        if not email:
            return Response(
                {'error': 'Email is required for tracking.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        order = get_object_or_404(
            Order,
            order_number=order_number,
            shipping_email__iexact=email
        )

        return Response({
            'order_number': order.order_number,
            'status': order.status,
            'status_display': order.get_status_display(),
            'tracking_number': order.tracking_number,
            'carrier': order.carrier,
            'created_at': order.created_at,
            'updated_at': order.updated_at,
        })
