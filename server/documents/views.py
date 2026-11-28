from rest_framework import viewsets
from .models import Document
from .serializers import DocumentSerializer
class DocumentViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class=DocumentSerializer
    def get_queryset(self): return Document.objects.filter(user=self.request.user).order_by('-created_at')
