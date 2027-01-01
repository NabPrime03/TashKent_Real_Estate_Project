from django.urls import re_path
from rest_framework.routers import DefaultRouter
from .views import BookingViewSet, cron_check_locks

router = DefaultRouter()
router.register("", BookingViewSet, basename="booking")
urlpatterns = [
    re_path(r"^cron/check-locks/?$", cron_check_locks, name="cron_check_locks"),
] + router.urls
