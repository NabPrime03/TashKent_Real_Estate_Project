from django.db import transaction
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from bookings.models import Booking
from notifications.utils import notify_admins
from .gateway import check_gateway_payment_status, process_gateway_payment
from .models import Payment, SavedPaymentMethod
from .serializers import PaymentSerializer, SavedPaymentMethodSerializer
from .services import (
    calculate_monthly_emi,
    create_emi_plan_for_booking,
    mark_payment_failed,
    mark_payment_paid,
)


class SavedPaymentMethodViewSet(viewsets.ModelViewSet):
    serializer_class = SavedPaymentMethodSerializer
    http_method_names = ['get', 'post', 'delete', 'head', 'options']

    def get_queryset(self):
        return SavedPaymentMethod.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class PaymentViewSet(viewsets.ModelViewSet):
    serializer_class = PaymentSerializer
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        return Payment.objects.filter(user=self.request.user).select_related(
            'booking', 'booking__plot', 'saved_payment_method'
        )

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        booking_id = request.data.get('booking')
        b = (
            Booking.objects.select_related('plot')
            .filter(pk=booking_id, user=request.user)
            .first()
        )
        if not b:
            raise ValidationError('Booking not found.')
        if b.status != 'payment_pending':
            raise ValidationError('Booking is not awaiting payment.')
        if b.payments.filter(status__in=['pending', 'paid']).exists():
            raise ValidationError('Payment already exists for this booking.')

        payment_method = str(request.data.get('payment_method') or '').strip()[:50]
        payment_mode = 'emi' if request.data.get('payment_mode') == 'emi' else 'full'
        raw_emi = request.data.get('emi_months')
        emi_months = int(raw_emi) if payment_mode == 'emi' and raw_emi else None
        autopay_enabled = bool(request.data.get('autopay_enabled', False))
        reference_number = str(request.data.get('reference_number') or '').strip()[:120]

        saved_method_obj = None
        saved_method_id = request.data.get('saved_method_id')
        if saved_method_id:
            saved_method_obj = SavedPaymentMethod.objects.filter(
                pk=saved_method_id, user=request.user
            ).first()

        # Save masked payment method if requested (CVV is never persisted)
        if (
            not saved_method_obj
            and request.data.get('save_method')
            and isinstance(request.data.get('saved_method'), dict)
        ):
            sm = request.data['saved_method']
            m_type = sm.get('method_type')
            label = str(sm.get('label') or '').strip()[:120]
            if m_type in ('upi', 'card', 'netbanking', 'bank') and label:
                saved_method_obj, _ = SavedPaymentMethod.objects.get_or_create(
                    user=request.user,
                    method_type=m_type,
                    label=label,
                    defaults={
                        'title': str(sm.get('title') or m_type.upper())[:80],
                        'badge': str(sm.get('badge') or m_type.upper())[:20],
                        'expiry': str(sm.get('expiry') or '')[:10],
                        'bank_name': str(sm.get('bank_name') or '')[:100],
                    },
                )

        charge_amount = (
            calculate_monthly_emi(b.quoted_amount, emi_months)
            if payment_mode == 'emi' and emi_months
            else b.quoted_amount
        )

        payment = Payment.objects.create(
            booking=b,
            user=request.user,
            amount=charge_amount,
            status='pending',
            provider='not_integrated',
            payment_method=payment_method,
            payment_mode=payment_mode,
            emi_months=emi_months,
            autopay_enabled=autopay_enabled if payment_mode == 'emi' else False,
            saved_payment_method=saved_method_obj,
            reference_number=reference_number,
        )

        if payment_mode == 'emi' and emi_months:
            create_emi_plan_for_booking(
                b,
                emi_months,
                autopay_enabled=autopay_enabled,
                saved_payment_method=saved_method_obj,
                initial_payment=payment,
            )

        gateway_result = process_gateway_payment(payment, request.data)
        gw_status = gateway_result.get('status', 'pending')

        if gw_status == 'paid':
            payment.provider_order_id = gateway_result.get('provider_order_id', '')
            mark_payment_paid(
                payment, gateway_result.get('provider_payment_id', '')
            )
        elif gw_status == 'failed':
            mark_payment_failed(payment)
        else:
            notify_admins(
                category='payment',
                target_page='bookings',
                target_type='booking',
                target_id=b.id,
                title=f'Payment Pending ({b.booking_ref or f"BK-{b.id}"})',
                message=f'{request.user.username} submitted {payment_method or "payment"} ({payment_mode.upper()}) for Plot #{b.plot.plot_number}.',
            )

        data = PaymentSerializer(payment).data
        data['gateway'] = gateway_result
        return Response(data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def check_status(self, request, pk=None):
        payment = self.get_object()
        gateway_result = check_gateway_payment_status(payment)
        gw_status = gateway_result.get('status', payment.status)
        if gw_status == 'paid' and payment.status != 'paid':
            mark_payment_paid(
                payment, gateway_result.get('provider_payment_id', '')
            )
        elif gw_status == 'failed' and payment.status == 'pending':
            mark_payment_failed(payment)
        data = PaymentSerializer(payment).data
        data['gateway'] = gateway_result
        return Response(data)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def demo_confirm(self, request, pk=None):
        payment = self.get_object()
        if payment.status == 'paid':
            return Response(PaymentSerializer(payment).data)
        mark_payment_paid(payment, f'DEMO-{payment.id}')
        return Response(PaymentSerializer(payment).data)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def webhook(request):
    # Provider-specific signature verification must be implemented when gateway is selected.
    return Response(
        {
            'received': True,
            'message': 'Webhook placeholder. Add provider signature verification before production use.',
        },
        status=status.HTTP_200_OK,
    )
