from django.contrib import admin
from django.urls import include, path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
urlpatterns=[
 path('admin/',admin.site.urls),
 path('api/auth/token/',TokenObtainPairView.as_view(),name='token'),
 path('api/auth/token/refresh/',TokenRefreshView.as_view(),name='token_refresh'),
 path('api/users/',include('users.urls')),
 path('api/properties/',include('properties.urls')),
 path('api/ownership/',include('ownership.urls')),
 path('api/bookings/',include('bookings.urls')),
 path('api/payments/',include('payments.urls')),
 path('api/documents/',include('documents.urls')),
 path('api/notifications/',include('notifications.urls')),
 path('api/admin/',include('admin_api.urls')),
]
