from django.db import transaction
from django.core.exceptions import ValidationError
from decimal import Decimal

from .models import Order, OrderItem, OrderStatusHistory
from cart.models import Cart
from products.models import Product, ProductVariant


class OrderService:
    """Service for handling order operations."""

    @staticmethod
    @transaction.atomic
    def create_order_from_cart(user, shipping_data, billing_data=None, notes=''):
        """
        Create an order from the user's cart.
        This is an atomic transaction that:
        1. Validates stock availability
        2. Creates the order and items
        3. Decrements stock
        4. Clears the cart
        """
        try:
            cart = Cart.objects.get(user=user)
        except Cart.DoesNotExist:
            raise ValidationError("Cart not found.")

        cart_items = cart.items.select_related('product', 'variant').all()
        
        if not cart_items.exists():
            raise ValidationError("Cart is empty.")

        # Validate stock for all items
        for item in cart_items:
            available_stock = item.variant.stock_quantity if item.variant else item.product.stock_quantity
            if item.quantity > available_stock:
                raise ValidationError(
                    f"Insufficient stock for {item.product.name}. "
                    f"Only {available_stock} available."
                )

        # Calculate totals
        subtotal = sum(item.total_price for item in cart_items)
        shipping_cost = Decimal('0.00')  # Could calculate based on address/weight
        tax_amount = Decimal('0.00')  # Could calculate based on jurisdiction
        total = subtotal + shipping_cost + tax_amount

        # Prepare billing data
        billing_same_as_shipping = billing_data is None
        if billing_same_as_shipping:
            billing_data = {}

        # Create order
        order = Order.objects.create(
            user=user,
            shipping_first_name=shipping_data['first_name'],
            shipping_last_name=shipping_data['last_name'],
            shipping_email=shipping_data['email'],
            shipping_phone=shipping_data['phone'],
            shipping_address_line1=shipping_data['address_line1'],
            shipping_address_line2=shipping_data.get('address_line2', ''),
            shipping_city=shipping_data['city'],
            shipping_state=shipping_data['state'],
            shipping_postal_code=shipping_data['postal_code'],
            shipping_country=shipping_data['country'],
            billing_same_as_shipping=billing_same_as_shipping,
            billing_first_name=billing_data.get('first_name', ''),
            billing_last_name=billing_data.get('last_name', ''),
            billing_address_line1=billing_data.get('address_line1', ''),
            billing_address_line2=billing_data.get('address_line2', ''),
            billing_city=billing_data.get('city', ''),
            billing_state=billing_data.get('state', ''),
            billing_postal_code=billing_data.get('postal_code', ''),
            billing_country=billing_data.get('country', ''),
            subtotal=subtotal,
            shipping_cost=shipping_cost,
            tax_amount=tax_amount,
            total=total,
            notes=notes,
        )

        # Create order items and decrement stock
        for item in cart_items:
            OrderItem.objects.create(
                order=order,
                product=item.product,
                variant=item.variant,
                product_name=item.product.name,
                product_sku=item.variant.sku if item.variant else item.product.sku,
                variant_name=item.variant.name if item.variant else '',
                quantity=item.quantity,
                unit_price=item.unit_price,
                total_price=item.total_price,
            )

            # Decrement stock
            if item.variant:
                ProductVariant.objects.filter(id=item.variant.id).update(
                    stock_quantity=models.F('stock_quantity') - item.quantity
                )
            else:
                Product.objects.filter(id=item.product.id).update(
                    stock_quantity=models.F('stock_quantity') - item.quantity
                )

        # Create initial status history
        OrderStatusHistory.objects.create(
            order=order,
            status=Order.Status.PENDING,
            note='Order created',
            created_by=user,
        )

        # Clear cart
        cart.items.all().delete()

        return order

    @staticmethod
    @transaction.atomic
    def update_order_status(order, new_status, note='', user=None):
        """Update order status and create history entry."""
        old_status = order.status
        order.status = new_status
        order.save()

        OrderStatusHistory.objects.create(
            order=order,
            status=new_status,
            note=note or f'Status changed from {old_status} to {new_status}',
            created_by=user,
        )

        return order

    @staticmethod
    @transaction.atomic
    def cancel_order(order, user=None, reason=''):
        """Cancel an order and restore stock."""
        if order.status in [Order.Status.SHIPPED, Order.Status.DELIVERED]:
            raise ValidationError("Cannot cancel order that has been shipped or delivered.")

        # Restore stock
        for item in order.items.all():
            if item.variant:
                ProductVariant.objects.filter(id=item.variant_id).update(
                    stock_quantity=models.F('stock_quantity') + item.quantity
                )
            else:
                Product.objects.filter(id=item.product_id).update(
                    stock_quantity=models.F('stock_quantity') + item.quantity
                )

        order.status = Order.Status.CANCELLED
        order.save()

        OrderStatusHistory.objects.create(
            order=order,
            status=Order.Status.CANCELLED,
            note=reason or 'Order cancelled',
            created_by=user,
        )

        return order
