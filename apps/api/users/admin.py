from django import forms
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.utils.translation import gettext_lazy as _

from .models import User, UserClass


# ---------- Forms ----------
class UserCreationForm(forms.ModelForm):
    """
    Form for creating new users in the admin.
    """
    password1 = forms.CharField(label=_('Password'), widget=forms.PasswordInput)
    password2 = forms.CharField(label=_('Password confirmation'), widget=forms.PasswordInput)

    class Meta:
        model = User
        fields = (
            'email', 'name', 'role', 'organization', 'phone',
            'is_staff', 'is_superuser', 'is_active'
        )

    def clean_email(self):
        email = self.cleaned_data.get('email', '').lower()
        if User.objects.filter(email=email).exists():
            raise forms.ValidationError(_('A user with that email already exists.'))
        return email

    def clean_password2(self):
        p1 = self.cleaned_data.get('password1')
        p2 = self.cleaned_data.get('password2')
        if p1 and p2 and p1 != p2:
            raise forms.ValidationError(_('Passwords don\'t match.'))
        return p2

    def save(self, commit=True):
        user = super().save(commit=False)
        user.email = (user.email or '').lower()
        user.set_password(self.cleaned_data['password1'])
        if commit:
            user.save()
        return user


class UserChangeForm(forms.ModelForm):
    """
    Form for updating users in the admin.
    """

    class Meta:
        model = User
        fields = (
            'email', 'name', 'role', 'organization', 'phone',
            'is_blacklisted', 'is_first_login', 'is_active', 'is_staff', 'is_superuser',
            'groups', 'user_permissions',
        )

    def clean_email(self):
        # Always keep emails lowercased
        email = self.cleaned_data.get('email', '').lower()
        qs = User.objects.filter(email=email).exclude(pk=self.instance.pk)
        if qs.exists():
            raise forms.ValidationError(_('A user with that email already exists.'))
        return email


# ---------- Inlines ----------
class UserClassInline(admin.TabularInline):
    model = UserClass
    extra = 0
    autocomplete_fields = ('class_ref',)
    readonly_fields = ('created_at', 'updated_at')


# ---------- ModelAdmins ----------
@admin.register(User)
class UserAdmin(BaseUserAdmin):
    add_form = UserCreationForm
    form = UserChangeForm
    model = User

    list_display = (
        'email', 'name', 'role', 'organization', 'phone',
        'is_staff', 'is_active', 'is_blacklisted',
        'created_at',
    )
    list_filter = ('role', 'organization', 'is_staff', 'is_active', 'is_blacklisted')
    search_fields = ('email', 'name', 'phone')
    ordering = ('email',)

    readonly_fields = ('last_login', 'created_at', 'updated_at')

    fieldsets = (
        (_('Account'), {'fields': ('email', 'name', 'phone', 'password')}),
        (_('Organization & Role'), {'fields': ('organization', 'role')}),
        (_('Status Flags'), {'fields': ('is_active', 'is_first_login', 'is_blacklisted')}),
        (_('Permissions'), {'fields': ('is_staff', 'is_superuser', 'groups', 'user_permissions')}),
        (_('Important dates'), {'fields': ('last_login', 'created_at', 'updated_at')}),
    )

    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': (
                'email', 'name', 'phone', 'organization', 'role', 'password1', 'password2',
                'is_active', 'is_staff', 'is_superuser',
                'groups', 'user_permissions',
            ),
        }),
    )

    filter_horizontal = ('groups', 'user_permissions')
    inlines = [UserClassInline]


@admin.register(UserClass)
class UserClassAdmin(admin.ModelAdmin):
    list_display = ('id', 'user_email', 'class_name', 'created_at', 'updated_at')
    search_fields = ('user__email', 'user__name', 'class_ref__name')
    list_select_related = ('user', 'class_ref')
    autocomplete_fields = ('user', 'class_ref')
    readonly_fields = ('created_at', 'updated_at')

    def user_email(self, obj):
        return obj.user.email
    user_email.short_description = 'User Email'

    def class_name(self, obj):
        return getattr(obj.class_ref, 'name', str(obj.class_ref))
    class_name.short_description = 'Class'


# Optional: if you want to ensure Group remains manageable in admin
# admin.site.unregister(Group)  # Uncomment to hide Groups if you don't use them
