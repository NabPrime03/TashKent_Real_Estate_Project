import hashlib
import hmac

from django.conf import settings
from django.db import transaction
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.response import Response

from bookings.models import Booking
from .gateway import (
    check_gateway_payment_status,
    get_razorpay_client,
    process_gateway_payment,
)
from .models import Payment, SavedPaymentMethod
from .serializers import PaymentSerializer, SavedPaymentMethodSerializer
from .services import (
    calculate_monthly_emi,
    create_emi_plan_for_booking,
    mark_payment_failed,
    mark_payment_paid,
)


class PaymentGatewayUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Razorpay is not configured."
    default_code = "payment_gateway_unavailable"


def create_emi_plan_if_needed(booking, payment, payment_mode, emi_months):
    if payment_mode == "emi" and emi_months:
        create_emi_plan_for_booking(
            booking,
            emi_months,
            autopay_enabled=False,
            initial_payment=payment,
        )


class SavedPaymentMethodViewSet(viewsets.ModelViewSet):
    serializer_class = SavedPaymentMethodSerializer
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        return SavedPaymentMethod.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class PaymentViewSet(viewsets.ModelViewSet):
    serializer_class = PaymentSerializer
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return Payment.objects.filter(user=self.request.user).select_related(
            "booking", "booking__plot", "saved_payment_method"
        )

    @action(detail=False, methods=["get"], url_path="gateway-config")
    def gateway_config(self, request):
        configured = bool(
            settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET
        )
        return Response(
            {
                "provider": "razorpay",
                "enabled": configured,
                "key_id": settings.RAZORPAY_KEY_ID if configured else "",
            }
        )

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
            raise PaymentGatewayUnavailable()

        booking_id = request.data.get("booking")
        booking = (
            Booking.objects.select_related("plot")
            .filter(pk=booking_id, user=request.user)
            .first()
        )
        if not booking:
            raise ValidationError("Booking not found.")
        if booking.status != "payment_pending":
            raise ValidationError("Booking is not awaiting payment.")

        existing_payment = (
            booking.payments.filter(status="pending")
            .order_by("-id")
            .first()
        )
        if existing_payment:
            if (
                existing_payment.provider == "razorpay"
                and existing_payment.provider_order_id
            ):
                data = PaymentSerializer(existing_payment).data
                data["gateway"] = {
                    "gateway_connected": True,
                    "status": "pending",
                    "code": "ORDER_REUSED",
                    "message": "Continue the existing Razorpay Checkout.",
                    "provider_order_id": existing_payment.provider_order_id,
                    "key_id": settings.RAZORPAY_KEY_ID,
                    "order_id": existing_payment.provider_order_id,
                    "amount": int(existing_payment.amount * 100),
                    "currency": settings.RAZORPAY_CURRENCY,
                }
                return Response(data, status=status.HTTP_200_OK)
            raise ValidationError(
                "A payment is already in progress for this booking."
            )
        if booking.payments.filter(status="paid").exists():
            raise ValidationError("Payment already exists for this booking.")

        payment_mode = (
            "emi" if request.data.get("payment_mode") == "emi" else "full"
        )
        raw_emi = request.data.get("emi_months")
        emi_months = (
            int(raw_emi)
            if payment_mode == "emi" and raw_emi
            else None
        )
        charge_amount = (
            calculate_monthly_emi(booking.quoted_amount, emi_months)
            if payment_mode == "emi" and emi_months
            else booking.quoted_amount
        )

        payment = Payment.objects.create(
            booking=booking,
            user=request.user,
            amount=charge_amount,
            status="pending",
            provider="razorpay",
            payment_method="razorpay_checkout",
            payment_mode=payment_mode,
            emi_months=emi_months,
            autopay_enabled=False,
        )
        create_emi_plan_if_needed(
            booking,
            payment,
            payment_mode,
            emi_months,
        )
        gateway_result = process_gateway_payment(payment, request.data)
        gateway_status = gateway_result.get("status", "pending")
        if gateway_status == "paid":
            mark_payment_paid(
                payment,
                gateway_result.get("provider_payment_id", ""),
            )
        if gateway_status == "failed":
            mark_payment_failed(payment)

        data = PaymentSerializer(payment).data
        data["gateway"] = gateway_result
        return Response(data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def verify(self, request, pk=None):
        payment = self.get_object()
        order_id = str(request.data.get("razorpay_order_id") or "")
        payment_id = str(request.data.get("razorpay_payment_id") or "")
        signature = str(request.data.get("razorpay_signature") or "")

        if not order_id or not payment_id or not signature:
            raise ValidationError("Missing Razorpay verification fields.")
        if payment.provider != "razorpay":
            raise ValidationError("This payment was not created with Razorpay.")
        if order_id != payment.provider_order_id:
            raise ValidationError("Razorpay order does not match this payment.")

        expected_signature = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode(),
            f"{order_id}|{payment_id}".encode(),
            hashlib.sha256,
        ).hexdigest()
        if not hmac.compare_digest(expected_signature, signature):
            raise ValidationError("Invalid Razorpay payment signature.")

        provider_payment = get_razorpay_client().payment.fetch(payment_id)
        if provider_payment["order_id"] != payment.provider_order_id:
            raise ValidationError("Razorpay payment belongs to another order.")
        expected_amount = int(payment.amount * 100)
        if (
            int(provider_payment["amount"]) != expected_amount
            or provider_payment["currency"] != settings.RAZORPAY_CURRENCY
        ):
            raise ValidationError(
                "Razorpay payment amount or currency mismatch."
            )

        payment.provider_payment_id = payment_id
        payment.save(update_fields=["provider_payment_id", "updated_at"])
        if provider_payment["status"] == "captured":
            mark_payment_paid(payment, payment_id)
        elif provider_payment["status"] == "failed":
            mark_payment_failed(payment)

        return Response(PaymentSerializer(payment).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def check_status(self, request, pk=None):
        payment = self.get_object()
        gateway_result = check_gateway_payment_status(payment)
        gateway_status = gateway_result.get("status", payment.status)
        if gateway_status == "paid" and payment.status != "paid":
            mark_payment_paid(
                payment,
                gateway_result.get("provider_payment_id", ""),
            )
        elif gateway_status == "failed" and payment.status == "pending":
            mark_payment_failed(payment)

        data = PaymentSerializer(payment).data
        data["gateway"] = gateway_result
        return Response(data)


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def webhook(request):
    return Response(
        {"detail": "Razorpay webhook processing is disabled."},
        status=status.HTTP_501_NOT_IMPLEMENTED,
    )
