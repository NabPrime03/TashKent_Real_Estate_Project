from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from bookings.models import Booking
from properties.models import BuyerRequest
from .models import Notification
from .serializers import NotificationSerializer


class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user).order_by('-created_at')

    @action(detail=False, methods=['get'], url_path='summary')
    def summary(self, request):
        user = request.user
        unread_qs = Notification.objects.filter(user=user, is_read=False).order_by('-created_at')

        if user.role in ('admin', 'manager'):
            pending_bookings = Booking.objects.filter(status__in=['pending', 'payment_pending']).count()
            pending_requests = BuyerRequest.objects.filter(status='pending').count()
            unread_doc_logs = unread_qs.filter(target_page='doc-requests').count()
            lands_unread = unread_qs.filter(target_page='lands').count()
            counts = {
                'lands': lands_unread,
                'bookings': pending_bookings,
                'requests': pending_requests + unread_doc_logs,
                'doc_requests': unread_doc_logs,
            }
        else:
            unacked_replies = (
                BuyerRequest.objects.filter(user=user, buyer_acknowledged=False)
                .exclude(admin_reply='')
                .count()
            )
            counts = {
                'layouts': unread_qs.filter(target_page='layouts').count(),
                'bookings': unread_qs.filter(target_page='bookings').count(),
                'requests': unacked_replies,
                'account': unread_qs.filter(target_page='account').count(),
            }

        page = request.query_params.get('page', '').strip()
        items_qs = unread_qs.filter(target_page=page) if page else unread_qs[:20]

        return Response({
            'counts': counts,
            'total_unread': sum(counts.values()),
            'items': NotificationSerializer(items_qs, many=True).data,
        })

    @action(detail=True, methods=['post'], url_path='mark-read')
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        if not notif.is_read:
            notif.is_read = True
            notif.save(update_fields=['is_read'])
        return Response(NotificationSerializer(notif).data)

    @action(detail=False, methods=['post'], url_path='mark-page-read')
    def mark_page_read(self, request):
        page = str(request.data.get('page') or '').strip()
        qs = Notification.objects.filter(user=request.user, is_read=False)
        if page:
            qs = qs.filter(target_page=page)
        updated = qs.update(is_read=True)
        return Response({'marked': updated})
