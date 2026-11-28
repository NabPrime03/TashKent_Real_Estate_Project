from rest_framework.routers import DefaultRouter
from .views import ProjectViewSet,LayoutViewSet,PlotViewSet
router=DefaultRouter(); router.register('projects',ProjectViewSet); router.register('layouts',LayoutViewSet); router.register('plots',PlotViewSet)
urlpatterns=router.urls
