from django.db import transaction
from django.db.models import Count, Exists, OuterRef, Sum
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response

from users.models import User
from properties.models import Project, LandDocument, LandDocumentAccessLog, Layout, Plot, PlotTourPhoto, PlotTourSpot
from properties.serializers import LandDocumentSerializer, PlotTourPhotoSerializer, PlotTourSpotSerializer
from properties.views import RequireCompleteDealerProfileForPublishMixin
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
    AdminDocAccessLogSerializer,
)

class AdminUserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.filter(role='customer', is_superuser=False).order_by('-date_joined')
    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminOrManager]
    search_fields = ['username','email','phone','first_name','last_name']

class AdminProjectViewSet(RequireCompleteDealerProfileForPublishMixin, viewsets.ModelViewSet):
    queryset = Project.objects.prefetch_related('land_documents').all().order_by('-id')
    serializer_class = AdminProjectSerializer
    permission_classes = [IsAdminOrManager]

    @action(detail=True, methods=['get', 'post'], url_path='documents', parser_classes=[MultiPartParser, FormParser, JSONParser])
    def documents(self, request, pk=None):
        project = self.get_object()
        if request.method == 'GET':
            qs = project.land_documents.all()
            return Response(LandDocumentSerializer(qs, many=True, context={'request': request}).data)

        doc_key = str(request.data.get('doc_key') or '').strip()
        label = str(request.data.get('label') or '').strip()
        reference_number = str(request.data.get('reference_number') or '').strip()
        doc_file = request.FILES.get('file')

        if not doc_key or not doc_file:
            return Response(
                {'detail': 'doc_key and file are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        doc_obj, _ = LandDocument.objects.update_or_create(
            project=project,
            doc_key=doc_key,
            defaults={
                'label': label or doc_key,
                'reference_number': reference_number,
                'file': doc_file,
            },
        )
        return Response(
            LandDocumentSerializer(doc_obj, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )

class AdminLayoutViewSet(viewsets.ModelViewSet):
    queryset = Layout.objects.select_related('project').all().order_by('-id')
    serializer_class = AdminLayoutSerializer
    permission_classes = [IsAdminOrManager]

class AdminPlotViewSet(viewsets.ModelViewSet):
    queryset = Plot.objects.select_related('layout','layout__project').prefetch_related('tour_photos','tour_spots').all().order_by('layout_id','plot_number')
    serializer_class = AdminPlotSerializer
    permission_classes = [IsAdminOrManager]

    @action(detail=True, methods=['get', 'post'], url_path='tour-photos', parser_classes=[MultiPartParser, FormParser, JSONParser])
    def tour_photos(self, request, pk=None):
        plot = self.get_object()
        if request.method == 'GET':
            qs = plot.tour_photos.all()
            return Response(PlotTourPhotoSerializer(qs, many=True, context={'request': request}).data)

        files = request.FILES.getlist('images') or request.FILES.getlist('image')
        if not files:
            return Response({'detail': 'No image file(s) provided.'}, status=status.HTTP_400_BAD_REQUEST)

        is_360 = str(request.data.get('is_360', 'true')).lower() in ('true', '1', 'yes')
        base_order = plot.tour_photos.count()
        created = []
        for offset, f in enumerate(files):
            label = request.data.get('label') or f.name.rsplit('.', 1)[0]
            photo = PlotTourPhoto.objects.create(
                plot=plot,
                label=label[:120],
                image=f,
                is_360=is_360,
                sort_order=int(request.data.get('sort_order', base_order + offset)),
            )
            created.append(photo)
        data = PlotTourPhotoSerializer(created, many=True, context={'request': request}).data
        return Response(data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['patch', 'delete'], url_path='tour-photos/(?P<photo_id>[^/.]+)')
    def tour_photo_detail(self, request, pk=None, photo_id=None):
        plot = self.get_object()
        photo = plot.tour_photos.filter(id=photo_id).first()
        if not photo:
            return Response({'detail': 'Tour photo not found.'}, status=status.HTTP_404_NOT_FOUND)
        if request.method == 'DELETE':
            photo.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        serializer = PlotTourPhotoSerializer(photo, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    @action(detail=True, methods=['get', 'put'], url_path='tour-spots')
    def tour_spots(self, request, pk=None):
        plot = self.get_object()
        if request.method == 'GET':
            return Response(PlotTourSpotSerializer(plot.tour_spots.all(), many=True).data)

        spots_payload = request.data.get('spots', [])
        if not isinstance(spots_payload, list):
            return Response({'detail': 'spots must be a list.'}, status=status.HTTP_400_BAD_REQUEST)

        valid_photo_ids = set(plot.tour_photos.values_list('id', flat=True))
        with transaction.atomic():
            plot.tour_spots.all().delete()
            id_map = {}
            created_spots = []
            for idx, item in enumerate(spots_payload):
                photo_id = item.get('photo_id')
                if photo_id not in valid_photo_ids:
                    photo_id = None
                spot = PlotTourSpot.objects.create(
                    plot=plot,
                    photo_id=photo_id,
                    label=str(item.get('label') or f'Spot {idx + 1}')[:120],
                    is_entry=bool(item.get('is_entry', idx == 0)),
                    links={},
                    sort_order=int(item.get('sort_order', idx)),
                )
                client_key = item.get('client_id')
                if client_key is not None:
                    id_map[str(client_key)] = spot.id
                created_spots.append((spot, item.get('links') or {}))

            allowed_dirs = {'nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'}
            for spot, raw_links in created_spots:
                resolved = {}
                if isinstance(raw_links, dict):
                    for d, target_key in raw_links.items():
                        if d in allowed_dirs and target_key is not None:
                            resolved_id = id_map.get(str(target_key))
                            if resolved_id:
                                resolved[d] = resolved_id
                spot.links = resolved
                spot.save(update_fields=['links'])

        return Response(PlotTourSpotSerializer(plot.tour_spots.all(), many=True).data)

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


class AdminDocAccessLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AdminDocAccessLogSerializer
    permission_classes = [IsAdminOrManager]

    def get_queryset(self):
        has_booking = Exists(Booking.objects.filter(user_id=OuterRef('user_id')))
        has_ownership = Exists(Ownership.objects.filter(user_id=OuterRef('user_id')))
        return (
            LandDocumentAccessLog.objects.select_related('project', 'user')
            .annotate(is_existing_buyer=has_booking | has_ownership)
            .order_by('-created_at')
        )
