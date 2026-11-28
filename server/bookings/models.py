from django.db import models
class Booking(models.Model):
    STATUS=[('pending','Pending'),('payment_pending','Payment Pending'),('paid','Paid'),('confirmed','Confirmed'),('cancelled','Cancelled')]
    user=models.ForeignKey('users.User',on_delete=models.PROTECT,related_name='bookings'); plot=models.ForeignKey('properties.Plot',on_delete=models.PROTECT,related_name='bookings'); fraction_units=models.PositiveIntegerField(); quoted_amount=models.DecimalField(max_digits=14,decimal_places=2); status=models.CharField(max_length=20,choices=STATUS,default='pending'); created_at=models.DateTimeField(auto_now_add=True); updated_at=models.DateTimeField(auto_now=True)
    class Meta: db_table='bookings'
