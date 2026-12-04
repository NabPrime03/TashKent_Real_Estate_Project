from rest_framework import viewsets,permissions
from .models import Ownership
from .serializers import OwnershipSerializer
class OwnershipViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class=OwnershipSerializer
    def get_queryset(self): return Ownership.objects.filter(user=self.request.user).select_related('plot','plot__layout','plot__layout__project','booking','payment')
