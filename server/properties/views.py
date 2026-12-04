from django.utils import timezone
from rest_framework import filters, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from verification.utils import get_missing_dealer_fields
from .models import BuyerRequest, LandDocumentAccessLog, Layout, Plot, Project
from .serializers import BuyerRequestSerializer, LandDocumentSerializer, LayoutSerializer, PlotSerializer, ProjectSerializer
from notifications.utils import notify_admins


class AdminOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.method in permissions.SAFE_METHODS or (
            request.user.is_authenticated and request.user.role in ("admin", "manager")
        )


class RequireCompleteDealerProfileForPublishMixin:
    def _ensure_dealer_complete(self):
        missing = get_missing_dealer_fields(self.request.user)
        if missing:
            raise PermissionDenied(
                f"Complete your Admin Account details first. Missing: {', '.join(missing)}."
            )

    def perform_create(self, serializer):
        if serializer.validated_data.get("status") == "active":
            self._ensure_dealer_complete()
        super().perform_create(serializer)

    def perform_update(self, serializer):
        if serializer.validated_data.get("status") == "active":
            self._ensure_dealer_complete()
        super().perform_update(serializer)


def _is_staff_user(user):
    return bool(
        user
        and user.is_authenticated
        and getattr(user, "role", None) in ("admin", "manager")
    )


class ProjectViewSet(
    RequireCompleteDealerProfileForPublishMixin, viewsets.ModelViewSet
):
    queryset = Project.objects.prefetch_related('land_documents').all().order_by("-id")
    serializer_class = ProjectSerializer
    permission_classes = [AdminOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_staff_user(self.request.user):
            return qs
        return qs.filter(status="active")

    @action(
        detail=False,
        methods=['get'],
        url_path='public-explore',
        permission_classes=[permissions.AllowAny],
    )
    def public_explore(self, request):
        projects = (
            Project.objects.filter(status='active')
            .prefetch_related('land_documents', 'layouts__plots__tour_photos')
            .order_by('-id')
        )
        payload = []
        for proj in projects:
            all_plots = []
            for lay in proj.layouts.all():
                for pl in lay.plots.all():
                    all_plots.append(pl)

            total_plots = len(all_plots)
            avail_plots = [
                p for p in all_plots
                if p.status == 'available' and p.available_fraction_units > 0
            ]
            min_10pct_prices = [
                float(p.total_price) * 0.10
                for p in (avail_plots or all_plots)
                if p.total_price
            ]
            min_share_price = min(min_10pct_prices) if min_10pct_prices else 0.0

            plot_summaries = []
            for p in all_plots:
                total_units = max(p.total_fraction_units or 100, 1)
                avail_units = max(p.available_fraction_units or 0, 0)
                avail_pct = round((avail_units / total_units) * 100)
                total_price = float(p.total_price or 0)
                plot_summaries.append({
                    'id': p.id,
                    'plot_number': p.plot_number,
                    'facing': p.facing or '',
                    'area_sqft': str(p.area_sqft),
                    'total_price': str(p.total_price),
                    'total_fraction_units': total_units,
                    'available_fraction_units': avail_units,
                    'available_pct': avail_pct,
                    'share_price_1pct': round(total_price / total_units, 2),
                    'tour_photo_count': p.tour_photos.count(),
                    'status': p.status,
                })

            payload.append({
                'id': proj.id,
                'name': proj.name,
                'description': proj.description,
                'location': proj.location,
                'zone': proj.zone,
                'road_width': proj.road_width,
                'latitude': str(proj.latitude) if proj.latitude is not None else None,
                'longitude': str(proj.longitude) if proj.longitude is not None else None,
                'total_area_sqft': str(proj.total_area_sqft) if proj.total_area_sqft is not None else None,
                'price_per_sqft': str(proj.price_per_sqft) if proj.price_per_sqft is not None else None,
                'verified_doc_keys': [d.doc_key for d in proj.land_documents.all()],
                'total_plots': total_plots,
                'available_plots': len(avail_plots),
                'min_share_price': round(min_share_price, 2),
                'plots': plot_summaries,
            })
        return Response(payload)

    @action(
        detail=True,
        methods=['get', 'post'],
        url_path='doc-access',
        permission_classes=[permissions.IsAuthenticated],
    )
    def doc_access(self, request, pk=None):
        project = self.get_object()
        user = request.user

        if request.method == 'GET':
            has_access = (
                _is_staff_user(user)
                or LandDocumentAccessLog.objects.filter(project=project, user=user).exists()
            )
            docs = (
                LandDocumentSerializer(
                    project.land_documents.all(), many=True, context={'request': request}
                ).data
                if has_access
                else []
            )
            return Response({'has_access': has_access, 'documents': docs})

        full_name = (
            f"{user.first_name or ''} {user.last_name or ''}".strip()
            or (request.data.get('full_name') or '').strip()
        )
        phone = (user.phone or request.data.get('phone') or '').strip()
        email = (user.email or request.data.get('email') or '').strip()

        missing = []
        if not full_name:
            missing.append('Full Name')
        if not phone:
            missing.append('Phone Number')
        if not email:
            missing.append('Email')
        if missing:
            return Response(
                {
                    'detail': f"Please update your Account details first ({', '.join(missing)}).",
                    'missing_fields': missing,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        city = (user.city or request.data.get('city') or '').strip()
        purpose = (request.data.get('purpose') or '').strip()

        log_obj, created_log = LandDocumentAccessLog.objects.get_or_create(
            project=project,
            user=user,
            defaults={
                'full_name': full_name,
                'phone': phone,
                'email': email,
                'city': city,
                'purpose': purpose,
            },
        )
        if created_log:
            notify_admins(
                category='document',
                target_page='doc-requests',
                target_type='doc_access',
                target_id=log_obj.id,
                title=f'Legal Docs Requested: {project.name}',
                message=f'{full_name} (@{user.username}) unlocked legal documents for {project.name}.',
            )
        docs = LandDocumentSerializer(
            project.land_documents.all(), many=True, context={'request': request}
        ).data
        return Response({'has_access': True, 'documents': docs}, status=status.HTTP_200_OK)

    @action(
        detail=False,
        methods=['get'],
        url_path='my-doc-access',
        permission_classes=[permissions.IsAuthenticated],
    )
    def my_doc_access(self, request):
        logs = (
            LandDocumentAccessLog.objects.filter(user=request.user)
            .select_related('project')
            .order_by('-created_at')
        )
        return Response(
            [
                {
                    'id': log.id,
                    'project': log.project_id,
                    'project_name': log.project.name,
                    'purpose': log.purpose,
                    'created_at': log.created_at,
                }
                for log in logs
            ]
        )


class LayoutViewSet(viewsets.ModelViewSet):
    queryset = Layout.objects.select_related("project").all().order_by("-id")
    serializer_class = LayoutSerializer
    permission_classes = [AdminOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_staff_user(self.request.user):
            return qs
        return qs.filter(project__status="active")


class PlotViewSet(viewsets.ModelViewSet):
    queryset = (
        Plot.objects.select_related("layout", "layout__project")
        .prefetch_related("tour_photos", "tour_spots")
        .all()
        .order_by("plot_number")
    )
    serializer_class = PlotSerializer
    permission_classes = [AdminOrReadOnly]
    filter_backends = [filters.SearchFilter]
    search_fields = ["plot_number", "layout__name", "layout__project__name"]

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_staff_user(self.request.user):
            return qs
        return qs.filter(layout__project__status="active")


class BuyerRequestViewSet(viewsets.ModelViewSet):
    serializer_class = BuyerRequestSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'delete', 'head', 'options']

    def get_queryset(self):
        return (
            BuyerRequest.objects.filter(user=self.request.user)
            .select_related('project', 'plot', 'user')
            .prefetch_related('attached_land_docs')
            .order_by('-created_at')
        )

    def create(self, request, *args, **kwargs):
        user = request.user
        full_name = f"{user.first_name or ''} {user.last_name or ''}".strip()
        phone = (user.phone or '').strip()
        email = (user.email or '').strip()
        city = (user.city or '').strip()

        missing = []
        if not full_name:
            missing.append('Full Name')
        if not phone:
            missing.append('Phone Number')
        if not email:
            missing.append('Email')
        if missing:
            return Response(
                {
                    'detail': f"Please update your Account details first ({', '.join(missing)}).",
                    'missing_fields': missing,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        instance = ser.save(
            user=user,
            full_name=full_name,
            phone=phone,
            email=email,
            city=city,
            status='pending',
        )
        target_name = instance.project.name if instance.project else 'General Request'
        notify_admins(
            category='request',
            target_page='requests',
            target_type='request',
            target_id=instance.id,
            title=f'New Buyer Request: {instance.request_label}',
            message=f'{full_name} (@{user.username}) asked about {target_name}.',
        )
        return Response(self.get_serializer(instance).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], url_path='cancel')
    def cancel(self, request, pk=None):
        req_obj = self.get_object()
        if req_obj.status in ('pending', 'in_progress'):
            req_obj.status = 'cancelled'
            req_obj.save(update_fields=['status', 'updated_at'])
        return Response(self.get_serializer(req_obj).data)

    @action(detail=True, methods=['post'], url_path='resend')
    def resend(self, request, pk=None):
        req_obj = self.get_object()
        if req_obj.status == 'cancelled':
            req_obj.status = 'pending'
            req_obj.save(update_fields=['status', 'updated_at'])
        return Response(self.get_serializer(req_obj).data)

    @action(detail=True, methods=['post'], url_path='acknowledge')
    def acknowledge(self, request, pk=None):
        req_obj = self.get_object()
        req_obj.buyer_acknowledged = True
        req_obj.buyer_acknowledged_at = timezone.now()
        req_obj.save(update_fields=['buyer_acknowledged', 'buyer_acknowledged_at', 'updated_at'])
        return Response(self.get_serializer(req_obj).data)
