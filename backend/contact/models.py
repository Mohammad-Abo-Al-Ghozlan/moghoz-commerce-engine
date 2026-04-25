from django.db import models


class ContactMessage(models.Model):
    """Contact form messages."""
    
    class Subject(models.TextChoices):
        GENERAL = 'general', 'General Inquiry'
        ORDER = 'order', 'Order Issue'
        PRODUCT = 'product', 'Product Question'
        RETURNS = 'returns', 'Returns & Refunds'
        FEEDBACK = 'feedback', 'Feedback'
        OTHER = 'other', 'Other'

    class Status(models.TextChoices):
        NEW = 'new', 'New'
        IN_PROGRESS = 'in_progress', 'In Progress'
        RESOLVED = 'resolved', 'Resolved'
        CLOSED = 'closed', 'Closed'

    name = models.CharField(max_length=100)
    email = models.EmailField()
    phone = models.CharField(max_length=20, blank=True)
    subject = models.CharField(
        max_length=20,
        choices=Subject.choices,
        default=Subject.GENERAL
    )
    order_number = models.CharField(max_length=32, blank=True)
    message = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.NEW
    )
    admin_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'contact_messages'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.name} - {self.subject} ({self.created_at.date()})"
