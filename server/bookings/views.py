from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, viewsets
from rest_framework.decorators import api_view, permission_classes, renderer_classes
from rest_framework.exceptions import ValidationError
from rest_framework.renderers import JSONRenderer
from rest_framework.response import Response
from common.cron import execute_cron_job
from .models import Booking
from .serializers import BookingSerializer
from .services import check_booking_locks
from notifications.utils import notify_admins


class BookingViewSet(viewsets.ModelViewSet):
    serializer_class = BookingSerializer
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return (
            Booking.objects.filter(user=self.request.user)
            .select_related("plot", "plot__layout", "plot__layout__project", "emi_plan")
            .prefetch_related("payments", "emi_plan__installments")
            .order_by("-created_at")
        )

    @transaction.atomic
    def perform_create(self, serializer):
        plot = serializer.validated_data["plot"]
        units = serializer.validated_data["fraction_units"]
        plot = type(plot).objects.select_for_update().get(pk=plot.pk)
        if plot.status not in ("available", "reserved"):
            raise ValidationError("Plot is not available for booking.")
        if units > plot.available_fraction_units:
            raise ValidationError("Requested fractional units are not available.")
        amount = (plot.total_price / Decimal(plot.total_fraction_units)) * units
        plot.available_fraction_units -= units
        if plot.available_fraction_units == 0:
            plot.status = "reserved"
        plot.save(
            update_fields=[
                "available_fraction_units",
                "available_area_sqft",
                "available_price",
                "status",
            ]
        )
        now = timezone.now()
        try:
            lock_end = now.date().replace(year=now.year + 3)
        except ValueError:
            lock_end = now.date().replace(year=now.year + 3, day=28)
        booking = serializer.save(
            user=self.request.user,
            quoted_amount=amount,
            status="payment_pending",
            agreement_accepted_at=now,
            lock_end_date=lock_end,
        )
        notify_admins(
            category="booking",
            target_page="bookings",
            target_type="booking",
            target_id=booking.id,
            title=f"New Plot Booking #{booking.id}",
            message=f"{self.request.user.username} booked {units} units on Plot #{plot.plot_number}.",
        )


@api_view(["POST", "GET"])
@permission_classes([permissions.AllowAny])
@renderer_classes([JSONRenderer])
def cron_check_locks(request):
    return execute_cron_job(request, "check_booking_locks", check_booking_locks)
