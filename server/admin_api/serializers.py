from decimal import Decimal

from django.db import transaction
from rest_framework import serializers
from users.models import User
from properties.models import Project, LandDocumentAccessLog, BuyerRequest, Layout, Plot
from properties.serializers import (
    LandDocumentSerializer,
    PlotTourPhotoSerializer,
    PlotTourSpotSerializer,
    serialize_buyer_request_docs,
)
from bookings.models import Booking
from payments.models import Payment
from ownership.models import Ownership
from documents.models import Document
from notifications.models import Notification


class AdminUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, min_length=8)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "password",
            "phone",
            "first_name",
            "last_name",
            "role",
            "is_active",
            "date_joined",
            "last_login",
        ]
        read_only_fields = ["id", "date_joined", "last_login"]

    def create(self, validated_data):
        password = validated_data.pop("password", None)
        user = User(**validated_data)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        instance = super().update(instance, validated_data)
        if password:
            instance.set_password(password)
            instance.save(update_fields=["password"])
        return instance


class AdminProjectSerializer(serializers.ModelSerializer):
    land_documents = LandDocumentSerializer(many=True, read_only=True)

    class Meta:
        model = Project
        fields = "__all__"
        read_only_fields = ["created_at"]

    @transaction.atomic
    def update(self, instance, validated_data):
        project = super().update(instance, validated_data)
        rate = project.price_per_sqft

        if rate is None:
            return project

        for plot in Plot.objects.filter(layout__project=project):
            plot.total_price = (plot.area_sqft * rate).quantize(Decimal("0.01"))
            plot.save(update_fields=["total_price"])

        return project


class AdminLayoutSerializer(serializers.ModelSerializer):
    class Meta:
        model = Layout
        fields = "__all__"


class AdminPlotSerializer(serializers.ModelSerializer):
    tour_photos = PlotTourPhotoSerializer(many=True, read_only=True)
    tour_spots = PlotTourSpotSerializer(many=True, read_only=True)

    class Meta:
        model = Plot
        fields = "__all__"
        read_only_fields = [
            "available_fraction_units",
            "available_area_sqft",
            "available_price",
        ]


class AdminBookingSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    user_email = serializers.CharField(source="user.email", read_only=True)
    user_phone = serializers.SerializerMethodField()
    plot_number = serializers.CharField(source="plot.plot_number", read_only=True)
    layout_name = serializers.CharField(source="plot.layout.name", read_only=True)
    project_name = serializers.CharField(
        source="plot.layout.project.name", read_only=True
    )
    plot_area_sqft = serializers.DecimalField(
        source="plot.area_sqft", max_digits=12, decimal_places=2, read_only=True
    )
    total_fraction_units = serializers.IntegerField(
        source="plot.total_fraction_units", read_only=True
    )
    invoice_id = serializers.SerializerMethodField()
    payment_status = serializers.SerializerMethodField()
    payment_mode = serializers.SerializerMethodField()
    emi_months = serializers.SerializerMethodField()
    payment_method = serializers.SerializerMethodField()
    reference_number = serializers.SerializerMethodField()
    emi_plan = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = "__all__"
        read_only_fields = [
            "created_at",
            "updated_at",
            "quoted_amount",
            "booking_ref",
            "user",
        ]

    def _latest_payment(self, obj):
        payments = list(obj.payments.all())
        if not payments:
            return None
        payments.sort(key=lambda p: p.created_at, reverse=True)
        return payments[0]

    def get_user_phone(self, obj):
        return (
            getattr(obj.user, "phone", None)
            or getattr(obj.user, "phone_number", None)
            or ""
        )

    def get_invoice_id(self, obj):
        p = self._latest_payment(obj)
        return p.invoice_id if p else None

    def get_payment_status(self, obj):
        p = self._latest_payment(obj)
        return p.status if p else None

    def get_payment_mode(self, obj):
        p = self._latest_payment(obj)
        return getattr(p, "payment_mode", None) if p else None

    def get_emi_months(self, obj):
        p = self._latest_payment(obj)
        return getattr(p, "emi_months", None) if p else None

    def get_payment_method(self, obj):
        p = self._latest_payment(obj)
        return getattr(p, "payment_method", None) if p else None

    def get_reference_number(self, obj):
        p = self._latest_payment(obj)
        return getattr(p, "reference_number", None) if p else None

    def get_emi_plan(self, obj):
        plan = getattr(obj, "emi_plan", None)
        if not plan:
            return None
        installments = list(plan.installments.all())
        installments.sort(key=lambda i: i.installment_number)
        next_inst = next(
            (i for i in installments if i.status in ("upcoming", "pending", "overdue")),
            None,
        )
        overdue_count = sum(1 for i in installments if i.status == "overdue")
        return {
            "id": plan.id,
            "principal_amount": str(plan.principal_amount),
            "total_months": plan.total_months,
            "monthly_amount": str(plan.monthly_amount),
            "total_paid_amount": str(plan.total_paid_amount),
            "paid_installments_count": plan.paid_installments_count,
            "autopay_enabled": plan.autopay_enabled,
            "status": plan.status,
            "start_date": plan.start_date.isoformat() if plan.start_date else None,
            "end_date": plan.end_date.isoformat() if plan.end_date else None,
            "next_due_date": next_inst.due_date.isoformat() if next_inst else None,
            "overdue_count": overdue_count,
            "installments": [
                {
                    "id": inst.id,
                    "installment_number": inst.installment_number,
                    "amount": str(inst.amount),
                    "due_date": inst.due_date.isoformat() if inst.due_date else None,
                    "paid_at": inst.paid_at.isoformat() if inst.paid_at else None,
                    "status": inst.status,
                }
                for inst in installments
            ],
        }


class AdminPaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = "__all__"
        read_only_fields = [
            "created_at",
            "updated_at",
            "amount",
            "user",
            "provider_order_id",
            "provider_payment_id",
        ]


class AdminOwnershipSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    user_email = serializers.CharField(source="user.email", read_only=True)
    plot_number = serializers.CharField(source="plot.plot_number", read_only=True)
    plot_area_sqft = serializers.DecimalField(
        source="plot.area_sqft", max_digits=10, decimal_places=2, read_only=True
    )
    total_fraction_units = serializers.IntegerField(
        source="plot.total_fraction_units", read_only=True
    )
    project_id = serializers.SerializerMethodField()

    class Meta:
        model = Ownership
        fields = "__all__"
        read_only_fields = ["purchased_at"]

    def get_project_id(self, obj):
        return obj.plot.layout.project_id if obj.plot and obj.plot.layout else None


class AdminDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Document
        fields = "__all__"
        read_only_fields = ["created_at"]


class AdminNotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = "__all__"
        read_only_fields = ["created_at"]


class AdminDocAccessLogSerializer(serializers.ModelSerializer):
    project_name = serializers.CharField(source="project.name", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    user_joined_at = serializers.DateTimeField(
        source="user.date_joined", read_only=True
    )
    is_existing_buyer = serializers.BooleanField(read_only=True)

    class Meta:
        model = LandDocumentAccessLog
        fields = [
            "id",
            "project",
            "project_name",
            "user",
            "username",
            "full_name",
            "phone",
            "email",
            "city",
            "purpose",
            "is_existing_buyer",
            "user_joined_at",
            "created_at",
        ]


class AdminBuyerRequestSerializer(serializers.ModelSerializer):
    project_name = serializers.CharField(
        source="project.name", read_only=True, default=""
    )
    plot_number = serializers.CharField(
        source="plot.plot_number", read_only=True, default=""
    )
    username = serializers.CharField(source="user.username", read_only=True)
    is_existing_buyer = serializers.BooleanField(read_only=True)
    buyer_portfolio = serializers.SerializerMethodField()
    attached_docs = serializers.SerializerMethodField()

    class Meta:
        model = BuyerRequest
        fields = [
            "id",
            "user",
            "username",
            "project",
            "project_name",
            "plot",
            "plot_number",
            "request_type",
            "request_label",
            "selected_option",
            "message",
            "metadata",
            "full_name",
            "phone",
            "email",
            "city",
            "status",
            "admin_reply",
            "proposed_slot",
            "admin_attachment",
            "attached_docs",
            "buyer_acknowledged",
            "buyer_acknowledged_at",
            "is_existing_buyer",
            "buyer_portfolio",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "user",
            "project",
            "plot",
            "request_type",
            "request_label",
            "selected_option",
            "message",
            "metadata",
            "full_name",
            "phone",
            "email",
            "city",
            "buyer_acknowledged",
            "buyer_acknowledged_at",
            "is_existing_buyer",
            "buyer_portfolio",
            "attached_docs",
            "created_at",
            "updated_at",
        ]

    def get_attached_docs(self, obj):
        return serialize_buyer_request_docs(obj, self.context.get("request"))

    def get_buyer_portfolio(self, obj):
        bookings = list(obj.user.bookings.exclude(status="cancelled"))
        if not bookings:
            return "New Lead • 0 Bookings"
        projects = []
        for b in bookings:
            p_name = getattr(getattr(getattr(b.plot, "layout", None), "project", None), "name", None)
            if p_name and p_name not in projects:
                projects.append(p_name)
        suffix = f" • {', '.join(projects[:2])}" if projects else ""
        return f"{len(bookings)} {'Booking' if len(bookings) == 1 else 'Bookings'}{suffix}"
