from django.contrib import admin
from .models import RegistrationKey

@admin.register(RegistrationKey)
class RegistrationKeyAdmin(admin.ModelAdmin):
    list_display = ('key', 'organization', 'is_used', 'redeemed_at', 'created_at')
    search_fields = ('key',)
    list_filter = ('is_used',)


