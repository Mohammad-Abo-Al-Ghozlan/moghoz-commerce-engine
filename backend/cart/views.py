from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404

from .models import Cart, CartItem
from .serializers import (
    CartSerializer,
    CartItemSerializer,
    CartItemCreateSerializer,
    CartItemUpdateSerializer,
)
from products.models import Product, ProductVariant


class CartView(APIView):
    """Get current user's cart."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        cart, created = Cart.objects.get_or_create(user=request.user)
        serializer = CartSerializer(cart)
        return Response(serializer.data)


class CartAddItemView(APIView):
    """Add item to cart."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = CartItemCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        cart, created = Cart.objects.get_or_create(user=request.user)
        product = get_object_or_404(Product, id=serializer.validated_data['product_id'], is_active=True)
        
        variant = None
        variant_id = serializer.validated_data.get('variant_id')
        if variant_id:
            variant = get_object_or_404(ProductVariant, id=variant_id, product=product)
        
        quantity = serializer.validated_data['quantity']
        
        # Check stock
        available_stock = variant.stock_quantity if variant else product.stock_quantity
        if quantity > available_stock:
            return Response({
                'error': f'Only {available_stock} items available in stock.'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Check if item already exists in cart
        cart_item, created = CartItem.objects.get_or_create(
            cart=cart,
            product=product,
            variant=variant,
            defaults={'quantity': quantity}
        )
        
        if not created:
            new_quantity = cart_item.quantity + quantity
            if new_quantity > available_stock:
                return Response({
                    'error': f'Cannot add more items. Only {available_stock} available.'
                }, status=status.HTTP_400_BAD_REQUEST)
            cart_item.quantity = new_quantity
            cart_item.save()
        
        return Response(CartSerializer(cart).data, status=status.HTTP_200_OK)


class CartUpdateItemView(APIView):
    """Update cart item quantity."""
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, item_id):
        serializer = CartItemUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        cart_item = get_object_or_404(
            CartItem,
            id=item_id,
            cart__user=request.user
        )
        
        quantity = serializer.validated_data['quantity']
        
        # Check stock
        available_stock = cart_item.variant.stock_quantity if cart_item.variant else cart_item.product.stock_quantity
        if quantity > available_stock:
            return Response({
                'error': f'Only {available_stock} items available in stock.'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        cart_item.quantity = quantity
        cart_item.save()
        
        return Response(CartSerializer(cart_item.cart).data)


class CartRemoveItemView(APIView):
    """Remove item from cart."""
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, item_id):
        cart_item = get_object_or_404(
            CartItem,
            id=item_id,
            cart__user=request.user
        )
        cart = cart_item.cart
        cart_item.delete()
        
        return Response(CartSerializer(cart).data)


class CartClearView(APIView):
    """Clear all items from cart."""
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request):
        cart = get_object_or_404(Cart, user=request.user)
        cart.items.all().delete()
        
        return Response(CartSerializer(cart).data)
