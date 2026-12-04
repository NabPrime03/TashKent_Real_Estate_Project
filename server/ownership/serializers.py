from rest_framework import serializers
from .models import Ownership
class OwnershipSerializer(serializers.ModelSerializer):
    booking_ref = serializers.CharField(source='booking.booking_ref', read_only=True, default=None)
    invoice_id = serializers.CharField(source='payment.invoice_id', read_only=True, default=None)
    class Meta: model=Ownership; fields='__all__'; read_only_fields=['user','booking','payment']
