from django.db.models import Count, Sum
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from users.models import User
from properties.models import Project, Layout, Plot
from bookings.models import Booking
from payments.models import Payment
from ownership.models import Ownership
from documents.models import Document
from notifications.models import Notification

from .permissions import IsAdminOrManager
from .serializers import (
    AdminUserSerializer, AdminProjectSerializer, AdminLayoutSerializer,
    AdminPlotSerializer, AdminBookingSerializer, AdminPaymentSerializer,
    AdminOwnershipSerializer, AdminDocumentSerializer, AdminNotificationSerializer,
)

class AdminUserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.filter(role='customer', is_superuser=False).order_by('-date_joined')
    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminOrManager]
    search_fields = ['username','email','phone','first_name','last_name']

class AdminProjectViewSet(viewsets.ModelViewSet):
    queryset = Project.objects.all().order_by('-id')
    serializer_class = AdminProjectSerializer
    permission_classes = [IsAdminOrManager]

class AdminLayoutViewSet(viewsets.ModelViewSet):
    queryset = Layout.objects.select_related('project').all().order_by('-id')
    serializer_class = AdminLayoutSerializer
    permission_classes = [IsAdminOrManager]

class AdminPlotViewSet(viewsets.ModelViewSet):
    queryset = Plot.objects.select_related('layout','layout__project').all().order_by('layout_id','plot_number')
    serializer_class = AdminPlotSerializer
    permission_classes = [IsAdminOrManager]

class AdminBookingViewSet(viewsets.ModelViewSet):
    queryset = Booking.objects.select_related('user','plot','plot__layout','plot__layout__project').all().order_by('-created_at')
    serializer_class = AdminBookingSerializer
    permission_classes = [IsAdminOrManager]

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        booking = self.get_object()
        booking.status = 'confirmed'
        booking.save(update_fields=['status','updated_at'])
        return Response(self.get_serializer(booking).data)

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        booking = self.get_object()
        booking.status = 'cancelled'
        booking.save(update_fields=['status','updated_at'])
        return Response(self.get_serializer(booking).data)

class AdminPaymentViewSet(viewsets.ModelViewSet):
    queryset = Payment.objects.select_related('user','booking','booking__plot').all().order_by('-created_at')
    serializer_class = AdminPaymentSerializer
    permission_classes = [IsAdminOrManager]
    http_method_names = ['get','patch','put','head','options']

class AdminOwnershipViewSet(viewsets.ModelViewSet):
    queryset = Ownership.objects.select_related('user','plot','plot__layout','plot__layout__project').all().order_by('-purchased_at')
    serializer_class = AdminOwnershipSerializer
    permission_classes = [IsAdminOrManager]

class AdminDocumentViewSet(viewsets.ModelViewSet):
    queryset = Document.objects.select_related('user','booking').all().order_by('-created_at')
    serializer_class = AdminDocumentSerializer
    permission_classes = [IsAdminOrManager]

class AdminNotificationViewSet(viewsets.ModelViewSet):
    queryset = Notification.objects.select_related('user').all().order_by('-created_at')
    serializer_class = AdminNotificationSerializer
    permission_classes = [IsAdminOrManager]

class AdminDashboardViewSet(viewsets.ViewSet):
    permission_classes = [IsAdminOrManager]

    def list(self, request):
        app_users = User.objects.filter(is_superuser=False)
        data = {
            'users': {
                'total': app_users.count(),
                'customers': app_users.filter(role='customer').count(),
                'admins': app_users.filter(role='admin').count(),
                'managers': app_users.filter(role='manager').count(),
                'active': app_users.filter(is_active=True).count(),
            },
            'properties': {
                'projects': Project.objects.count(),
                'active_projects': Project.objects.filter(status='active').count(),
                'layouts': Layout.objects.count(),
                'plots': Plot.objects.count(),
                'available_plots': Plot.objects.filter(status='available').count(),
                'reserved_plots': Plot.objects.filter(status='reserved').count(),
                'sold_plots': Plot.objects.filter(status='sold').count(),
            },
            'bookings': {
                'total': Booking.objects.count(),
                'pending': Booking.objects.filter(status='pending').count(),
                'payment_pending': Booking.objects.filter(status='payment_pending').count(),
                'paid': Booking.objects.filter(status='paid').count(),
                'confirmed': Booking.objects.filter(status='confirmed').count(),
                'cancelled': Booking.objects.filter(status='cancelled').count(),
            },
            'payments': {
                'total': Payment.objects.count(),
                'paid_count': Payment.objects.filter(status='paid').count(),
                'pending_count': Payment.objects.filter(status='pending').count(),
                'failed_count': Payment.objects.filter(status='failed').count(),
                'paid_amount': Payment.objects.filter(status='paid').aggregate(total=Sum('amount'))['total'] or 0,
            },
            'ownership': {
                'active': Ownership.objects.filter(status='active').count(),
                'transferred': Ownership.objects.filter(status='transferred').count(),
                'cancelled': Ownership.objects.filter(status='cancelled').count(),
            },
        }
        return Response(data)
