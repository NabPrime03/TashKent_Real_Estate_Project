from rest_framework.routers import DefaultRouter
from .views import OwnershipViewSet
router=DefaultRouter(); router.register('my',OwnershipViewSet,basename='my-ownership'); urlpatterns=router.urls
