import hmac
from django.conf import settings
from rest_framework import status
from rest_framework.response import Response


def authorize_cron_request(request):
    """Validate X-Cron-Secret (or Bearer token) against settings.CRON_SECRET."""
    expected = getattr(settings, "CRON_SECRET", "") or ""
    if not expected:
        return Response(
            {"detail": "CRON_SECRET is not configured on the server."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    provided = (request.headers.get("X-Cron-Secret") or "").strip()
    if not provided:
        auth_header = (request.headers.get("Authorization") or "").strip()
        if auth_header.lower().startswith("bearer "):
            provided = auth_header[7:].strip()

    if not provided or not hmac.compare_digest(provided, expected):
        return Response(
            {"detail": "Invalid or missing cron secret."},
            status=status.HTTP_403_FORBIDDEN,
        )
    return None
