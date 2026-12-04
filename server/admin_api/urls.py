from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import (
    AdminUserViewSet, AdminProjectViewSet, AdminLayoutViewSet, AdminPlotViewSet,
    AdminBookingViewSet, AdminPaymentViewSet, AdminOwnershipViewSet,
    AdminDocumentViewSet, AdminNotificationViewSet, AdminDashboardViewSet,
    AdminDocAccessLogViewSet,
    AdminBuyerRequestViewSet,
)

router = DefaultRouter()
router.register('users', AdminUserViewSet, basename='admin-users')
router.register('projects', AdminProjectViewSet, basename='admin-projects')
router.register('layouts', AdminLayoutViewSet, basename='admin-layouts')
router.register('plots', AdminPlotViewSet, basename='admin-plots')
router.register('bookings', AdminBookingViewSet, basename='admin-bookings')
router.register('payments', AdminPaymentViewSet, basename='admin-payments')
router.register('ownership', AdminOwnershipViewSet, basename='admin-ownership')
router.register('documents', AdminDocumentViewSet, basename='admin-documents')
router.register('notifications', AdminNotificationViewSet, basename='admin-notifications')
router.register('dashboard', AdminDashboardViewSet, basename='admin-dashboard')
router.register('doc-access-logs', AdminDocAccessLogViewSet, basename='admin-doc-access-logs')
router.register('buyer-requests', AdminBuyerRequestViewSet, basename='admin-buyer-requests')

urlpatterns = [path('', include(router.urls))]
