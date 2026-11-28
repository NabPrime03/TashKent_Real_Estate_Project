from django.db import models
class Notification(models.Model):
    user=models.ForeignKey('users.User',on_delete=models.CASCADE,related_name='notifications'); title=models.CharField(max_length=200); message=models.TextField(); is_read=models.BooleanField(default=False); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: db_table='notifications'
