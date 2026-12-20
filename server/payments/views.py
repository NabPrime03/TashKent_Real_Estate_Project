import hashlib
import hmac

from django.conf import settings
from django.db import transaction
from django.db.models import F
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.response import Response

from bookings.models import Booking
from common.cron import authorize_cron_request
from .gateway import (
    check_gateway_payment_status,
    get_razorpay_client,
    process_gateway_payment,
)
from .models import EmiInstallment, Payment, SavedPaymentMethod
from .serializers import PaymentSerializer, SavedPaymentMethodSerializer
from .services import (
    calculate_monthly_emi,
    create_emi_plan_for_booking,
    mark_payment_failed,
    mark_payment_paid,
    process_emi_installments,
    reconcile_pending_payments,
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

    @action(detail=False, methods=["post"], url_path="pay-installment")
    @transaction.atomic
    def pay_installment(self, request):
        if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
            raise PaymentGatewayUnavailable()

        installment_id = request.data.get("installment_id")
        booking_id = request.data.get("booking")

        if installment_id:
            inst = (
                EmiInstallment.objects.select_for_update()
                .select_related("plan", "plan__booking")
                .filter(pk=installment_id, plan__user=request.user)
                .first()
            )
        elif booking_id:
            inst = (
                EmiInstallment.objects.select_for_update()
                .select_related("plan", "plan__booking")
                .filter(
                    plan__booking_id=booking_id,
                    plan__user=request.user,
                    status__in=("overdue", "pending", "upcoming"),
                )
                .order_by("installment_number")
                .first()
            )
        else:
            raise ValidationError("Provide either installment_id or booking.")

        if not inst:
            raise ValidationError("No payable EMI installment found.")

        plan = inst.plan
        booking = plan.booking
        if plan.status != "active" or booking.status not in ("paid", "confirmed"):
            raise ValidationError("EMI plan is not active.")
        if inst.status == "paid":
            raise ValidationError("This EMI installment is already paid.")
        if inst.status == "cancelled":
            raise ValidationError("This EMI installment has been cancelled.")

        if (
            inst.payment
            and inst.payment.status == "pending"
            and inst.payment.provider == "razorpay"
            and inst.payment.provider_order_id
        ):
            data = PaymentSerializer(inst.payment).data
            data["installment_id"] = inst.id
            data["installment_number"] = inst.installment_number
            data["gateway"] = {
                "gateway_connected": True,
                "status": "pending",
                "code": "ORDER_REUSED",
                "message": "Continue the existing Razorpay Checkout.",
                "provider_order_id": inst.payment.provider_order_id,
                "key_id": settings.RAZORPAY_KEY_ID,
                "order_id": inst.payment.provider_order_id,
                "amount": int(inst.payment.amount * 100),
                "currency": settings.RAZORPAY_CURRENCY,
            }
            return Response(data, status=status.HTTP_200_OK)

        payment = Payment.objects.create(
            booking=booking,
            user=request.user,
            amount=inst.amount,
            status="pending",
            provider="razorpay",
            payment_method="razorpay_checkout",
            payment_mode="emi",
            emi_months=plan.total_months,
            autopay_enabled=False,
        )
        inst.payment = payment
        inst.attempt_count = F("attempt_count") + 1
        if inst.status == "upcoming":
            inst.status = "pending"
        inst.save(update_fields=["payment", "attempt_count", "status"])

        gateway_result = process_gateway_payment(payment, request.data)
        gateway_status = gateway_result.get("status", "pending")
        if gateway_status == "paid":
            mark_payment_paid(
                payment,
                gateway_result.get("provider_payment_id", ""),
            )
        elif gateway_status == "failed":
            mark_payment_failed(payment)

        data = PaymentSerializer(payment).data
        data["installment_id"] = inst.id
        data["installment_number"] = inst.installment_number
        data["gateway"] = gateway_result
        return Response(data, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def webhook(request):
    return Response(
        {"detail": "Razorpay webhook processing is disabled."},
        status=status.HTTP_501_NOT_IMPLEMENTED,
    )


@api_view(["POST", "GET"])
@permission_classes([permissions.AllowAny])
def cron_reconcile_pending(request):
    auth_error = authorize_cron_request(request)
    if auth_error is not None:
        return auth_error
    summary = reconcile_pending_payments()
    return Response({"ok": True, "job": "reconcile_pending_payments", **summary})


@api_view(["POST", "GET"])
@permission_classes([permissions.AllowAny])
def cron_process_emi(request):
    auth_error = authorize_cron_request(request)
    if auth_error is not None:
        return auth_error
    summary = process_emi_installments()
    return Response({"ok": True, "job": "process_emi_installments", **summary})
