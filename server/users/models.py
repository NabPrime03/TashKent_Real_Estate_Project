from django.contrib.auth.models import AbstractUser
from django.db import models
class User(AbstractUser):
    ROLE_CHOICES=[('customer','Customer'),('admin','Admin'),('manager','Manager')]
    email=models.EmailField(unique=True,null=True,blank=True)
    phone=models.CharField(max_length=20,blank=True)
    role=models.CharField(max_length=20,choices=ROLE_CHOICES,default='customer')
    REQUIRED_FIELDS=[]
    def __str__(self): return self.email or self.username
