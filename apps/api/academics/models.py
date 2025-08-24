import uuid
from django.db import models
from organizations.models import Organization


class ClassName(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='classes')
    name = models.CharField(max_length=255)
    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['organization', 'name'], name='uniq_class_organization_name'),
        ]
        indexes = [models.Index(fields=['organization'])]

    def __str__(self):
        return f'{self.name} ({self.organization_id})'


class Subject(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='subjects')
    name = models.CharField(max_length=255)
    classes = models.TextField()  # Comma-separated classes

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['organization', 'name'], name='uniq_subject_organization_name'),
        ]
        indexes = [models.Index(fields=['organization'])]

    def __str__(self):
        return self.name


class TimeSlot(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='time_slots')
    slot = models.CharField(max_length=100)
    classes = models.TextField()  # Comma-separated classes

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['organization', 'slot'], name='uniq_timeslot_organization_slot'),
        ]
        indexes = [models.Index(fields=['organization'])]

    def __str__(self):
        return self.slot


class ClassSubject(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    class_ref = models.ForeignKey(ClassName, on_delete=models.CASCADE, related_name='subjects')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='class_subjects')
    order = models.IntegerField()

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['class_ref', 'subject'], name='uniq_subject_per_class'),
            models.UniqueConstraint(fields=['class_ref', 'order'], name='uniq_order_per_class_for_subject'),
        ]
        indexes = [models.Index(fields=['class_ref']), models.Index(fields=['subject'])]


class ClassTimeSlot(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    class_ref = models.ForeignKey(ClassName, on_delete=models.CASCADE, related_name='time_slots')
    time_slot = models.ForeignKey(TimeSlot, on_delete=models.CASCADE, related_name='class_time_slots')
    order = models.IntegerField()

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['class_ref', 'time_slot'], name='uniq_timeslot_per_class'),
            models.UniqueConstraint(fields=['class_ref', 'order'], name='uniq_order_per_class_for_timeslot'),
        ]
        indexes = [models.Index(fields=['class_ref']), models.Index(fields=['time_slot'])]
