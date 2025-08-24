from django.db import transaction
from rest_framework import serializers
from .models import (
    ClassName, Subject, TimeSlot, ClassSubject,
    ClassTimeSlot
)


# Small option serializers to feed <select> lists
class SubjectOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        fields = ('id', 'name')

class TimeSlotOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = TimeSlot
        fields = ('id', 'slot')


# READ serializers (nested objects for listing classes)
class ClassSubjectReadSerializer(serializers.ModelSerializer):
    subject = SubjectOptionSerializer(read_only=True)
    order = serializers.IntegerField()

    class Meta:
        model = ClassSubject
        fields = ('id', 'subject', 'order')

class ClassTimeSlotReadSerializer(serializers.ModelSerializer):
    timeSlot = TimeSlotOptionSerializer(source='time_slot', read_only=True)
    order = serializers.IntegerField()

    class Meta:
        model = ClassTimeSlot
        fields = ('id', 'timeSlot', 'order')


# WRITE payload items: { subjectId, order } / { timeSlotId, order }
class ClassSubjectWriteItemSerializer(serializers.Serializer):
    subjectId = serializers.UUIDField()
    order = serializers.IntegerField(min_value=1)

class ClassTimeSlotWriteItemSerializer(serializers.Serializer):
    timeSlotId = serializers.UUIDField()
    order = serializers.IntegerField(min_value=1)


class SubjectSerializer(serializers.ModelSerializer):
    organization = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = Subject
        fields = '__all__'
        read_only_fields = ['created_at', 'updated_at', 'organization']

    def validate(self, attrs):
        """
        Enforce case-insensitive uniqueness of name within the same organization
        """

        request = self.context.get('request')
        org = getattr(getattr(request, 'user', None), 'organization', None)

        name = attrs.get('name') or getattr(self.instance, 'name', None)

        if org and name:
            qs = Subject.objects.filter(organization=org, name__iexact=str(name).strip())
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError(
                    {'name': 'A subject with this name already exists in this organization.'}
                )
        return attrs

    def create(self, validated_data):
        if 'name' in validated_data and validated_data['name']:
            validated_data['name'] = validated_data['name'].strip()
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if 'name' in validated_data and validated_data['name']:
            validated_data['name'] = validated_data['name'].strip()
        return super().update(instance, validated_data)

class TimeSlotSerializer(serializers.ModelSerializer):
    organization = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = TimeSlot
        fields = '__all__'
        read_only_fields = ['created_at', 'updated_at', 'organization']

    def validate(self, attrs):
        """
        Enforce case-insensitive uniqueness of name within the same organization
        """

        request = self.context.get('request')
        org = getattr(getattr(request, 'user', None), 'organization', None)

        slot = attrs.get('slot') or getattr(self.instance, 'slot', None)

        if org and slot:
            qs = TimeSlot.objects.filter(organization=org, slot__iexact=str(slot).strip())
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError(
                    {'name': 'A time slot with this slot already exists in this organization.'}
                )
        return attrs

    def create(self, validated_data):
        if 'slot' in validated_data and validated_data['slot']:
            validated_data['slot'] = validated_data['slot'].strip()
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if 'slot' in validated_data and validated_data['slot']:
            validated_data['slot'] = validated_data['slot'].strip()
        return super().update(instance, validated_data)


class ClassNameSerializer(serializers.ModelSerializer):
    # nested read
    subjects = ClassSubjectReadSerializer(many=True, read_only=True)
    timeSlots = ClassTimeSlotReadSerializer(many=True, read_only=True, source='time_slots')

    # write-only arrays
    subjects_write = ClassSubjectWriteItemSerializer(many=True, write_only=True, required=False)
    time_slots_write = ClassTimeSlotWriteItemSerializer(many=True, write_only=True, required=False)

    class Meta:
        model = ClassName
        fields = (
            'id', 'organization', 'name', 'is_active',
            'created_at', 'updated_at',
            'subjects', 'timeSlots',
            'subjects_write', 'time_slots_write',
        )
        read_only_fields = ('id', 'created_at', 'updated_at', 'organization')

    def _save_through_tables(self, instance, subjects_data, timeslots_data):
        # Clear existing and recreate in provided order
        if subjects_data is not None:
            ClassSubject.objects.filter(class_ref=instance).delete()
            # build in-order rows
            items = []
            for item in subjects_data:
                items.append(ClassSubject(
                    class_ref=instance,
                    subject_id=item['subjectId'],
                    order=item['order'],
                ))
            if items:
                ClassSubject.objects.bulk_create(items)

        if timeslots_data is not None:
            ClassTimeSlot.objects.filter(class_ref=instance).delete()
            items = []
            for item in timeslots_data:
                items.append(ClassTimeSlot(
                    class_ref=instance,
                    time_slot_id=item['timeSlotId'],
                    order=item['order'],
                ))
            if items:
                ClassTimeSlot.objects.bulk_create(items)

    @transaction.atomic
    def create(self, validated_data):
        subjects_data = validated_data.pop('subjects_write', None)
        timeslots_data = validated_data.pop('time_slots_write', None)

        instance = ClassName.objects.create(**validated_data)

        self._save_through_tables(instance, subjects_data, timeslots_data)
        return instance

    @transaction.atomic
    def update(self, instance, validated_data):
        subjects_data = validated_data.pop('subjects_write', None)
        timeslots_data = validated_data.pop('time_slots_write', None)

        for k, v in validated_data.items():
            setattr(instance, k, v)
        instance.save()

        self._save_through_tables(instance, subjects_data, timeslots_data)
        return instance

