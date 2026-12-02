from rest_framework import filters, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from verification.utils import get_missing_dealer_fields
from .models import LandDocumentAccessLog, Layout, Plot, Project
from .serializers import LandDocumentSerializer, LayoutSerializer, PlotSerializer, ProjectSerializer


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
    queryset = Project.objects.all().order_by("-id")
    serializer_class = ProjectSerializer
    permission_classes = [AdminOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        if _is_staff_user(self.request.user):
            return qs
        return qs.filter(status="active")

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

        LandDocumentAccessLog.objects.get_or_create(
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
