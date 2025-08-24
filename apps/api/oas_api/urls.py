from django.contrib import admin
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from organizations.views import OrganizationViewSet
from academics.views import (
    ClassNameViewSet, SubjectViewSet, TimeSlotViewSet, subject_options, timeslot_options
)
from users.views import UserViewSet, class_options

# from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from django.http import JsonResponse

from rest_framework_simplejwt.views import (
    TokenObtainPairView,    # /token/  -> get access+refresh
    TokenRefreshView,       # /token/refresh/ -> get new access using refresh
    TokenVerifyView,        # /token/verify/ -> verify a token
)

router = DefaultRouter()

# organizations
router.register(r'organizations', OrganizationViewSet, basename='organization')

# registrations
# router.register(r'registration-keys', RegistrationKeyViewSet, basename='registrationkey')

# academics
router.register(r'classes', ClassNameViewSet, basename='classname')
router.register(r'subjects', SubjectViewSet, basename='subject')
router.register(r'time-slots', TimeSlotViewSet, basename='timeslot')

# users
router.register(r'users', UserViewSet, basename='user')


def health(_request):
    return JsonResponse({'ok': True, 'service': 'oas-students-api'})


urlpatterns = [
    path('admin/', admin.site.urls),
    path('health/', health),

    # path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    # path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
    path('api/auth/', include('rest_framework.urls')),

    path('api/subjects/options/', subject_options, name='subject-options'),
    path('api/time-slots/options/', timeslot_options, name='timeslot-options'),
    path('api/classes/options/', class_options, name='class-options'),

    path('api/', include(router.urls)),

    # JWT endpoints
    path('api/auth/jwt/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/auth/jwt/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/auth/jwt/token/verify/', TokenVerifyView.as_view(), name='token_verify'),
]