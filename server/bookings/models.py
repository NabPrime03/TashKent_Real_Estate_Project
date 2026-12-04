from django.db import models
from django.utils import timezone


class Booking(models.Model):
    STATUS=[('pending','Pending'),('payment_pending','Payment Pending'),('paid','Paid'),('confirmed','Confirmed'),('cancelled','Cancelled')]
    user=models.ForeignKey('users.User',on_delete=models.PROTECT,related_name='bookings'); plot=models.ForeignKey('properties.Plot',on_delete=models.PROTECT,related_name='bookings'); fraction_units=models.PositiveIntegerField(); quoted_amount=models.DecimalField(max_digits=14,decimal_places=2); booking_ref=models.CharField(max_length=40,unique=True,blank=True,null=True); agreement_accepted_at=models.DateTimeField(null=True,blank=True); lock_end_date=models.DateField(null=True,blank=True); status=models.CharField(max_length=20,choices=STATUS,default='pending'); created_at=models.DateTimeField(auto_now_add=True); updated_at=models.DateTimeField(auto_now=True)
    class Meta: db_table='bookings'

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.booking_ref:
            year = (self.created_at or timezone.now()).year
            self.booking_ref = f'BK-{year}-{self.id:04d}'
            super().save(update_fields=['booking_ref'])
