import logging
import time

logger = logging.getLogger('api.request')


class RequestLoggingMiddleware:
    """Logs HTTP method, path, status code, duration, and user id for API requests."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        start = time.perf_counter()
        response = self.get_response(request)
        duration_ms = (time.perf_counter() - start) * 1000
        user = getattr(request, 'user', None)
        user_label = f'user={user.id}' if user and user.is_authenticated else 'anon'

        log_fn = logger.warning if response.status_code >= 400 else logger.info
        log_fn(
            '%s %s -> %s (%.1fms) [%s]',
            request.method,
            request.get_full_path(),
            response.status_code,
            duration_ms,
            user_label,
        )
        return response
