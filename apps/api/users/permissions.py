from rest_framework.permissions import BasePermission, SAFE_METHODS
from .models import Role


def _extract_org_id(obj):
    """
    Best-effort extractor for an object's organization id.
    Supports:
      - obj.organization_id
      - obj.organization.id
      - obj.id  (when obj itself is an Organization)
    Returns None if not found.
    """

    if hasattr(obj, 'organization_id'):
        return getattr(obj, 'organization_id')
    org = getattr(obj, 'organization', None)
    if org is not None and hasattr(org, 'id'):
        return getattr(org, 'id')
    if hasattr(obj, 'id'):
        # Fallback for Organization objects themselves
        return getattr(obj, 'id')
    return None


class IsAdmin(BasePermission):
    message = 'You do not have permission to perform this action.'

    def has_permission(self, request, view):
        user = request.user
        return bool(getattr(user, 'is_authenticated', False) and getattr(user, 'role', None) == Role.ADMIN)

    def has_object_permission(self, request, view, obj):
        return self.has_permission(request, view)


class IsAdminOrTeacherReadOnly(BasePermission):
    """
    - Safe methods (GET/HEAD/OPTIONS): allow if Admin or Teacher.
    - Unsafe methods (POST/PUT/PATCH/DELETE): allow only Admin.
    """

    message = 'You do not have permission to perform this action.'

    def has_permission(self, request, view):
        user = request.user
        if not getattr(user, 'is_authenticated', False):
            return False

        role = getattr(user, 'role', None)
        if request.method in SAFE_METHODS:
            return role in {Role.ADMIN, Role.TEACHER}
        return role == Role.ADMIN

    def has_object_permission(self, request, view, obj):
        return self.has_permission(request, view)

class HasOrganization(BasePermission):
    message = 'Your account is not associated with an organization.'

    def has_permission(self, request, view):
        user = request.user
        return bool(getattr(user, 'is_authenticated', False) and getattr(user, 'organization_id', None))

class HasSameOrganization(BasePermission):
    message = 'You do not have access to this organization.'

    def has_permission(self, request, view):
        user = request.user
        return bool(getattr(user, 'is_authenticated', False) and getattr(user, 'organization_id', None))

    def has_object_permission(self, request, view, obj):
        user_org_id = getattr(request.user, 'organization_id', None)
        obj_org_id = _extract_org_id(obj)
        return user_org_id is not None and obj_org_id is not None and user_org_id == obj_org_id
