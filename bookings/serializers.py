from rest_framework import serializers
from .models import Booking
class BookingSerializer(serializers.ModelSerializer):
    class Meta: model=Booking; fields='__all__'; read_only_fields=['user','quoted_amount','status']
    def validate_fraction_units(self,v):
        if v<=0: raise serializers.ValidationError('Fraction units must be greater than zero.'); return v
