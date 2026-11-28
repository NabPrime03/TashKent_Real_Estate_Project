from decimal import Decimal
from django.db import transaction
from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from .models import Booking
from .serializers import BookingSerializer
class BookingViewSet(viewsets.ModelViewSet):
    serializer_class=BookingSerializer
    def get_queryset(self):
        return Booking.objects.filter(user=self.request.user).select_related('plot','plot__layout','plot__layout__project')
    @transaction.atomic
    def perform_create(self,serializer):
        plot=serializer.validated_data['plot']; units=serializer.validated_data['fraction_units']; plot=type(plot).objects.select_for_update().get(pk=plot.pk)
        if plot.status not in ('available','reserved'): raise ValidationError('Plot is not available for booking.')
        if units>plot.available_fraction_units: raise ValidationError('Requested fractional units are not available.')
        amount=(plot.total_price/Decimal(plot.total_fraction_units))*units
        plot.available_fraction_units-=units
        if plot.available_fraction_units==0: plot.status='reserved'
        plot.save(update_fields=['available_fraction_units','status'])
        serializer.save(user=self.request.user,quoted_amount=amount,status='payment_pending')
