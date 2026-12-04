from django.db import models


class Notification(models.Model):
    CATEGORY_CHOICES = [
        ('booking', 'Booking & Ownership'),
        ('payment', 'Payment & EMI'),
        ('request', 'Requests & Support'),
        ('document', 'Documents & KYC'),
        ('property', 'Property & Listing'),
    ]

    user = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='notifications')
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default='property')
    target_page = models.CharField(max_length=40, blank=True, default='')
    target_type = models.CharField(max_length=40, blank=True, default='')
    target_id = models.IntegerField(null=True, blank=True)
    title = models.CharField(max_length=200)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'notifications'
        ordering = ['-created_at']
