from rest_framework import filters, permissions, viewsets
from rest_framework.exceptions import PermissionDenied
from verification.utils import get_missing_dealer_fields
from .models import Layout, Plot, Project
from .serializers import LayoutSerializer, PlotSerializer, ProjectSerializer


class AdminOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.method in permissions.SAFE_METHODS or (
            request.user.is_authenticated and request.user.role in ('admin', 'manager')
        )


class RequireCompleteDealerProfileMixin:
    def _ensure_dealer_complete(self):
        missing = get_missing_dealer_fields(self.request.user)
        if missing:
            raise PermissionDenied(
                f"Complete your Admin Account details first. Missing: {', '.join(missing)}."
            )

    def perform_create(self, serializer):
        self._ensure_dealer_complete()
        super().perform_create(serializer)

    def perform_update(self, serializer):
        self._ensure_dealer_complete()
        super().perform_update(serializer)


class ProjectViewSet(RequireCompleteDealerProfileMixin, viewsets.ModelViewSet):
    queryset = Project.objects.all().order_by('-id')
    serializer_class = ProjectSerializer
    permission_classes = [AdminOrReadOnly]


class LayoutViewSet(RequireCompleteDealerProfileMixin, viewsets.ModelViewSet):
    queryset = Layout.objects.select_related('project').all().order_by('-id')
    serializer_class = LayoutSerializer
    permission_classes = [AdminOrReadOnly]


class PlotViewSet(RequireCompleteDealerProfileMixin, viewsets.ModelViewSet):
    queryset = (
        Plot.objects.select_related('layout', 'layout__project')
        .prefetch_related('tour_photos', 'tour_spots')
        .all()
        .order_by('plot_number')
    )
    serializer_class = PlotSerializer
    permission_classes = [AdminOrReadOnly]
    filter_backends = [filters.SearchFilter]
    search_fields = ['plot_number', 'layout__name', 'layout__project__name']
