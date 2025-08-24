from django.db.models import Q
from rest_framework import viewsets, filters
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django.db.models import Prefetch

from .models import ClassName, Subject, TimeSlot, ClassSubject, ClassTimeSlot
from users.permissions import HasOrganization, HasSameOrganization, IsAdminOrTeacherReadOnly

from .serializers import (
    ClassNameSerializer, SubjectSerializer, TimeSlotSerializer,
    SubjectOptionSerializer, TimeSlotOptionSerializer
)

class ClassNameViewSet(viewsets.ModelViewSet):
    serializer_class = ClassNameSerializer
    permission_classes = [HasSameOrganization, IsAdminOrTeacherReadOnly]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name']
    ordering = ['name']

    def get_queryset(self):
        # filter to current user's org
        org = getattr(self.request.user, 'organization', None)
        if not org:
            return ClassName.objects.none()

        qs = ClassName.objects.filter(organization=org)

        # prefetch ordered through relations
        qs = qs.prefetch_related(
            Prefetch(
                'subjects',
                queryset=ClassSubject.objects.select_related('subject').order_by('order'),
            ),
            Prefetch(
                'time_slots',
                queryset=ClassTimeSlot.objects.select_related('time_slot').order_by('order'),
            ),
        )
        return qs

    def perform_create(self, serializer):
        org = getattr(self.request.user, 'organization', None)
        serializer.save(organization=org)


class SubjectViewSet(viewsets.ModelViewSet):
    serializer_class = SubjectSerializer

    permission_classes = [HasOrganization, HasSameOrganization, IsAdminOrTeacherReadOnly]

    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['name', 'classes', 'created_at', 'updated_at']
    ordering = ['classes']

    def get_queryset(self):
        """
        Always scope to the current user's organization.
        Only Admin/Teacher can view.
        """

        org = getattr(self.request.user, 'organization', None)
        if not org:
            return Subject.objects.none()

        qs = Subject.objects.select_related('organization').filter(organization=org)

        search_term = self.request.query_params.get('search', None)

        if search_term:
           qs = qs.filter(Q(name__icontains=search_term) | Q(classes__icontains=search_term))

        return qs

    def perform_create(self, serializer):
        serializer.save(organization=self.request.user.organization)


class TimeSlotViewSet(viewsets.ModelViewSet):
    serializer_class = TimeSlotSerializer

    permission_classes = [HasOrganization, HasSameOrganization, IsAdminOrTeacherReadOnly]

    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['slot', 'classes', 'created_at', 'updated_at']
    ordering = ['classes']

    def get_queryset(self):
        """
        Always scope to the current user's organization.
        Only Admin/Teacher can view.
        """

        org = getattr(self.request.user, 'organization', None)
        if not org:
            return TimeSlot.objects.none()
        qs = TimeSlot.objects.select_related('organization').filter(organization=org)

        search_term = self.request.query_params.get('search', None)

        if search_term:
           qs = qs.filter(Q(slot__icontains=search_term) | Q(classes__icontains=search_term))

        return qs

    def perform_create(self, serializer):
        serializer.save(organization=self.request.user.organization)


@api_view(['GET'])
@permission_classes([HasSameOrganization, IsAdminOrTeacherReadOnly])
def subject_options(request):
    org = getattr(request.user, 'organization', None)
    qs = Subject.objects.all()
    if org:
        qs = qs.filter(organization=org)
    return Response(SubjectOptionSerializer(qs.order_by('name'), many=True).data)

@api_view(['GET'])
@permission_classes([HasSameOrganization, IsAdminOrTeacherReadOnly])
def timeslot_options(request):
    org = getattr(request.user, 'organization', None)
    qs = TimeSlot.objects.all()
    if org:
        qs = qs.filter(organization=org)
    return Response(TimeSlotOptionSerializer(qs.order_by('slot'), many=True).data)