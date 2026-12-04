from rest_framework.routers import DefaultRouter
from .views import ProjectViewSet,LayoutViewSet,PlotViewSet,BuyerRequestViewSet
router=DefaultRouter(); router.register('projects',ProjectViewSet); router.register('layouts',LayoutViewSet); router.register('plots',PlotViewSet); router.register('buyer-requests',BuyerRequestViewSet,basename='buyer-requests')
urlpatterns=router.urls
