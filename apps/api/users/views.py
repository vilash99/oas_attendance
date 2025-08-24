from django.db.models import Prefetch
from rest_framework import viewsets, filters
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from users.permissions import HasOrganization, HasSameOrganization, IsAdminOrTeacherReadOnly

from .models import User, UserClass
from academics.models import ClassName
from .serializers import UserSerializer, ClassOptionSerializer


class UserViewSet(viewsets.ModelViewSet):
    serializer_class = UserSerializer
    permission_classes = [HasOrganization, HasSameOrganization, IsAdminOrTeacherReadOnly]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['email', 'name', 'phone', 'role']
    ordering = ['name']
    filterset_fields = ['name', 'role']


    def get_queryset(self):
        """
        Always scope to the current user's organization.
        Only Admin/Teacher can view.
        """

        org = getattr(self.request.user, 'organization', None)
        if not org:
            return User.objects.none()

        qs = (
            User.objects
            .filter(organization=org)
            .select_related('organization')
            .prefetch_related(
                Prefetch(
                    'classes',
                    queryset=UserClass.objects.select_related('class_ref').order_by('created_at'),
                )
            )
        )
        return qs

    def perform_create(self, serializer):
        serializer.save(organization=self.request.user.organization)

    # GET /users/me/
    @action(detail=False, methods=['get'], url_path='me', permission_classes=[IsAuthenticated])
    def me(self, request):
        user = (
            User.objects
            .select_related('organization')
            .prefetch_related(
                Prefetch(
                    'classes',
                    queryset=UserClass.objects.select_related('class_ref').order_by('created_at'),
                )
            )
            .only(
                'id', 'name', 'email', 'phone', 'role', 'is_active',
                'organization_id', 'organization__name',
            )
            .get(pk=request.user.pk)
        )

        serializer = self.get_serializer(user)
        return Response(serializer.data)


@api_view(['GET'])
@permission_classes([HasSameOrganization, IsAdminOrTeacherReadOnly])
def class_options(request):
    org = getattr(request.user, 'organization', None)
    qs = ClassName.objects.all()
    if org:
        qs = qs.filter(organization=org)

    qs = qs.order_by('name')
    return Response(ClassOptionSerializer(qs, many=True).data)