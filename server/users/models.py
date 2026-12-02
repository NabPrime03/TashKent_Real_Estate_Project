from django.contrib.auth.models import AbstractUser
from django.db import models
class User(AbstractUser):
    ROLE_CHOICES=[('customer','Customer'),('admin','Admin'),('manager','Manager')]
    email=models.EmailField(unique=True,null=True,blank=True)
    phone=models.CharField(max_length=20,blank=True)
    alternate_phone=models.CharField(max_length=20,blank=True,default='')
    date_of_birth=models.DateField(null=True,blank=True)
    apartment=models.CharField(max_length=200,blank=True,default='')
    address=models.TextField(blank=True,default='')
    city=models.CharField(max_length=100,blank=True,default='')
    state=models.CharField(max_length=100,blank=True,default='')
    pincode=models.CharField(max_length=20,blank=True,default='')
    role=models.CharField(max_length=20,choices=ROLE_CHOICES,default='customer')
    REQUIRED_FIELDS=[]
    class Meta: db_table='users'
    def save(self, *args, **kwargs):
        if self.email == '':
            self.email = None
        super().save(*args, **kwargs)
    def __str__(self): return self.email or self.username
