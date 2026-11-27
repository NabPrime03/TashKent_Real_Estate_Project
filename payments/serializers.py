from rest_framework import serializers
from .models import Payment

class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model=Payment
        fields='__all__'
        read_only_fields=['user','amount','provider','provider_order_id','provider_payment_id','status']
