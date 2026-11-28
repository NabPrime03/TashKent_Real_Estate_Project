from django.db import models
class Document(models.Model):
    DOC_TYPES=[('receipt','Payment Receipt'),('ownership','Ownership Document'),('agreement','Agreement'),('other','Other')]
    user=models.ForeignKey('users.User',on_delete=models.CASCADE,related_name='documents'); booking=models.ForeignKey('bookings.Booking',on_delete=models.CASCADE,null=True,blank=True); name=models.CharField(max_length=255); document_type=models.CharField(max_length=20,choices=DOC_TYPES,default='other'); file=models.FileField(upload_to='documents/'); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: db_table='documents'
