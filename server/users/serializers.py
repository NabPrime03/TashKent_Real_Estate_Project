import logging
import os
from django.conf import settings
from rest_framework import serializers
from .models import User

logger = logging.getLogger(__name__)

class UserSerializer(serializers.ModelSerializer):
    class Meta: model=User; fields=['id','username','email','phone','first_name','last_name','role']

class RegisterSerializer(serializers.ModelSerializer):
    password=serializers.CharField(write_only=True,min_length=8)
    email=serializers.EmailField(required=False,allow_blank=True,allow_null=True)
    role=serializers.ChoiceField(choices=[('customer','Customer'),('admin','Admin')],default='customer',required=False)
    admin_code=serializers.CharField(write_only=True,required=False,allow_blank=True)

    class Meta:
        model=User
        fields=['username','email','password','phone','first_name','last_name','role','admin_code']

    def validate_email(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            return None
        if User.objects.filter(email=cleaned).exists():
            raise serializers.ValidationError('A user with this email already exists.')
        return cleaned

    def validate(self,attrs):
        role=attrs.get('role','customer')
        admin_code=(attrs.pop('admin_code','') or '').strip()
        if role=='admin':
            configured=os.getenv('ADMIN_REGISTER_CODE','').strip()
            if configured:
                if admin_code!=configured:
                    logger.warning('Rejected admin registration for username=%s: invalid invite code', attrs.get('username'))
                    raise serializers.ValidationError({'admin_code':'Invalid admin invite code.'})
            elif not settings.DEBUG:
                logger.warning('Rejected admin registration for username=%s: disabled in production without code', attrs.get('username'))
                raise serializers.ValidationError({'role':'Admin registration requires ADMIN_REGISTER_CODE in production.'})
        return attrs

    def create(self,validated_data):
        user = User.objects.create_user(**validated_data)
        logger.info('Registered user id=%s username=%s role=%s', user.id, user.username, user.role)
        return user
