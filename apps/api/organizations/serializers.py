import re
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from .models import Organization, LicenseKey
from registrations.models import RegistrationKey
from users.models import User, Role

User = get_user_model()

PHONE_RE = re.compile(r'^\+?[0-9]{7,15}$')


class OrganizationCreateSerializer(serializers.Serializer):
    name = serializers.CharField()
    address = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    email = serializers.EmailField(
        validators=[
            UniqueValidator(
                queryset=Organization.objects.all(),
                message='The email is already registered.'
            )
        ]
    )
    phone = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    country = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    city = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    state = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    zipcode = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    # what the client sends
    registration_key = serializers.CharField(write_only=True)

    # what we return
    id = serializers.UUIDField(read_only=True)
    created_admin_email = serializers.EmailField(read_only=True)

    def validate_email(self, value):
        return (value or '').lower().strip()

    def validate_phone(self, value):
        if value is None:
            return value
        value = value.strip()
        if value and not PHONE_RE.match(value):
            raise serializers.ValidationError('Phone must be 7-15 digits, optionally starting with +.')
        return value

    def validate_registration_key(self, value):
        value = (value or '').strip()
        if not value:
            raise serializers.ValidationError('Registration Key is required.')
        return value

    def validate(self, attrs):
        # prevent creating admin user with duplicate email
        email = attrs.get('email', '').lower().strip()
        if email and User.objects.filter(email=email).exists():
            raise serializers.ValidationError({'email': 'A user with this email already exists.'})
        return attrs

    @transaction.atomic
    def create(self, validated):
        reg_key_value = validated.pop('registration_key')
        license_expiry_at = timezone.now() + timedelta(days=365)

        # Lock the reg key row; fail fast if invalid/used
        reg_key = (
            RegistrationKey.objects
            .select_for_update(skip_locked=True)
            .filter(key=reg_key_value, is_used=False)
            .first()
        )
        if not reg_key:
            raise serializers.ValidationError({'registrationKey': 'Invalid or already used Registration Key.'})

        # Create Organization
        org = Organization.objects.create(
            **validated,
            license_expiry_at=license_expiry_at,
        )

        # Mark Registration Key used
        reg_key.redeemed_at = timezone.now()
        reg_key.organization = org
        reg_key.is_used = True
        reg_key.save(update_fields=['redeemed_at', 'organization', 'is_used'])

        # Assign License
        LicenseKey.objects.create(
            organization=org,
            key=reg_key.key,
            purchase_at=timezone.now(),
            license_expiry_at=license_expiry_at,
            is_active=True,
        )

        # Create Admin user
        default_password = getattr(settings, 'DEFAULT_PASSWORD', None)
        admin_user = User(
            organization=org,
            name=validated['name'],
            email=validated['email'],
            phone=validated.get('phone'),
            role=Role.ADMIN,
            is_active=True,
        )

        if default_password:
            admin_user.set_password(default_password)
        else:
            admin_user.set_unusable_password()
        admin_user.save()

        # Attach read-only fields for response
        org.created_admin_email = admin_user.email
        return org


class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = '__all__'
        read_only_fields = ('id', 'email', 'license_expiry_at', 'is_active')


class LicenseKeySerializer(serializers.ModelSerializer):
    key = serializers.CharField(read_only=True)

    class Meta:
        model = LicenseKey
        fields = '__all__'
        read_only_fields = ('id', 'key', 'purchase_at', 'license_expiry_at', 'is_active', 'organization')

    def get_key(self, obj):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        is_admin = bool(getattr(user, 'role', None) == Role.ADMIN)
        return obj.key if is_admin else ''
