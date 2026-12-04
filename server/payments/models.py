from decimal import Decimal
from django.db import models
from django.utils import timezone


class SavedPaymentMethod(models.Model):
    METHOD_TYPES = [
        ('upi', 'UPI'),
        ('card', 'Card'),
        ('netbanking', 'Net Banking'),
        ('bank', 'Bank Transfer'),
    ]
    user = models.ForeignKey(
        'users.User', on_delete=models.CASCADE, related_name='saved_payment_methods'
    )
    method_type = models.CharField(max_length=20, choices=METHOD_TYPES)
    title = models.CharField(max_length=80)
    badge = models.CharField(max_length=20, blank=True, default='')
    label = models.CharField(max_length=120)
    expiry = models.CharField(max_length=10, blank=True, default='')
    bank_name = models.CharField(max_length=100, blank=True, default='')
    token = models.CharField(max_length=120, blank=True, default='')
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'saved_payment_methods'
        ordering = ['-is_default', '-created_at']


class Payment(models.Model):
    STATUS = [
        ('created', 'Created'),
        ('pending', 'Pending'),
        ('paid', 'Paid'),
        ('failed', 'Failed'),
        ('refunded', 'Refunded'),
    ]
    booking = models.ForeignKey(
        'bookings.Booking', on_delete=models.PROTECT, related_name='payments'
    )
    user = models.ForeignKey('users.User', on_delete=models.PROTECT)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    provider = models.CharField(max_length=50, default='not_integrated')
    payment_method = models.CharField(max_length=50, blank=True, default='')
    payment_mode = models.CharField(max_length=16, default='full')
    emi_months = models.PositiveIntegerField(null=True, blank=True)
    autopay_enabled = models.BooleanField(default=False)
    saved_payment_method = models.ForeignKey(
        SavedPaymentMethod,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='payments',
    )
    reference_number = models.CharField(max_length=120, blank=True, default='')
    provider_order_id = models.CharField(max_length=120, blank=True)
    provider_payment_id = models.CharField(max_length=120, blank=True)
    invoice_id = models.CharField(max_length=40, unique=True, blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS, default='created')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'payments'

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if self.status == 'paid' and not self.invoice_id:
            year = (self.created_at or timezone.now()).year
            self.invoice_id = f'INV-{year}-{self.id:04d}'
            super().save(update_fields=['invoice_id'])


class EmiPlan(models.Model):
    STATUS = [
        ('active', 'Active'),
        ('completed', 'Completed'),
        ('defaulted', 'Defaulted'),
        ('cancelled', 'Cancelled'),
    ]
    booking = models.OneToOneField(
        'bookings.Booking', on_delete=models.CASCADE, related_name='emi_plan'
    )
    user = models.ForeignKey(
        'users.User', on_delete=models.PROTECT, related_name='emi_plans'
    )
    total_months = models.PositiveIntegerField()
    interest_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal('9.50')
    )
    principal_amount = models.DecimalField(max_digits=14, decimal_places=2)
    monthly_amount = models.DecimalField(max_digits=14, decimal_places=2)
    total_paid_amount = models.DecimalField(
        max_digits=14, decimal_places=2, default=Decimal('0.00')
    )
    paid_installments_count = models.PositiveIntegerField(default=0)
    autopay_enabled = models.BooleanField(default=False)
    saved_payment_method = models.ForeignKey(
        SavedPaymentMethod, on_delete=models.SET_NULL, null=True, blank=True
    )
    status = models.CharField(max_length=20, choices=STATUS, default='active')
    start_date = models.DateField()
    end_date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'emi_plans'


class EmiInstallment(models.Model):
    STATUS = [
        ('upcoming', 'Upcoming'),
        ('pending', 'Pending'),
        ('paid', 'Paid'),
        ('overdue', 'Overdue'),
        ('cancelled', 'Cancelled'),
    ]
    plan = models.ForeignKey(
        EmiPlan, on_delete=models.CASCADE, related_name='installments'
    )
    installment_number = models.PositiveIntegerField()
    due_date = models.DateField()
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    status = models.CharField(max_length=20, choices=STATUS, default='upcoming')
    payment = models.ForeignKey(
        Payment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='emi_installments',
    )
    reminder_count = models.PositiveIntegerField(default=0)
    attempt_count = models.PositiveIntegerField(default=0)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'emi_installments'
        ordering = ['installment_number']
        unique_together = ('plan', 'installment_number')
