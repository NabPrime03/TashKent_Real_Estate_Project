from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import PaymentViewSet, SavedPaymentMethodViewSet, webhook

router = DefaultRouter()
router.register('saved-methods', SavedPaymentMethodViewSet, basename='saved-method')
router.register('', PaymentViewSet, basename='payment')
urlpatterns = router.urls + [path('webhook/', webhook)]
