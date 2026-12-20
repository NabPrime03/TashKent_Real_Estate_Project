from django.db import transaction
from django.db.models import Count, Exists, F, OuterRef, Sum
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response

from users.models import User
from properties.models import (
    Project,
    LandDocument,
    LandDocumentAccessLog,
    BuyerRequest,
    Layout,
    Plot,
    PlotTourPhoto,
    PlotTourSpot,
)
from properties.serializers import (
    LandDocumentSerializer,
    PlotTourPhotoSerializer,
    PlotTourSpotSerializer,
)
from properties.views import RequireCompleteDealerProfileForPublishMixin
from bookings.models import Booking
from payments.models import Payment
from ownership.models import Ownership
from documents.models import Document
from notifications.models import Notification
from notifications.utils import notify_customers, notify_user

from .permissions import IsAdminOrManager
from .serializers import (
    AdminUserSerializer,
    AdminProjectSerializer,
    AdminLayoutSerializer,
    AdminPlotSerializer,
    AdminBookingSerializer,
    AdminPaymentSerializer,
    AdminOwnershipSerializer,
    AdminDocumentSerializer,
    AdminNotificationSerializer,
    AdminDocAccessLogSerializer,
    AdminBuyerRequestSerializer,
)


class AdminUserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.filter(role="customer", is_superuser=False).order_by(
        "-date_joined"
    )
    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminOrManager]
    search_fields = ["username", "email", "phone", "first_name", "last_name"]


class AdminProjectViewSet(
    RequireCompleteDealerProfileForPublishMixin, viewsets.ModelViewSet
):
    queryset = Project.objects.prefetch_related("land_documents").all().order_by("-id")
    serializer_class = AdminProjectSerializer
    permission_classes = [IsAdminOrManager]

    def perform_create(self, serializer):
        project = serializer.save()
        if project.status == "active":
            notify_customers(
                category="property",
                target_page="layouts",
                target_type="project",
                target_id=project.id,
                title=f"New Layout Registered: {project.name}",
                message=f'{project.name} ({project.location or "Verified Location"}) is now live to explore.',
            )

    def perform_update(self, serializer):
        old_status = serializer.instance.status
        project = serializer.save()
        if old_status != "active" and project.status == "active":
            notify_customers(
                category="property",
                target_page="layouts",
                target_type="project",
                target_id=project.id,
                title=f"New Layout Registered: {project.name}",
                message=f'{project.name} ({project.location or "Verified Location"}) is now live to explore.',
            )

    @action(
        detail=True,
        methods=["get", "post"],
        url_path="documents",
        parser_classes=[MultiPartParser, FormParser, JSONParser],
    )
    def documents(self, request, pk=None):
        project = self.get_object()
        if request.method == "GET":
            qs = project.land_documents.all()
            return Response(
                LandDocumentSerializer(qs, many=True, context={"request": request}).data
            )

        doc_key = str(request.data.get("doc_key") or "").strip()
        label = str(request.data.get("label") or "").strip()
        reference_number = str(request.data.get("reference_number") or "").strip()
        doc_file = request.FILES.get("file")

        if not doc_key or not doc_file:
            return Response(
                {"detail": "doc_key and file are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        doc_obj, _ = LandDocument.objects.update_or_create(
            project=project,
            doc_key=doc_key,
            defaults={
                "label": label or doc_key,
                "reference_number": reference_number,
                "file": doc_file,
            },
        )
        return Response(
            LandDocumentSerializer(doc_obj, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class AdminLayoutViewSet(viewsets.ModelViewSet):
    queryset = Layout.objects.select_related("project").all().order_by("-id")
    serializer_class = AdminLayoutSerializer
    permission_classes = [IsAdminOrManager]


class AdminPlotViewSet(viewsets.ModelViewSet):
    queryset = (
        Plot.objects.select_related("layout", "layout__project")
        .prefetch_related("tour_photos", "tour_spots")
        .all()
        .order_by("layout_id", "plot_number")
    )
    serializer_class = AdminPlotSerializer
    permission_classes = [IsAdminOrManager]

    @action(
        detail=True,
        methods=["get", "post"],
        url_path="tour-photos",
        parser_classes=[MultiPartParser, FormParser, JSONParser],
    )
    def tour_photos(self, request, pk=None):
        plot = self.get_object()
        if request.method == "GET":
            qs = plot.tour_photos.all()
            return Response(
                PlotTourPhotoSerializer(
                    qs, many=True, context={"request": request}
                ).data
            )

        files = request.FILES.getlist("images") or request.FILES.getlist("image")
        if not files:
            return Response(
                {"detail": "No image file(s) provided."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        is_360 = str(request.data.get("is_360", "true")).lower() in ("true", "1", "yes")
        base_order = plot.tour_photos.count()
        created = []
        for offset, f in enumerate(files):
            label = request.data.get("label") or f.name.rsplit(".", 1)[0]
            photo = PlotTourPhoto.objects.create(
                plot=plot,
                label=label[:120],
                image=f,
                is_360=is_360,
                sort_order=int(request.data.get("sort_order", base_order + offset)),
            )
            created.append(photo)
        data = PlotTourPhotoSerializer(
            created, many=True, context={"request": request}
        ).data
        return Response(data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["patch", "delete"],
        url_path="tour-photos/(?P<photo_id>[^/.]+)",
    )
    def tour_photo_detail(self, request, pk=None, photo_id=None):
        plot = self.get_object()
        photo = plot.tour_photos.filter(id=photo_id).first()
        if not photo:
            return Response(
                {"detail": "Tour photo not found."}, status=status.HTTP_404_NOT_FOUND
            )
        if request.method == "DELETE":
            photo.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        serializer = PlotTourPhotoSerializer(
            photo, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    @action(detail=True, methods=["get", "put"], url_path="tour-spots")
    def tour_spots(self, request, pk=None):
        plot = self.get_object()
        if request.method == "GET":
            return Response(
                PlotTourSpotSerializer(plot.tour_spots.all(), many=True).data
            )

        spots_payload = request.data.get("spots", [])
        if not isinstance(spots_payload, list):
            return Response(
                {"detail": "spots must be a list."}, status=status.HTTP_400_BAD_REQUEST
            )

        valid_photo_ids = set(plot.tour_photos.values_list("id", flat=True))
        with transaction.atomic():
            plot.tour_spots.all().delete()
            id_map = {}
            created_spots = []
            for idx, item in enumerate(spots_payload):
                photo_id = item.get("photo_id")
                if photo_id not in valid_photo_ids:
                    photo_id = None
                spot = PlotTourSpot.objects.create(
                    plot=plot,
                    photo_id=photo_id,
                    label=str(item.get("label") or f"Spot {idx + 1}")[:120],
                    is_entry=bool(item.get("is_entry", idx == 0)),
                    links={},
                    sort_order=int(item.get("sort_order", idx)),
                )
                client_key = item.get("client_id")
                if client_key is not None:
                    id_map[str(client_key)] = spot.id
                created_spots.append((spot, item.get("links") or {}))

            allowed_dirs = {"nw", "n", "ne", "w", "e", "sw", "s", "se"}
            for spot, raw_links in created_spots:
                resolved = {}
                if isinstance(raw_links, dict):
                    for d, target_key in raw_links.items():
                        if d in allowed_dirs and target_key is not None:
                            resolved_id = id_map.get(str(target_key))
                            if resolved_id:
                                resolved[d] = resolved_id
                spot.links = resolved
                spot.save(update_fields=["links"])

        return Response(PlotTourSpotSerializer(plot.tour_spots.all(), many=True).data)


class AdminBookingViewSet(viewsets.ModelViewSet):
    queryset = (
        Booking.objects.select_related(
            "user", "plot", "plot__layout", "plot__layout__project"
        )
        .all()
        .order_by("-created_at")
    )
    serializer_class = AdminBookingSerializer
    permission_classes = [IsAdminOrManager]

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        booking = self.get_object()
        booking.status = "confirmed"
        booking.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(booking).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        from django.db import transaction
        from payments.services import cancel_booking_and_release_units

        obj = self.get_object()
        with transaction.atomic():
            booking = (
                Booking.objects.select_for_update()
                .select_related("plot")
                .get(pk=obj.pk)
            )
            cancel_booking_and_release_units(booking)
            booking.refresh_from_db()
        return Response(self.get_serializer(booking).data)

    @action(detail=True, methods=["post"])
    def approve_payment(self, request, pk=None):
        from django.db import transaction
        from payments.services import mark_payment_paid

        booking = self.get_object()
        with transaction.atomic():
            payment = booking.payments.filter(status="pending").order_by("-id").first()
            if payment:
                if payment.provider == "razorpay":
                    raise ValidationError(
                        "Razorpay payments must be confirmed by provider verification."
                    )
                mark_payment_paid(payment, f"ADMIN-{request.user.id}-{payment.id}")
            booking.refresh_from_db()
        return Response(self.get_serializer(booking).data)

    @action(detail=True, methods=["post"])
    def reject_payment(self, request, pk=None):
        from django.db import transaction
        from payments.services import mark_payment_failed

        booking = self.get_object()
        with transaction.atomic():
            payment = booking.payments.filter(status="pending").order_by("-id").first()
            if payment:
                if payment.provider == "razorpay":
                    raise ValidationError(
                        "Razorpay payment failures must be confirmed by the provider."
                    )
                mark_payment_failed(payment)
            booking.refresh_from_db()
        return Response(self.get_serializer(booking).data)


class AdminPaymentViewSet(viewsets.ModelViewSet):
    queryset = (
        Payment.objects.select_related("user", "booking", "booking__plot")
        .all()
        .order_by("-created_at")
    )
    serializer_class = AdminPaymentSerializer
    permission_classes = [IsAdminOrManager]
    http_method_names = ["get", "patch", "put", "head", "options"]

    def perform_update(self, serializer):
        payment = serializer.instance
        protected_fields = {
            "provider",
            "provider_order_id",
            "provider_payment_id",
            "status",
        }
        if payment.provider == "razorpay" and protected_fields.intersection(
            serializer.validated_data
        ):
            raise ValidationError(
                "Razorpay payment state is managed by provider verification."
            )
        serializer.save()


class AdminOwnershipViewSet(viewsets.ModelViewSet):
    queryset = (
        Ownership.objects.select_related(
            "user", "plot", "plot__layout", "plot__layout__project"
        )
        .all()
        .order_by("-purchased_at")
    )
    serializer_class = AdminOwnershipSerializer
    permission_classes = [IsAdminOrManager]


class AdminDocumentViewSet(viewsets.ModelViewSet):
    queryset = (
        Document.objects.select_related("user", "booking").all().order_by("-created_at")
    )
    serializer_class = AdminDocumentSerializer
    permission_classes = [IsAdminOrManager]


class AdminNotificationViewSet(viewsets.ModelViewSet):
    queryset = Notification.objects.select_related("user").all().order_by("-created_at")
    serializer_class = AdminNotificationSerializer
    permission_classes = [IsAdminOrManager]


class AdminDashboardViewSet(viewsets.ViewSet):
    permission_classes = [IsAdminOrManager]

    def list(self, request):
        app_users = User.objects.filter(is_superuser=False)
        total_area_sqft = float(
            Plot.objects.aggregate(total=Sum("area_sqft"))["total"] or 0
        )
        available_area_sqft = float(
            Plot.objects.aggregate(total=Sum("available_area_sqft"))["total"] or 0
        )
        sold_area_sqft = sum(
            (
                float(o.plot.area_sqft or 0)
                * o.fraction_units
                / max(o.plot.total_fraction_units or 100, 1)
            )
            for o in Ownership.objects.filter(status="active").select_related("plot")
        )
        reserved_area_sqft = max(
            0.0, round(total_area_sqft - available_area_sqft - sold_area_sqft, 2)
        )
        partially_booked_plots = Plot.objects.filter(
            available_fraction_units__gt=0,
            available_fraction_units__lt=F("total_fraction_units"),
        ).count()

        data = {
            "users": {
                "total": app_users.count(),
                "customers": app_users.filter(role="customer").count(),
                "admins": app_users.filter(role="admin").count(),
                "managers": app_users.filter(role="manager").count(),
                "active": app_users.filter(is_active=True).count(),
            },
            "properties": {
                "projects": Project.objects.count(),
                "active_projects": Project.objects.filter(status="active").count(),
                "layouts": Layout.objects.count(),
                "plots": Plot.objects.count(),
                "available_plots": Plot.objects.filter(status="available").count(),
                "partially_booked_plots": partially_booked_plots,
                "reserved_plots": Plot.objects.filter(status="reserved").count(),
                "sold_plots": Plot.objects.filter(status="sold").count(),
                "total_area_sqft": round(total_area_sqft, 2),
                "available_area_sqft": round(available_area_sqft, 2),
                "sold_area_sqft": round(sold_area_sqft, 2),
                "reserved_area_sqft": reserved_area_sqft,
            },
            "bookings": {
                "total": Booking.objects.count(),
                "pending": Booking.objects.filter(status="pending").count(),
                "payment_pending": Booking.objects.filter(
                    status="payment_pending"
                ).count(),
                "paid": Booking.objects.filter(status="paid").count(),
                "confirmed": Booking.objects.filter(status="confirmed").count(),
                "cancelled": Booking.objects.filter(status="cancelled").count(),
            },
            "payments": {
                "total": Payment.objects.count(),
                "paid_count": Payment.objects.filter(status="paid").count(),
                "pending_count": Payment.objects.filter(status="pending").count(),
                "failed_count": Payment.objects.filter(status="failed").count(),
                "paid_amount": Payment.objects.filter(status="paid").aggregate(
                    total=Sum("amount")
                )["total"]
                or 0,
            },
            "ownership": {
                "active": Ownership.objects.filter(status="active").count(),
                "transferred": Ownership.objects.filter(status="transferred").count(),
                "cancelled": Ownership.objects.filter(status="cancelled").count(),
            },
        }
        return Response(data)


class AdminDocAccessLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AdminDocAccessLogSerializer
    permission_classes = [IsAdminOrManager]

    def get_queryset(self):
        has_booking = Exists(Booking.objects.filter(user_id=OuterRef("user_id")))
        has_ownership = Exists(Ownership.objects.filter(user_id=OuterRef("user_id")))
        return (
            LandDocumentAccessLog.objects.select_related("project", "user")
            .annotate(is_existing_buyer=has_booking | has_ownership)
            .order_by("-created_at")
        )


class AdminBuyerRequestViewSet(viewsets.ModelViewSet):
    serializer_class = AdminBuyerRequestSerializer
    permission_classes = [IsAdminOrManager]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    http_method_names = ["get", "patch", "head", "options"]

    def get_queryset(self):
        has_booking = Exists(Booking.objects.filter(user_id=OuterRef("user_id")))
        has_ownership = Exists(Ownership.objects.filter(user_id=OuterRef("user_id")))
        return (
            BuyerRequest.objects.select_related("project", "plot", "user")
            .prefetch_related("attached_land_docs", "user__bookings__plot__layout__project")
            .annotate(is_existing_buyer=has_booking | has_ownership)
            .order_by("-created_at")
        )

    def perform_update(self, serializer):
        import json as _json

        old_reply = serializer.instance.admin_reply
        old_slot = serializer.instance.proposed_slot
        old_status = serializer.instance.status
        new_status = serializer.validated_data.get("status", old_status)
        allowed_transitions = {
            "pending": {"pending", "completed", "cancelled"},
            "in_progress": {"in_progress", "completed", "cancelled"},
            "completed": {"completed"},
            "cancelled": {"cancelled"},
        }
        if new_status not in allowed_transitions.get(old_status, {old_status}):
            raise ValidationError(
                f'Cannot change request status from "{old_status}" to "{new_status}".'
            )

        raw_doc_ids = self.request.data.get("attached_land_doc_ids", None)
        doc_ids_provided = raw_doc_ids is not None
        parsed_doc_ids = []
        if doc_ids_provided:
            if isinstance(raw_doc_ids, str):
                try:
                    raw_doc_ids = _json.loads(raw_doc_ids)
                except ValueError:
                    raw_doc_ids = [x.strip() for x in raw_doc_ids.split(",") if x.strip()]
            if isinstance(raw_doc_ids, list):
                parsed_doc_ids = [int(x) for x in raw_doc_ids if str(x).isdigit()]

        new_reply = serializer.validated_data.get("admin_reply", old_reply)
        new_slot = serializer.validated_data.get("proposed_slot", old_slot)
        has_new_upload = "admin_attachment" in serializer.validated_data
        content_changed = (
            new_reply != old_reply
            or new_slot != old_slot
            or has_new_upload
            or doc_ids_provided
        )

        if content_changed:
            req_obj = serializer.save(
                buyer_acknowledged=False, buyer_acknowledged_at=None
            )
        else:
            req_obj = serializer.save()

        if doc_ids_provided:
            req_obj.attached_land_docs.set(
                LandDocument.objects.filter(id__in=parsed_doc_ids)
            )

        if content_changed or req_obj.status != old_status:
            parts = []
            if req_obj.admin_reply:
                parts.append(req_obj.admin_reply)
            if req_obj.proposed_slot:
                parts.append(f"Proposed time: {req_obj.proposed_slot}")
            if doc_ids_provided or has_new_upload:
                parts.append("Documents attached for your review.")
            notify_user(
                req_obj.user,
                category="request",
                target_page="requests",
                target_type="request",
                target_id=req_obj.id,
                title=f"Request Update: {req_obj.request_label}",
                message=" • ".join(parts) if parts else f"Status updated to {req_obj.status}.",
            )
