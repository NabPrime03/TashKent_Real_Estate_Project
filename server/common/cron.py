import hmac
import logging
from django.conf import settings
from rest_framework import status
from rest_framework.response import Response

logger = logging.getLogger(__name__)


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


def execute_cron_job(request, job_name, fn):
    """Authorize cron request and return a tiny JSON summary even on failure."""
    auth_error = authorize_cron_request(request)
    if auth_error is not None:
        return auth_error
    try:
        summary = fn()
        return Response({"ok": True, "job": job_name, **summary})
    except Exception as exc:
        logger.exception("Cron job %s failed: %s", job_name, exc)
        return Response(
            {"ok": False, "job": job_name, "detail": "Cron execution failed."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
