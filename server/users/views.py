import logging
from rest_framework import generics, permissions
from rest_framework_simplejwt.views import TokenObtainPairView
from .models import User
from .serializers import UserSerializer, RegisterSerializer

logger = logging.getLogger(__name__)


class LoggingTokenObtainPairView(TokenObtainPairView):
    throttle_scope = 'login'

    def post(self, request, *args, **kwargs):
        username = request.data.get('username', '') if hasattr(request, 'data') else ''
        logger.info('[SignIn:TokenView] Authenticating username=%s', username)
        try:
            response = super().post(request, *args, **kwargs)
            user = User.objects.filter(username=username).only('id', 'role').first()
            logger.info(
                '[SignIn:TokenView] Issued JWT pair for username=%s user_id=%s role=%s',
                username,
                user.id if user else None,
                user.role if user else None,
            )
            return response
        except Exception as exc:
            logger.warning('[SignIn:TokenView] Authentication failed for username=%s: %s', username, exc.__class__.__name__)
            raise


class RegisterView(generics.CreateAPIView):
    queryset=User.objects.all()
    serializer_class=RegisterSerializer
    permission_classes=[permissions.AllowAny]
    throttle_scope = 'register'

    def create(self, request, *args, **kwargs):
        username = request.data.get('username', '') if hasattr(request, 'data') else ''
        role = request.data.get('role', 'customer') if hasattr(request, 'data') else 'customer'
        logger.info('[Register:View] Incoming registration username=%s role=%s', username, role)
        try:
            return super().create(request, *args, **kwargs)
        except Exception as exc:
            logger.warning('[Register:View] Registration failed for username=%s: %s', username, exc.__class__.__name__)
            raise


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class=UserSerializer
    def get_object(self):
        user = self.request.user
        logger.info('[SignIn:MeView] %s profile user_id=%s role=%s', self.request.method, user.id, user.role)
        return user
