from rest_framework import viewsets,permissions,filters
from .models import Project,Layout,Plot
from .serializers import ProjectSerializer,LayoutSerializer,PlotSerializer
class AdminOrReadOnly(permissions.BasePermission):
    def has_permission(self,request,view): return request.method in permissions.SAFE_METHODS or (request.user.is_authenticated and request.user.role in ('admin','manager'))
class ProjectViewSet(viewsets.ModelViewSet): queryset=Project.objects.all().order_by('-id'); serializer_class=ProjectSerializer; permission_classes=[AdminOrReadOnly]
class LayoutViewSet(viewsets.ModelViewSet): queryset=Layout.objects.select_related('project').all().order_by('-id'); serializer_class=LayoutSerializer; permission_classes=[AdminOrReadOnly]
class PlotViewSet(viewsets.ModelViewSet): queryset=Plot.objects.select_related('layout','layout__project').prefetch_related('tour_photos','tour_spots').all().order_by('plot_number'); serializer_class=PlotSerializer; permission_classes=[AdminOrReadOnly]; filter_backends=[filters.SearchFilter]; search_fields=['plot_number','layout__name','layout__project__name']
