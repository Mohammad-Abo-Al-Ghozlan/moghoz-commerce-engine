from rest_framework import serializers
from .models import ContactMessage


class ContactMessageSerializer(serializers.ModelSerializer):
    """Serializer for contact messages."""
    subject_display = serializers.CharField(source='get_subject_display', read_only=True)

    class Meta:
        model = ContactMessage
        fields = [
            'id', 'name', 'email', 'phone', 'subject', 'subject_display',
            'order_number', 'message', 'created_at'
        ]
        read_only_fields = ['id', 'created_at']
