from rest_framework import viewsets, permissions, filters
from .models import RegistrationKey
from .serializers import RegistrationKeySerializer

class RegistrationKeyViewSet(viewsets.ModelViewSet):
    queryset = RegistrationKey.objects.all().order_by('-created_at')
    serializer_class = RegistrationKeySerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['key', 'organization__name']
    ordering_fields = ['created_at', 'updated_at', 'redeemed_at']
