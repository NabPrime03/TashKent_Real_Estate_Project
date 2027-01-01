from django.urls import path, re_path
from rest_framework.routers import DefaultRouter
from .views import (
    PaymentViewSet,
    SavedPaymentMethodViewSet,
    cron_process_emi,
    cron_reconcile_pending,
    webhook,
)

router = DefaultRouter()
router.register("saved-methods", SavedPaymentMethodViewSet, basename="saved-method")
router.register("", PaymentViewSet, basename="payment")
urlpatterns = [
    path("webhook/", webhook),
    re_path(
        r"^cron/reconcile-pending/?$",
        cron_reconcile_pending,
        name="cron_reconcile_pending",
    ),
    re_path(r"^cron/process-emi/?$", cron_process_emi, name="cron_process_emi"),
] + router.urls
