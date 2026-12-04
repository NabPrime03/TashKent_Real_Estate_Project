from django.db import models
class Ownership(models.Model):
    STATUS=[('active','Active'),('transferred','Transferred'),('cancelled','Cancelled')]
    user=models.ForeignKey('users.User',on_delete=models.PROTECT,related_name='ownerships'); plot=models.ForeignKey('properties.Plot',on_delete=models.PROTECT,related_name='ownerships'); booking=models.OneToOneField('bookings.Booking',on_delete=models.PROTECT,related_name='ownership',null=True,blank=True); payment=models.OneToOneField('payments.Payment',on_delete=models.PROTECT,related_name='ownership',null=True,blank=True); fraction_units=models.PositiveIntegerField(); purchase_price=models.DecimalField(max_digits=14,decimal_places=2); status=models.CharField(max_length=20,choices=STATUS,default='active'); purchased_at=models.DateTimeField(auto_now_add=True)
    class Meta: db_table='ownerships'; indexes=[models.Index(fields=['user']),models.Index(fields=['plot'])]
