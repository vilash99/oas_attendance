from django.db import transaction
from django.conf import settings
from rest_framework import serializers
from .models import User, UserClass
from academics.models import ClassName


class ClassOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClassName
        fields = ('id', 'name')

# READ serializers (nested objects for listing classes)
class UsersClassReadSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='class_ref.id', read_only=True)
    name = serializers.CharField(source='class_ref.name', read_only=True)

    class Meta:
        model = UserClass
        fields = ('id', 'name')

# WRITE payload classId: { classId }
class UsersClassWriteItemSerializer(serializers.Serializer):
    classId = serializers.UUIDField()


class UserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True, required=False, allow_blank=True, trim_whitespace=False
    )
    organization_name = serializers.CharField(source='organization.name', read_only=True)

    classes = UsersClassReadSerializer(many=True, read_only=True)
    classes_write = UsersClassWriteItemSerializer(many=True, write_only=True, required=False)

    class Meta:
        model = User
        fields = (
            'id', 'name', 'email', 'password', 'phone', 'role',
            'is_active', 'is_blacklisted', 'is_first_login',
            'organization', 'organization_name',
            'created_at', 'updated_at', 'last_login',
            'classes', 'classes_write'
        )
        read_only_fields = (
            'is_staff', 'is_superuser', 'created_at', 'updated_at', 'last_login', 'organization',
        )

    def _save_through_tables(self, instance: User, classes_data):
        # Clear existing and recreate in provided order
        if classes_data is None:
            return

        UserClass.objects.filter(user=instance).delete()

        # build in-order rows
        seen = set()
        ordered_ids = []
        for item in classes_data:
            cid = str(item['classId'])
            if cid not in seen:
                seen.add(cid)
                ordered_ids.append(cid)

        if not ordered_ids:
            return

        # Validate existence and org-scope
        qs = ClassName.objects.filter(id__in=ordered_ids)
        if instance.organization_id:
            qs = qs.filter(organization_id=instance.organization_id)

        found_by_id = {str(c.id): c for c in qs}
        missing = [cid for cid in ordered_ids if cid not in found_by_id]
        if missing:
            raise serializers.ValidationError({
                'classes_write': f'Invalid classId(s) or not in your organization: {",".join(missing)}'
            })

        # Bulk create the new links in the requested order
        UserClass.objects.bulk_create(
            [UserClass(user=instance, class_ref_id=cid) for cid in ordered_ids]
        )

    @transaction.atomic
    def create(self, validated_data):
        password = validated_data.pop('password', getattr(settings, 'DEFAULT_PASSWORD', None))
        classes_data = validated_data.pop('classes_write', None)

        user = User(**validated_data)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save()

        self._save_through_tables(user, classes_data)
        return user

    @transaction.atomic
    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        new_email = validated_data.get('email')

        if new_email is not None and new_email.lower() != instance.email:
            raise serializers.ValidationError({'email': 'Email cannot be changed.'})
        validated_data.pop('email', None)

        classes_data = validated_data.pop('classes_write', None)

        for k, v in validated_data.items():
            setattr(instance, k, v)

        if password is not None:
            if password:
                instance.set_password(password)
            else:
                instance.set_unusable_password()

        instance.save()

        # only touch through tables if sent
        self._save_through_tables(instance, classes_data)
        return instance

