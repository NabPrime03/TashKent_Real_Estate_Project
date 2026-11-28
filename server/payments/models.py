from django.db import models
class Payment(models.Model):
    STATUS=[('created','Created'),('pending','Pending'),('paid','Paid'),('failed','Failed'),('refunded','Refunded')]
    booking=models.OneToOneField('bookings.Booking',on_delete=models.PROTECT,related_name='payment'); user=models.ForeignKey('users.User',on_delete=models.PROTECT); amount=models.DecimalField(max_digits=14,decimal_places=2); provider=models.CharField(max_length=50,default='pending_provider'); provider_order_id=models.CharField(max_length=120,blank=True); provider_payment_id=models.CharField(max_length=120,blank=True); status=models.CharField(max_length=20,choices=STATUS,default='created'); created_at=models.DateTimeField(auto_now_add=True); updated_at=models.DateTimeField(auto_now=True)
    class Meta: db_table='payments'
