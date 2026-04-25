from rest_framework import serializers
from .models import Order, OrderItem, OrderStatusHistory


class OrderItemSerializer(serializers.ModelSerializer):
    """Serializer for order items."""
    class Meta:
        model = OrderItem
        fields = [
            'id', 'product_name', 'product_sku', 'variant_name',
            'quantity', 'unit_price', 'total_price'
        ]


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    """Serializer for order status history."""
    class Meta:
        model = OrderStatusHistory
        fields = ['id', 'status', 'note', 'created_at']


class OrderListSerializer(serializers.ModelSerializer):
    """Serializer for order list view."""
    item_count = serializers.SerializerMethodField()
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    payment_status_display = serializers.CharField(source='get_payment_status_display', read_only=True)

    class Meta:
        model = Order
        fields = [
            'id', 'order_number', 'status', 'status_display',
            'payment_status', 'payment_status_display',
            'total', 'item_count', 'created_at'
        ]

    def get_item_count(self, obj):
        return obj.items.count()


class OrderDetailSerializer(serializers.ModelSerializer):
    """Serializer for order detail view."""
    items = OrderItemSerializer(many=True, read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    payment_status_display = serializers.CharField(source='get_payment_status_display', read_only=True)

    class Meta:
        model = Order
        fields = [
            'id', 'order_number', 'status', 'status_display',
            'payment_status', 'payment_status_display',
            'shipping_first_name', 'shipping_last_name', 'shipping_email',
            'shipping_phone', 'shipping_address_line1', 'shipping_address_line2',
            'shipping_city', 'shipping_state', 'shipping_postal_code',
            'shipping_country', 'billing_same_as_shipping',
            'billing_first_name', 'billing_last_name', 'billing_address_line1',
            'billing_address_line2', 'billing_city', 'billing_state',
            'billing_postal_code', 'billing_country',
            'subtotal', 'shipping_cost', 'tax_amount', 'discount_amount', 'total',
            'tracking_number', 'carrier', 'notes',
            'items', 'status_history', 'created_at', 'updated_at'
        ]


class ShippingAddressSerializer(serializers.Serializer):
    """Serializer for shipping address in checkout."""
    first_name = serializers.CharField(max_length=50)
    last_name = serializers.CharField(max_length=50)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20)
    address_line1 = serializers.CharField(max_length=255)
    address_line2 = serializers.CharField(max_length=255, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100)
    state = serializers.CharField(max_length=100)
    postal_code = serializers.CharField(max_length=20)
    country = serializers.CharField(max_length=100)


class BillingAddressSerializer(serializers.Serializer):
    """Serializer for billing address in checkout."""
    first_name = serializers.CharField(max_length=50)
    last_name = serializers.CharField(max_length=50)
    address_line1 = serializers.CharField(max_length=255)
    address_line2 = serializers.CharField(max_length=255, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100)
    state = serializers.CharField(max_length=100)
    postal_code = serializers.CharField(max_length=20)
    country = serializers.CharField(max_length=100)


class CheckoutSerializer(serializers.Serializer):
    """Serializer for checkout process."""
    shipping_address = ShippingAddressSerializer()
    billing_address = BillingAddressSerializer(required=False, allow_null=True)
    notes = serializers.CharField(max_length=500, required=False, allow_blank=True)
