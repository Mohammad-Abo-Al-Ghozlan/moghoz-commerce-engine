from rest_framework import serializers
from .models import Address


class AddressSerializer(serializers.ModelSerializer):
    """Serializer for addresses."""
    full_address = serializers.ReadOnlyField()
    address_type_display = serializers.CharField(source='get_address_type_display', read_only=True)

    class Meta:
        model = Address
        fields = [
            'id', 'address_type', 'address_type_display', 'is_default',
            'first_name', 'last_name', 'company', 'phone',
            'address_line1', 'address_line2', 'city', 'state',
            'postal_code', 'country', 'full_address', 'created_at'
        ]
        read_only_fields = ['id', 'created_at']
