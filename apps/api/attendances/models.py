import uuid
from django.db import models
from django.db.models import Q
from django.core.exceptions import ValidationError

from users.models import Role


class AttendanceStatus(models.TextChoices):
    PRESENT = 'Present', 'Present'
    BLACKLIST = 'BlackList', 'Black List'
    ABSENT = 'Absent', 'Absent'
    LATE = 'Late', 'Late'
    EXCUSED = 'Excused', 'Excused'
    HALF_DAY = 'HalfDay', 'Half Day'


class Attendance(models.Model):
    """
    One attendance 'sheet' for a class+subject on a given date.
    Can have multiple teachers & multiple time slots.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        related_name='attendances',
    )
    class_ref = models.ForeignKey(
        'academics.ClassName',
        on_delete=models.PROTECT,
        related_name='attendances',
    )
    subject = models.ForeignKey(
        'academics.Subject',
        on_delete=models.PROTECT,
        related_name='attendances',
    )
    attendance_date = models.DateField()
    total_students = models.PositiveIntegerField(default=0)
    notes = models.TextField(blank=True, null=True)
    is_active = models.BooleanField(default=True)

    # Many teachers can conduct this attendance
    teachers = models.ManyToManyField(
        'users.User',
        through='AttendanceTeacher',
        related_name='conducted_attendances',
        blank=True,
    )

    # One attendance can span multiple timeslots
    time_slots = models.ManyToManyField(
        'academics.TimeSlot',
        through='AttendanceTimeSlot',
        related_name='attendances',
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        # Prevent duplicate sheets for same class+subject+date in same org
        constraints = [
            models.UniqueConstraint(
                fields=['organization', 'class_ref', 'subject', 'attendance_date'],
                name='uniq_attendance_org_class_subject_date',
            ),
        ]
        indexes = [
            models.Index(fields=['organization', 'attendance_date']),
            models.Index(fields=['class_ref', 'attendance_date']),
            models.Index(fields=['subject', 'attendance_date']),
        ]

    def __str__(self):
        return f'{self.attendance_date} - {self.class_ref.name} - {self.subject.name}'


class AttendanceTeacher(models.Model):
    """
    Through table so we can validate role and optionally capture teacher role.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    attendance = models.ForeignKey(
        Attendance, on_delete=models.CASCADE, related_name='attendance_teachers'
    )
    teacher = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='attendance_teacher_links',
        limit_choices_to=Q(role=Role.TEACHER),
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['attendance', 'teacher'], name='uniq_teacher_per_attendance'
            ),
        ]
        indexes = [models.Index(fields=['teacher'])]

    def __str__(self):
        return f'{self.teacher.email} @ {self.attendance}'

    def clean(self):
        if self.teacher and self.teacher.role != Role.TEACHER:
            raise ValidationError("Selected user is not a Teacher.")


class AttendanceTimeSlot(models.Model):
    """
    Through table for ordering timeslots within an attendance.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    attendance = models.ForeignKey(
        Attendance, on_delete=models.CASCADE, related_name='attendance_timeslots'
    )
    time_slot = models.ForeignKey(
        'academics.TimeSlot', on_delete=models.CASCADE, related_name='attendance_timeslots'
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['attendance', 'time_slot'], name='uniq_timeslot_per_attendance'
            ),
        ]
        indexes = [models.Index(fields=['time_slot'])]

    def __str__(self):
        return f'{self.attendance} - {self.time_slot.slot}'


class AttendanceEntry(models.Model):
    """
    Per-student attendance line item.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    attendance = models.ForeignKey(Attendance, on_delete=models.CASCADE,related_name='entries')
    student = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='attendance_entries',
        limit_choices_to=Q(role=Role.STUDENT),
    )

    status = models.CharField(
        max_length=15, choices=AttendanceStatus.choices, default=AttendanceStatus.PRESENT
    )

    remarks = models.TextField(blank=True, null=True)

    # Who marked this entry (auditing)
    marked_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='marked_attendance_entries',
        limit_choices_to=Q(role=Role.TEACHER) | Q(role=Role.STUDENT),
    )
    marked_at = models.DateTimeField(auto_now_add=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['attendance', 'student'],
                name='uniq_student_per_attendance',
            ),
        ]
        indexes = [
            models.Index(fields=['student']),
            models.Index(fields=['attendance', 'status'], name='attentry_att_status_idx')
        ]

    def __str__(self):
        return f'{self.student.email} - {self.attendance} - {self.status}'

    def clean(self):
        if self.student and self.student.role != Role.STUDENT:
            raise ValidationError("Selected user is not a Student.")
        if self.marked_by and self.marked_by.role not in (Role.TEACHER, Role.STUDENT):
            raise ValidationError("marked_by must be a Teacher or Student.")
