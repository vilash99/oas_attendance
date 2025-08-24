# admin.py
from django.contrib import admin
from .models import (
    ClassName, Subject, TimeSlot,
    ClassSubject, ClassTimeSlot
)


# ---------- Inlines ----------
class ClassSubjectInline(admin.TabularInline):
    model = ClassSubject
    extra = 1
    autocomplete_fields = ['subject']
    fields = ('subject', 'order', 'created_at', 'updated_at')
    readonly_fields = ('created_at', 'updated_at')
    ordering = ('order',)


class ClassTimeSlotInline(admin.TabularInline):
    model = ClassTimeSlot
    extra = 1
    autocomplete_fields = ['time_slot']
    fields = ('time_slot', 'order', 'created_at', 'updated_at')
    readonly_fields = ('created_at', 'updated_at')
    ordering = ('order',)


# ---------- ModelAdmins ----------
@admin.register(ClassName)
class ClassNameAdmin(admin.ModelAdmin):
    list_display = ('name', 'organization', 'is_active', 'created_at', 'updated_at')
    list_filter = ('is_active', 'organization')
    search_fields = ('name', 'organization__name')
    ordering = ('organization__name', 'name')
    autocomplete_fields = ('organization',)
    readonly_fields = ('created_at', 'updated_at')
    inlines = [ClassSubjectInline, ClassTimeSlotInline]
    list_per_page = 50
    actions = ['activate_classes', 'deactivate_classes']

    @admin.action(description='Mark selected classes as active')
    def activate_classes(self, request, queryset):
        queryset.update(is_active=True)

    @admin.action(description='Mark selected classes as inactive')
    def deactivate_classes(self, request, queryset):
        queryset.update(is_active=False)


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ('name', 'organization', 'created_at', 'updated_at')
    list_filter = ('organization',)
    search_fields = ('name', 'organization__name')
    ordering = ('organization__name', 'name')
    autocomplete_fields = ('organization',)
    readonly_fields = ('created_at', 'updated_at')
    list_per_page = 50


@admin.register(TimeSlot)
class TimeSlotAdmin(admin.ModelAdmin):
    list_display = ('slot', 'organization', 'created_at', 'updated_at')
    list_filter = ('organization',)
    search_fields = ('slot', 'organization__name')
    ordering = ('organization__name', 'slot')
    autocomplete_fields = ('organization',)
    readonly_fields = ('created_at', 'updated_at')
    list_per_page = 50


@admin.register(ClassSubject)
class ClassSubjectAdmin(admin.ModelAdmin):
    list_display = ('class_ref', 'subject', 'order', 'created_at', 'updated_at')
    list_filter = ('class_ref__organization',)
    search_fields = ('class_ref__name', 'subject__name', 'class_ref__organization__name')
    ordering = ('class_ref__organization__name', 'class_ref__name', 'order')
    autocomplete_fields = ('class_ref', 'subject')
    readonly_fields = ('created_at', 'updated_at')
    list_per_page = 50


@admin.register(ClassTimeSlot)
class ClassTimeSlotAdmin(admin.ModelAdmin):
    list_display = ('class_ref', 'time_slot', 'order', 'created_at', 'updated_at')
    list_filter = ('class_ref__organization',)
    search_fields = ('class_ref__name', 'time_slot__slot', 'class_ref__organization__name')
    ordering = ('class_ref__organization__name', 'class_ref__name', 'order')
    autocomplete_fields = ('class_ref', 'time_slot')
    readonly_fields = ('created_at', 'updated_at')
    list_per_page = 50
