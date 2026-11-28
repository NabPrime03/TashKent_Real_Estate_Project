from django.db import transaction
from rest_framework import viewsets,permissions,status
from rest_framework.decorators import action,api_view,permission_classes
from rest_framework.response import Response
from .models import Payment
from .serializers import PaymentSerializer
class PaymentViewSet(viewsets.ModelViewSet):
    serializer_class=PaymentSerializer
    http_method_names=['get','post','head','options']
    def get_queryset(self): return Payment.objects.filter(user=self.request.user).select_related('booking','booking__plot')
    def perform_create(self,serializer):
        booking=self.request.data.get('booking');
        from bookings.models import Booking
        b=Booking.objects.filter(pk=booking,user=self.request.user).first()
        if not b: from rest_framework.exceptions import ValidationError; raise ValidationError('Booking not found.')
        if b.status!='payment_pending': from rest_framework.exceptions import ValidationError; raise ValidationError('Booking is not awaiting payment.')
        if hasattr(b,'payment'): from rest_framework.exceptions import ValidationError; raise ValidationError('Payment already exists for this booking.')
        serializer.save(user=self.request.user,amount=b.quoted_amount,status='pending',provider='demo_pending')
    @action(detail=True,methods=['post'])
    @transaction.atomic
    def demo_confirm(self,request,pk=None):
        payment=self.get_object()
        if payment.status=='paid': return Response(PaymentSerializer(payment).data)
        payment.status='paid'; payment.provider_payment_id=f'DEMO-{payment.id}'; payment.save()
        b=payment.booking; b.status='paid'; b.save(update_fields=['status','updated_at'])
        from ownership.models import Ownership
        Ownership.objects.create(user=b.user,plot=b.plot,fraction_units=b.fraction_units,purchase_price=b.quoted_amount)
        return Response(PaymentSerializer(payment).data)
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def webhook(request):
    # Provider-specific signature verification must be implemented when gateway is selected.
    return Response({'received':True,'message':'Webhook placeholder. Add provider signature verification before production use.'},status=status.HTTP_200_OK)
