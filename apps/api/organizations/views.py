from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import Organization, LicenseKey
from registrations.models import RegistrationKey
from users.permissions import HasSameOrganization, IsAdmin
from .serializers import OrganizationCreateSerializer, OrganizationSerializer, LicenseKeySerializer


class OrganizationViewSet(viewsets.ModelViewSet):
    serializer_class = OrganizationSerializer
    lookup_field = 'id'
    lookup_url_kwarg = 'id'
    http_method_names = ['get', 'post', 'put', 'patch']

    UPDATE_WHITELIST = {
        'name', 'address', 'phone', 'city', 'state', 'country', 'zipcode',
    }

    def get_permissions(self):
        if self.action == 'create':
            return [AllowAny()]
        if self.action in {'retrieve', 'update', 'partial_update', 'activate_license', 'list_licenses'}:
            return [IsAuthenticated(), HasSameOrganization(), IsAdmin()]
        return [IsAuthenticated()]

    # Scope queryset so admin only see their own org
    def get_queryset(self):
        user = self.request.user
        if not user:
            return Organization.objects.none()

        # Assume user has FK to their org via user.organization
        org = getattr(user, 'organization', None)
        if org:
            return Organization.objects.filter(id=org.id).order_by('pk')

        return Organization.objects.none()

    def get_serializer_class(self):
        if self.action == 'create':
            return OrganizationCreateSerializer
        return OrganizationSerializer

    def _filtered_update_data(self, data_dict):
        """
        Return only fields from the whitelist; ignore others.
        """
        return {k: v for k, v in data_dict.items() if k in self.UPDATE_WHITELIST}

    def _apply_update(self, request, *, partial: bool):
        instance = self.get_object()  # runs object-level permission checks
        filtered = self._filtered_update_data(request.data)

        if not filtered:
            return Response(
                {
                    'message': 'No valid fields to update.',
                    'allowed_fields': sorted(self.UPDATE_WHITELIST),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(instance, data=filtered, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        org = serializer.save()
        data = {
            'message': f'Organization created. Admin login email: {getattr(org, "created_admin_email", None)}',
            'organization_id': str(org.id),
        }
        return Response(data, status=status.HTTP_201_CREATED)

    def retrieve(self, request, *args, **kwargs):
        return super().retrieve(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        return self._apply_update(request, partial=False)

    def partial_update(self, request, *args, **kwargs):
        return self._apply_update(request, partial=True)

    @action(detail=True, methods=['post'], url_path='licenses/activate', permission_classes=[HasSameOrganization, IsAdmin])
    def activate_license(self, request, id=None):
        """
        POST /api/organizations/{id}/licenses/activate
        Body: {'key': '<registration key>'}
        Requires: Admin + HasSameOrganization
        """

        key = (request.data.get('key') or '').strip()
        if not key:
            return Response({'message': 'Registration key is required.'}, status=status.HTTP_403_FORBIDDEN)

        # get_object() already checks object permissions (HasSameOrganization)
        org = self.get_object()

        try:
            with transaction.atomic():
                # Lock the registration key row to prevent race conditions
                reg_key = (
                    RegistrationKey.objects
                    .select_for_update(skip_locked=True)
                    .filter(key=key, is_used=False)
                    .first()
                )
                if not reg_key:
                    return Response(
                        {'message': 'Invalid or already used registration key.'},
                        status=status.HTTP_403_FORBIDDEN,
                    )

                # Compute expiry: 1 year from now
                license_expiry_at = timezone.now() + timedelta(days=365)

                # Update Organization
                org.is_active = True
                org.license_expiry_at = license_expiry_at
                org.save(update_fields=['is_active', 'license_expiry_at'])

                # Deactivate any previous active license keys
                LicenseKey.objects.filter(organization=org, is_active=True).update(is_active=False)

                # Create new LicenseKey
                new_license = LicenseKey.objects.create(
                    organization=org,
                    key=key,
                    purchase_at=timezone.now(),
                    license_expiry_at=license_expiry_at,
                    is_active=True,
                )

                payload = {
                    'message': 'License activated and organization updated successfully.',
                    'organization_id': str(org.id),
                    'license': LicenseKeySerializer(new_license, context={'request': request}).data,
                }

                # Mark RegistrationKey as used
                reg_key.is_used = True
                reg_key.redeemed_at = timezone.now()
                reg_key.organization = org
                reg_key.save(update_fields=['is_used', 'redeemed_at', 'organization'])

            return Response(payload, status=status.HTTP_200_OK)

        except Exception as e:
            # Keep the error model similar to your Express controller
            return Response(
                {'message': 'Server error', 'error': str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=['get'], url_path='licenses', permission_classes=[HasSameOrganization, IsAdmin])
    def list_licenses(self, request, id=None):
        '''
        GET /api/organizations/{id}/licenses
        Requires: Admin + HasSameOrganization
        '''
        org = self.get_object()
        qs = (
            LicenseKey.objects
            .filter(organization=org)
            .order_by('-is_active', '-purchase_at', '-license_expiry_at', '-id')
        )
        page = self.paginate_queryset(qs)
        serializer = LicenseKeySerializer(page or qs, many=True, context={'request': request})
        if page is not None:
            return self.get_paginated_response(serializer.data)
        return Response(serializer.data, status=status.HTTP_200_OK)
