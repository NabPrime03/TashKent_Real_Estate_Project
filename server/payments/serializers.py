from rest_framework import serializers
from .models import Payment, SavedPaymentMethod


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = '__all__'
        read_only_fields = ['user', 'amount', 'provider', 'provider_order_id', 'provider_payment_id', 'invoice_id', 'status']


class SavedPaymentMethodSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavedPaymentMethod
        fields = ['id', 'method_type', 'title', 'badge', 'label', 'expiry', 'bank_name', 'is_default', 'created_at']
        read_only_fields = ['id', 'created_at']
