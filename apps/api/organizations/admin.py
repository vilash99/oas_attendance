from django.contrib import admin
from .models import Organization, LicenseKey

@admin.register(Organization)
class OrganizationAdmin(admin.ModelAdmin):
    list_display = ('name','email','is_active','license_expiry_at','created_at')
    search_fields = ('name','email','city','state','country')
    list_filter = ('is_active',)

@admin.register(LicenseKey)
class LicenseKeyAdmin(admin.ModelAdmin):
    list_display = ('key','organization','is_active','purchase_at','license_expiry_at','created_at')
    search_fields = ('key','organization__name')
    list_filter = ('is_active',)
